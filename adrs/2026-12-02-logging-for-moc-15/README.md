---
title: Logging for MOC 1.5
standards: [nist-au]
---

## Context

This ADR determines what's in scope for logging for MOC 1.5


### AWS Environment
The MOC AWS environment hosts the following key services within the MOC 1.5 compliance boundary:

- EKS Cluster running Keycloak & LDAP
- Cert Manager
- External Secrets Operator (ESO)
- Various ancillary services such as Postgres, ArgoCD, pgo etc.

Because this environment is in scope for MOC 1.5, it requires an AWS compliance logging and monitoring baseline. **Timeline constraint:** MOC 1.5 targets mid-January, so the design must minimize engineering effort while satisfying core compliance requirements.

#### Assigned AWS Controls

| Control | NIST SP 800-171 Rev 2 | Requirement |
| --- | --- | --- |
| **AWS-01: CloudTrail everywhere** | 3.3.1, 3.3.2, 3.3.7 | Record all API actions in all Regions in tamper-evident logs; alert immediately if logging is modified or disabled. |
| **AWS-06: NIST 800-171 baseline** | 3.4.1, 3.4.2 *(plus wider CM 3.4.1–3.4.9, AU, IA, IR, RA, SC, SI)* | Continuously evaluate account configuration against NIST 800-171; report drift weekly and escalate Critical/High findings within 5 business days. |
| **AWS-11: TLS certificate validity** | 3.13.8 | Track all TLS certificates and alert owners 30, 14, and 3 days before expiry. |
| **AWS-12: Route 53 change monitoring** | 3.3.1, 3.4.3, 3.13.1, 3.14.6, 3.14.7 | Alert immediately on public DNS record changes (`A`, `AAAA`, `CNAME`, `NS`, `SOA`) and distinguish approved changes from unexpected ones. |
| **AWS-18: Secret retrieval monitoring** | 3.3.1 | Log all Secrets Manager reads (management `Read` events, not data events) and flag anomalous access (off-hours, unexpected IP/Region, or unauthorized principal). |
| **AWS-19: Secret rotation monitoring** | 3.5.8 | Verify rotation status daily and alert immediately on rotation failures. |
| **AWS-21: KMS key policy review** | 3.13.11, 3.13.16 | Detect overly broad or external KMS key sharing, alert on key policy changes or suspicious use, and review policies monthly. 

#### Additional Baseline Capabilities

Beyond the spreadsheet controls (`AWS-01`–`AWS-21`), this baseline also includes:

- **Amazon GuardDuty** — managed threat detection *(SI 3.14.6/3.14.7, IR 3.6)*.
- **Amazon Inspector v2** — continuous vulnerability scanning *(RA 3.11.2, SI 3.14.1)*.
- **IAM Access Analyzer** — external-access and resource-policy analysis *(AC 3.1.x, SC 3.13.x)*.
- **AWS Security Hub CSPM** — cross-Region finding aggregation, standards subscriptions, and accepted-risk suppression rules *(RA 3.11, CA 3.12, IR 3.6)*.
- **General security alerts** — root sign-in and detection-stack tamper alerts (disabling Config, GuardDuty, Security Hub, or Access Analyzer).
- **Amazon VPC Flow Logs** — `ALL` traffic delivered as Parquet to S3, queryable via Athena, with `VPC_FLOW_LOGS_ENABLED` Config rule and `DeleteFlowLogs` tamper alert *(AU 3.3.1/3.3.5/3.3.6, SC 3.13.1, SI 3.14.6)*.
- **Log-store protection** — S3 Object Lock (`GOVERNANCE`), versioning, TLS-only bucket policies, KMS encryption, and log-bucket tamper alerts *(AU 3.3.8)*.
- **Investigation & reporting** — Athena/Glue queries over CloudTrail and VPC Flow Logs *(AU 3.3.5, 3.3.6)*.

**Out of scope:** Incident response (3.6) and SIEM correlation remain separate workstreams.


## Decision

Keep the AWS logging stack separate from the on-prem logging stack for MOC 1.5, using native AWS services in a single account. While a unified logging and alerting platform is desirable long term, the mid-January deadline does not allow for cross-platform integration work.

With the future of AWS's role in MOC 2.0 still being uncertain it is best not to dedicate more engineering resources than absolutely necessary.


### Architecture Overview


### AWS
![Categories Diagram](aws_categories.png)

- **Production & Recording:** Watched services (**Secrets Manager**, **Route 53**, **ACM**, **IAM Identity Center**, **KMS**) emit API activity and service events (e.g., ACM expiry). **CloudTrail** records API actions, **AWS Config** records resource state/changes, and **VPC Flow Logs** record accepted/rejected network traffic (Parquet to S3).
- **Detection:** **AWS Config** rules/conformance packs check configuration drift, **GuardDuty** detects behavioral threats, **IAM Access Analyzer** flags external sharing, and **Security Hub CSPM** evaluates standards (NIST 800-171, CIS).
- **Aggregation:** Regional **EventBridge** rules forward events to the home Region's default bus; **Security Hub CSPM** aggregates cross-Region findings and publishes them to the same bus.
- **Routing & Notification:** EventBridge rules (one per control, plus a severity-filtered Security Hub rule) route actionable alerts to a single **SNS** topic for email delivery.
- **Responding:** Human-driven via alert runbooks, with **Security Hub** automation rules for basic triage/suppression. Automated remediation (**SSM**/**Lambda**) is deferred.
- **Storage:** Dedicated **S3** log buckets store CloudTrail logs, Config history, and VPC Flow Logs as audit evidence (retention per policy).
- **Investigating & Reporting:** **Amazon Athena** provides ad-hoc SQL queries over S3 logs; **Security Hub** scores and Config conformance packs provide posture reporting and assessment evidence.

### Minimal Proposed Architecture

![Minimal Architecture](aws_min_architecture.png)

Alerting and storage/querying paths are kept separate for clarity, with seven primary producers feeding their respective pipelines.

The EKS application logs are the most important here as this will be the pipeline for services such as Keycloak, LDAP, Cert Manager etc. EKS application logs will be collected via a DaemonSet on every node that will push logs to the CloudWatch Logs.

***AWS Clarification: AWS services that depend on Cloudtrail logs for signals such as EventBridge and GuardDuty auto-magically get their OWN INDIVIDUAL copy of Cloudtrail logs. Each service gets its own stream, so they don't depend on each other. If someone stops or breaks your trail, GuardDuty and Event history still see the activity. The fan-out happens inside AWS, so it doesn't cost you per copy.***

### What GuardDuty and Inspector can see

![GuardDuty and Inspector Security Boundary](guardduty_inspector.png)

## Consequences

- **Single-account blast radius:** Workloads, logs (S3), keys (KMS), detectors, and alerting live in one account; a compromised admin or root identity could tamper with alerting before a human responds.
- **MOC 2.0 migration debt:** Integrating into a central SIEM later will require re-implementing EventBridge rules, Security Hub suppressions, and runbooks, leaving historical evidence split across platforms.
- **AWS hosting cost:** Ongoing spend for native AWS logging, detection, and storage services.
- **Duplicated operations:** Operators must maintain separate toolchains, alert channels, runbooks, and evidence workflows for on-prem vs. AWS.
- **No cross-environment correlation:** Events cannot be correlated between on-prem and AWS logs.
- **Manual response only:** Without automated remediation (SSM/Lambda), containment depends on humans reading and acting on email alerts.
- **Manual investigation & reporting:** Ad-hoc Athena queries lack SIEM dashboards, saved timelines, and scheduled exports for recurring tasks (weekly AWS-06 drift reports, monthly AWS-21 KMS reviews).

These are just some things I have thought of off the top of my head but a full compliance gap analysis must be performed for the final MOC 2.0 environment.



### OpenShift

- Logs to infra cluster
- Separate alerting
- AlertManager

### Non-OpenShift On-Prem

- Pure Storage
- Palo Alto / PFSense firewall logs

### Compliance

- Sigma/Loki
- RHACS on OpenShift and EKS
- S3 Object Lock

## Consequences

#### AWS

What becomes easier or more difficult to do because of this![](image.png) change?

- **Single-account blast radius:** Workloads, logs (S3), keys (KMS), detectors, and alerting live in one account; a compromised admin or root identity could tamper with alerting before a human responds.
- **MOC 2.0 migration debt:** Integrating into a central SIEM later will require re-implementing EventBridge rules, Security Hub suppressions, and runbooks, leaving historical evidence split across platforms.
- **AWS hosting cost:** Ongoing spend for native AWS logging, detection, and storage services.
- **Duplicated operations:** Operators must maintain separate toolchains, alert channels, runbooks, and evidence workflows for on-prem vs. AWS.
- **No cross-environment correlation:** Events cannot be correlated between on-prem and AWS logs.
- **Manual response only:** Without automated remediation (SSM/Lambda), containment depends on humans reading and acting on email alerts.
- **Manual investigation & reporting:** Ad-hoc Athena queries lack SIEM dashboards, saved timelines, and scheduled exports for recurring tasks (weekly AWS-06 drift reports, monthly AWS-21 KMS reviews).

These are just some things I have thought of off the top of my head but a full compliance gap analysis must be performed for the final MOC 2.0 environment.

## Appendix: NIST SP 800-171 Rev 2 Controls

Reference: <https://csf.tools/reference/nist-sp-800-171/r2/>

| Control | Summary |
| --- | --- |
| **3.3.1** | Create and retain system audit logs to enable monitoring, analysis, investigation, and reporting of unauthorized activity. |
| **3.3.2** | Ensure actions of individual users can be uniquely traced for accountability. |
| **3.3.7** | Synchronize internal system clocks with an authoritative time source for audit timestamps. |
| **3.4.1** | Establish and maintain baseline configurations and system inventories across the lifecycle. |
| **3.4.2** | Establish and enforce security configuration settings for IT products. |
| **3.4.3** | Track, review, approve/disapprove, and log changes to organizational systems. |
| **3.5.8** | Prohibit password reuse for a specified number of generations. |
| **3.13.1** | Monitor, control, and protect communications at external and key internal boundaries. |
| **3.13.8** | Use cryptography to prevent unauthorized disclosure of CUI in transit. |
| **3.13.11** | Employ FIPS-validated cryptography to protect CUI confidentiality. |
| **3.13.16** | Protect the confidentiality of CUI at rest. |
| **3.14.1** | Identify, report, and correct system flaws in a timely manner. |
| **3.14.6** | Monitor systems and inbound/outbound traffic to detect attacks and indicators of attack. |
| **3.14.7** | Identify unauthorized use of organizational systems. |

## See also

List here links to supporting documentation, related ADRs or RFCs, etc.
