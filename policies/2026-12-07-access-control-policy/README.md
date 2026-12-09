---
title: Access Control Policy
responsible-team: MOC Governance
standards: [nist-ac, nist-ia]
---

## Purpose

This policy defines who may access the MOC compliant environment, how that access is granted, limited, reviewed and removed, and how remote access and information flows are controlled. Its purpose is to ensure that only authorized people and processes reach a system that handles Controlled Unclassified Information (CUI), and that they reach no more than their duties require.

This policy adds to the Boston University (BU) [Identity and Access Management Standards][BU IAM], [Minimum Security Standards][BU MSS] and [Data Access Management Standard][BU DAM]. Where a BU standard is stricter, it applies.

## Scope

This policy covers:

- the compliant OAC hubs and the hosted clusters they run;
- the foundational services on Amazon EKS (MOC SSO/Keycloak, LDAP);
- AWS Secrets Manager, Route 53, the OIDC bucket and the FlashBlade.

Because the system handles CUI, it is reviewed by BU Information Security ([BU MSS]).

Policy governing the following is in the [Secure SDLC Policy](https://github.com/CCI-MOC/ops-docs/pull/50) ("SDLC") and is not repeated here:

- development, CI and test environments, including CUI in them;
- GitHub repositories, their access and roles, and GitHub as an external system;
- deployment automation identities;
- change control, including separation of authors and approvers;
- secrets storage;
- key management, including its separation of duties;
- cryptography;
- which software and images may run;
- the POA&M.

Wireless access and mobile devices are not permitted.

## Policy

### Roles

Role names are the personas in RFC 12 (*OSAC Personas*).

| Role | Class | Access |
|---|---|---|
| System Owner | — | Administrative approver for provider and security access; approves external connections |
| Authorizing Official | — | Accepts risk and exceptions |
| ISSM | Security | Approves ISSO access and break-glass use; verifies revocations; runs access reviews |
| ISSO | Security | Grants, changes and removes access |
| Auditor | Read-only | Reads logs, scan results and configuration |
| Data Custodian; BU "Data Trustee" | — | Administrative approver for access to a tenant's data |
| Cloud Service Provider, Platform/Infrastructure Admin, MOC Engineer, BU IS&T Ops Engineer | Privileged | Hub and cluster administration |
| Cluster-Deploying Admin | Privileged, per cluster | Authors hosted cluster changes through the SDLC; not hub-wide admin |
| Platform Implementation Engineer | Privileged, external | Time-limited; revoked at end of engagement |
| BU Information Security (BU office, not an RFC 12 persona) | — | Grants exceptions and waivers; reviews the system and new cloud services |
| Tenant Admin | Privileged within tenant | Users and quotas of its own tenant |
| PI, Project Member, Tenant User | Non-privileged | Their own projects and resources |

Tenants have no access to hubs.

### Accounts

1. Every user has a named MOC SSO account, which authenticates them through their institutional login. Access is granted through Keycloak group membership. The only other accounts are the local privileged accounts in [Privilege](#privilege) and service accounts.
2. Each access request is recorded with the person, the role, the permissions, the purpose, the access period, and each approver's name, title and approval date ([BU DAM]).
3. Access needs two approvers: an administrative approver (System Owner, or Data Custodian for tenant data) and a technical approver (ISSO). They are different people, and neither is the requester ([BU IAM]). Requests for an ISSO's access are granted by the ISSM.
4. Workloads on the clusters run as per-workload service accounts. People may not log in with a service account ([BU IAM]). Any service account with cluster-wide rights is recorded as an exception before it is deployed.
5. Only these may connect:
   - registered nodes;
   - hosted clusters admitted by the hub, which requires FIPS, audit logging and secret encryption;
   - the services in [Scope](#scope) and the external systems in [Information flow and external systems](#information-flow-and-external-systems);
   - users' endpoints, through MOC SSO, or through the VPN for the access that requires it ([Remote access](#remote-access)).
6. The shared `kubeadmin` login is kept for break-glass use only:
   - it has a BU Information Security waiver, because it cannot use MFA itself ([BU IAM]);
   - every use is approved as break-glass use ([Remote access](#remote-access));
   - the credential is known to no one: it is held only in the secret store and retrieved only for an approved use;
   - retrieving it from the secret store requires MFA, which is its second factor;
   - the credential is rotated after each use, so no one keeps knowledge of it ([BU IAM]).

### Privilege

1. **Privileged accounts** are:
   - the Privileged roles in [Roles](#roles);
   - any `cluster-admin` binding;
   - the node `core` user;
   - BMC accounts;
   - administrators of the services in [Scope](#scope).
2. **Privileged functions** are:
   - managing accounts and RBAC;
   - changing the identity provider, SCC, admission, network policy or node configuration;
   - reading Secrets or keys;
   - changing audit logging, compliance profiles or ACS policies;
   - etcd backup and restore;
   - creating hosted clusters.
3. All other functions are non-security functions. Privileged users have a separate admin account, and use a non-admin account for everything else ([BU IAM], [BU MSS]).
4. Access is the least that does the job. Privileged access is temporary unless the person's duties routinely require it ([BU IAM]).
5. These duties are always held by different people:
   - requesting an exception and approving it;
   - operating the system and auditing it.

### Logon and sessions

Logon, session and MFA settings are those in [Appendix A](#appendix-a-logon-and-session-settings). A session also ends at logout, or when the account is disabled or removed from its group.

### Remote access

All access is remote. The permitted types are:

- the web console and API, through MOC SSO;
- SSH to nodes or `oc debug node`, as break-glass use only;
- BMC access, only through the MFA-protected VPN;
- the MOC VPN, into the management network, for provider and security roles only.

Hub access, SSH and BMC access require the VPN, which requires MFA. The VPN must use FIPS-validated cryptography. Administrative access to AWS goes through a bastion host or VPN ([BU MSS]).

These platform changes, to cluster-wide settings and the provider's own namespaces, are delivered by GitOps and are made only through the SDLC change process, never directly:

- RBAC roles and bindings;
- identity provider configuration, SCC and admission policies;
- network policy;
- node configuration (MachineConfig, NodePool);
- audit logging configuration;
- compliance profiles and ACS policies;
- hosted cluster definitions.

The SDLC defines which roles may author and approve these changes. Within its own namespaces, a tenant manages RBAC and network policy itself.

**Break-glass use** covers three things:

- a direct change, made when GitOps cannot deliver it;
- use of the `kubeadmin` login;
- SSH to nodes or `oc debug node`.

Each use needs two approvals before it happens: the change is approved in Git, through the same review as any other change, and the ISSM approves the use.

All other privileged functions, and security-relevant information, may be reached remotely only by the roles in [Appendix B](#appendix-b-roles-permitted-remote-privileged-access). The Platform Implementation Engineer holds the rights of the MOC Engineer only while engaged.

Remote sessions are logged: VPN connections, SSH and BMC sessions, and API requests.

### Information flow and external systems

1. Network traffic is denied by default. Every allowed flow, cluster-wide or in the provider's namespaces, is a rule in Git.
2. Traffic between tenants is denied, and data in transit to storage is encrypted.
3. Egress to the internet is denied unless it is listed.
4. The only authorized external systems are the services in [Scope](#scope) and vendor update and vulnerability feeds. Adding one needs System Owner approval. A new cloud service that will hold CUI also needs approval from BU Information Security and the owner of that data: the Data Custodian for tenant data, or the System Owner for provider data ([BU MSS]).
5. Tenants declare every external connection before it is opened, and the Data Custodian approves it.
6. The ISSO checks observed egress against the approved list every quarter.

### Personnel changes

1. Privileged access is revoked within 24 hours of a personnel change, and the ISSM or ISSO verifies the revocation.
2. Other access is revoked within 5 working days.
3. The person's manager notifies the ISSO.

### Review

1. The ISSM reviews privileged accounts quarterly and all other accounts at least annually ([BU DAM]), and records the outcome of each review.
2. This policy is reviewed annually, or when the boundary, identity provider or roles change.

## Exceptions

Exceptions to the requirements of this policy are granted by BU Information Security, with compensating controls ([BU IAM]), and accepted by the Authorizing Official. Each has an owner. There are two kinds:

- a **temporary exception** covers a gap that will be fixed. It is recorded in the POA&M with an end date of at most 90 days;
- a **standing exception** covers a deviation that is accepted as risk, such as the `kubeadmin` waiver. It is recorded in an exception register and reviewed at least annually.

## Version History

| Date | Type | Change | Pull request |
| --- | --- | --- | --- |
| 2026-12-07 | Normative | Initial version. | Pending |

## Appendices

### Appendix A: Logon and session settings

| Setting | Value |
|---|---|
| Failed logons | Lock after 5 failures within 5 minutes, for at least 30 minutes ([BU IAM]) |
| Session idle timeout (web console, API) | 10 minutes |
| Network session idle timeout (SSH, VPN) | 10 minutes |
| Maximum session | 24 hours |
| Screen lock on every endpoint used to access the system (provider, security and customer staff) | 15 minutes ([BU MSS]) |
| Disable unused accounts | 90 days; privileged accounts 30 days |
| MFA | Required for all users, and for local and network access to every privileged account (see the break-glass item under [Accounts](#accounts), and [Remote access](#remote-access)) ([BU IAM], [BU MSS]) |
| Passwords | Users authenticate with their institutional login, whose password rules are set by the institution. Password composition, change and reuse requirements (3.5.7, 3.5.8) are not applicable to this system |

### Appendix B: Roles permitted remote privileged access

| Privileged function or information | Roles |
|---|---|
| Managing user accounts and group membership | ISSO; Tenant Admin, within its own tenant |
| Node shell (`oc debug node`, SSH) | Platform/Infrastructure Admin, MOC Engineer, BU IS&T Ops Engineer |
| BMC access | Platform/Infrastructure Admin |
| Reading Secrets or keys | Cloud Service Provider, MOC Engineer |
| etcd backup and restore | MOC Engineer, Platform/Infrastructure Admin |
| Reading audit logs | ISSM, ISSO, Auditor, MOC Engineer |
| Reading scan results | ISSM, ISSO, Auditor, MOC Engineer, Platform/Infrastructure Admin |

## Supporting Documents

- [Requirement mapping](./requirement-mapping/) — how this policy maps to NIST SP 800-171 objectives, and which are also covered in the SDLC.

## Related Policies and Resources

- [Secure SDLC Policy](https://github.com/CCI-MOC/ops-docs/pull/50) — change control, deployment identities, secrets, keys and cryptography.
- [BU Identity and Access Management Standards][BU IAM]
- [BU Minimum Security Standards][BU MSS]
- [BU Data Access Management Standard][BU DAM]

[BU IAM]: https://www.bu.edu/policies/identity-and-access-management/
[BU MSS]: https://www.bu.edu/policies/minimum-security-standards/
[BU DAM]: https://www.bu.edu/policies/1-2-b-data-access-management-policy/
