---
title: MOC 2.0 glossary
---

Quick lookup for terms used across MOC 2.0. For any NIST term not here, use the
[NIST CSRC Glossary](https://csrc.nist.gov/glossary).

[A](#a) · [B](#b) · [C](#c) · [D](#d) · [E](#e) · [F](#f) · [G](#g) · [H](#h) ·
[I](#i) · [K](#k) · [L](#l) · [M](#m) · [N](#n) · [O](#o) · [P](#p) · [R](#r) ·
[S](#s) · [T](#t) · [V](#v) · [W](#w) — [Terms to avoid](#terms-to-avoid) ·
[Where to look things up](#where-to-look-things-up)

## A

**3PAO / C3PAO** — Third-party assessment organization that performs a full
security control assessment.

**ACM (Red Hat Advanced Cluster Management)** — Red Hat's tool for managing a
fleet of OpenShift clusters: provisioning, policy, and identity mappings across
them.

**ACME** — The protocol by which software requests a TLS certificate and proves
domain control, without a human.

**ACS (Red Hat Advanced Cluster Security for Kubernetes)** — Kubernetes-native
security platform: vulnerability scanning of running workloads, admission-time
policy enforcement, and configuration checks across clusters. It scans images
already deployed, which is a different job from scanning images at rest in a
registry; its audit events are one of the sources feeding the log pipeline.

**AdminNetworkPolicy** — Cluster-scoped traffic policy, evaluated ahead of
tenant policy; the floor a tenant cannot lift.

**AO (Authorizing Official)** — The senior executive who formally accepts
responsibility for operating a system at a stated level of risk.

**API audit log** — A cluster's record of every API request: calling identity,
verb, object, timestamp.

**API traffic** — Control-plane and management calls, as distinct from
application traffic and from storage data traffic. In MOC 2.0 it covers a
tenant's `oc` and `kubectl` calls to their cluster API and the platform's calls
to the storage array's management interface.

**Audit gap (log loss)** — A period in which audit events were not delivered or
stored, leaving activity in that window unaudited. Because audit coverage is
itself a control, a gap is handled as an incident rather than a backlog.

**Audit log retention** — How long audit records are kept before deletion,
normally a minimum that differs by tier: a searchable hot or warm store for
recent activity, and a longer-term archive, often write-once, for forensic use.

## B

**Baseline configuration** — The agreed, auditable specification of a system at
a point in time — OS and operator versions, IaC, package lists, network and
physical topology — changeable only through change control.

**BMC** — Baseboard management controller: out-of-band access to a server's
power and console, below the OS.

**br-ex** — The OVS bridge that claims a node's primary NIC; the node's own IP
moves onto it.

**Break-glass account** — An emergency local admin credential, held encrypted
and vaulted, whose use requires notification and written justification.

## C

**CCB (Change Control Board)** — The body that reviews and approves or rejects
changes to the baseline configuration, each with a documented change type and
security impact statement.

**cert-manager** — The component that obtains and renews TLS certificates
automatically, using ACME.

**Certificate of Sanitization** — A signed record that data was destroyed to a
stated standard, given to a departing tenant as evidence of clean offboarding.

**CILogon** — Federated identity service used for tenant and external
university users, not for administrative cluster operations.

**CIS Level 1 Benchmarks** — Center for Internet Security configuration
profiles of best-practice settings that reduce attack surface.

**Cloud Provider Admin** — The provider super-user: onboards tenants, sets
quotas, owns global catalogs.

**Cluster-Deploying Admin** — The admin who deploys hosted OpenShift clusters
for tenants. Distinct from the provider super-user and from a tenant admin.

**CMMC (Cybersecurity Maturity Model Certification)** — The DoD's verification
mechanism; Level 2 aligns with the 110 requirements of NIST SP 800-171, with
third-party validation on top.

**Compensating control** — An alternative measure that mitigates a risk where a
requirement cannot be met for legitimate technical or operational reasons.

**Component inventory** — The list of system components subject to
configuration baselines: network, compute, storage, devices, data centre
locations.

**Control ownership** — Naming, for a single requirement, who is accountable,
who implements the mechanism, who produces evidence, and who judges whether the
evidence suffices. An unnamed owner is the common failure.

**CoreDNS** — The in-cluster resolver for service names; internal, and
unrelated to external DNS.

**CSI** — The storage plugin interface: how a persistent volume claim becomes
real storage.

**CUI (Controlled Unclassified Information)** — Information the government
creates or possesses, or that is created or possessed for it, that law or
policy requires to be handled with safeguarding or dissemination controls. In
universities it usually arrives through federal research contracts.

**CVSS (Common Vulnerability Scoring System)** — The standard severity ranking
for vulnerabilities: critical, high, medium, low.

## D

**Dev / Staging / Production** — The three environment tiers. Dev is where
changes are built; staging is production-shaped and used to validate a change;
production serves real users and holds real data. Which tiers sit inside a
compliance boundary is a property of the system, not of the words.

**DNS-01** — The ACME challenge type that proves domain control by writing a
DNS TXT record.

**Dynamic Address Group** — A PAN-OS address group whose membership comes from
tags updated by API rather than a static list.

## E

**EAB (External Account Binding)** — Ties an ACME client to an existing account
at a private CA.

**Egress firewall** — In-cluster policy restricting which external destinations
a namespace may reach.

**Egress IP** — A stable source address pinned to a namespace, so outbound
traffic keeps an identity a firewall can match.

**Enclave** — See [Security boundary](#s).

**Examine / Interview / Test** — The three assessment methods in NIST SP
800-171A. Examine inspects documentation and configuration; interview verifies
how something works with the people responsible; test verifies the mechanism
works.

**ExternalDNS** — Reconciles DNS records continuously from cluster resources;
supports only specific providers.

## F

**FCI (Federal Contract Information)** — Information not for public release,
provided by or generated for the government under a contract. Requires baseline
protection, lower than CUI.

**FIPS 140-2** — The US standard for approving cryptographic modules;
FIPS-validated encryption is required for protecting CUI. FIPS 140-3 supersedes
it.

## G

**GlobalProtect** — Palo Alto's VPN; it authenticates by SAML to an identity
provider, which is where MFA is enforced.

## H

**HCP (Hosted Control Plane)** — Architecture in which cluster control planes
run as pods on a shared cluster rather than on each cluster's own nodes, while
worker nodes stay dedicated.

## I

**Infra cluster** — The shared cluster that hosts control planes and shared
services. Distinct from infra nodes.

**Ingress / Route** — How an application is published, fronted by a wildcard
DNS record per cluster.

**ISA (Interconnection Security Agreement)** — A formal document specifying the
security requirements for a connection between two systems.

**ISSM (Information System Security Manager)** — Responsible for a system's
information assurance programme and for seeing that its policies and procedures
are followed.

**ISSO (Information System Security Officer)** — The ISSM's primary technical
advisor, managing day-to-day security posture, compliance interpretation, and
evidence.

**IVP (Infrastructure Validated Pattern)** — A capability released as a
validated, pre-tested pattern rather than one-off local engineering, so the
result is reproducible and adoptable elsewhere.

## K

**Keycloak** — Identity and access management application used for cluster user identity
and federation.

## L

**localnet** — The Multus mode that attaches a pod directly to a fabric VLAN.

**Loki** — Log aggregation, holding recent audit and infrastructure logs for
search.

## M

**Machine network** — A cluster's node IPs, on real NICs: the only one of the
three cluster address spaces the fabric routes and firewalls.

**MACsec** — Link-layer encryption between switches; a property of specific
switch models.

**MetalLB** — Allocates addresses from a delegated pool for LoadBalancer
services on bare metal.

**MFA (Multi-factor authentication)** — Two or more verification factors. NIST
800-171 requires it for local and network access to privileged accounts, and
network access to non-privileged ones. Over a VPN it is enforced at the
identity provider, not the VPN.

**MLAG** — Two switches presenting as one to a downstream device, for link and
device redundancy.

**MOC Engineer** — Platform engineering: cluster lifecycle, networking, GitOps
and IaC, platform-level secrets and identity.

**Multi-tenancy** — One set of infrastructure serving multiple independent
tenants, with the isolation controls that implies. Kubernetes permits all
pod-to-pod traffic by default, so isolation in a cluster is configured, not
inherited.

**Multus** — Gives a pod additional network interfaces beyond the overlay.

## N

**NetBox** — Open-source source of truth for network and hardware inventory:
servers, racks, cabling, IPAM, VLAN allocation.

**NetworkPolicy** — Namespace-scoped pod traffic policy, set by the tenant.
Allow-all until configured.

**NIST Dev** — MOC 2.0's regulated-development environment: separate hardware
from NIST Prod, same IaC, no customers and no research data, outside the
compliance boundary.

**NIST Prod** — MOC 2.0's regulated production environment, inside the
compliance boundary, holding customer and research data.

**NIST SP 800-171** — The 110 requirements for protecting CUI in non-federal
systems. MOC 2.0 implements against Revision 2; RFC 07 cites Revision 3
numbering, so say which revision you mean.

**NIST SP 800-171A** — The assessment procedures for those requirements, and
therefore the shape the evidence has to take.

**Node roles** — Control plane, worker, and infra. Infra nodes are workers
reserved for platform components, unrelated to the infra cluster.

**Node VLAN** — The VLAN a cluster's nodes sit on, carrying the machine
network.

**Non-NIST environment** — Any environment outside the NIST Prod and NIST Dev
boundary, including Open Science.

## O

**Open Science** — MOC 2.0's unregulated production environment, on separate
hardware from the NIST environments, for research, courses, and testing.

**OSAC (Open Sovereign AI Cloud)** — An upstream open source project, run as a
Red Hat Research platform, that "gives cloud providers a complete platform to
offer self-service provisioning of a range of services and infrastructure" —
VMs, bare metal hosts, OpenShift clusters, OpenShift AI, Model as a Service —
integrated with the provider's existing infrastructure. The wording is Red Hat
Research's; see [its project
page](https://research.redhat.com/blog/research_project/open-sovereign-ai-cloud/).

**OVN-Kubernetes** — OpenShift's network plugin; builds the pod overlay and
enforces NetworkPolicy.

## P

**PAN-OS** — The Palo Alto firewall operating system.

**Platform Implementation Engineer** — The role that implements and sets up the
regulated architecture; a role, not an organizational affiliation.

**POA&M (Plan of Action and Milestones)** — The record of known deficiencies
with owners and dates. A deficiency placed on one to reach a passing score must
be remediated within 180 days of the assessment.

**Pod network** — A cluster-internal, encapsulated address space, commonly
identical across clusters and not fabric-routable.

**Pure FlashBlade** — The storage array: FIPS full-disk encryption, SafeMode
snapshots, multi-tenancy through Realms.

**PVC** — A persistent volume claim: a pod's request for storage.

## R

**RBAC (Role-based access control)** — Regulating access by the role a person
holds, following least privilege.

**RDMA / RoCE** — Direct memory access across the network; the low-latency
transport for GPU workloads.

**Realm** — A Pure FlashBlade tenancy boundary: access controls, quotas, and
admin scope inside the array.

**Red Hat cloud extensions** — Red Hat's commercial offering built on the OSAC
project, announced 13 November 2026 and in early access then, packaging bare
metal, VMs, clusters, and models as a service on a provider's own OpenShift
stack. OSAC was not renamed; the two names are the upstream project and the
product.

**Redfish** — The standard API for managing a server through its BMC, used for
automated bare-metal provisioning.

**Remediation** — Correcting a vulnerability or control deficiency. A
remediation timeline is the maximum time allowed, set by severity; MOC's
governing numbers are in BU's [Vulnerability Management
Standard](https://www.bu.edu/policies/vulnerability-management-standard/).

**RFC2136** — The standard for dynamic DNS updates, for example to BIND.

## S

**Scan of Record** — The official, scheduled vulnerability and configuration
scan whose results are retained as evidence and drive remediation tickets.

**SDLC (System development life cycle)** — The managed progression of software
and configuration from inception through disposal, with security considered at
each stage.

**Security boundary (enclave)** — A dedicated, isolated segment built
specifically to store and process CUI. Drawing it tightly is what keeps the
controls off everything else.

**Service network** — A cluster's virtual service addresses: never on a wire,
existing only in each node's flow tables.

**SIEM / ConMon** — Collection and analysis of security events over time. Also
called continuous monitoring.

**SNAT** — Source address translation: pod traffic leaving a cluster carries
the node's address, not the pod's.

**SPRS (Supplier Performance Risk System)** — Where a NIST 800-171
self-assessment score, out of 110, is registered for federal contract
eligibility. Requires a CAGE code.

**SR-IOV** — A hardware-virtualised slice of a NIC handed to a pod for
line-rate, low-latency access.

**SSP (System Security Plan)** — The document describing the system boundary,
the environment, and how each of the 110 requirements is implemented. The
primary evidence of compliance status.

**Storage VLAN** — A VLAN dedicated to traffic between nodes and a storage
array, kept off the node VLAN so storage I/O and cluster traffic don't contend.

## T

**Tenant** — The organization that contracts for service: a university, a
startup, a public-sector partner. The unit of onboarding, quota, and
offboarding. Say project when you mean the unit of work or billing, and
namespace when you mean the Kubernetes object.

**Tenant Admin** — Manages their own organization's configuration and sees its
usage.

**Tenant User** — End user who self-serves clusters and VMs and manages their
own resources' lifecycle.

**Thanos** — Long-term metric storage and query layer.

**Types of change** — Significant: affects security posture, boundaries, or
data protection, and needs pre-implementation approval. Standard: routine,
pre-authorized, logged by ticket. Emergency: urgent mitigation, ratified
retroactively.

## V

**VLAN (virtual LAN)** — A separate layer 2 broadcast domain over shared
switches. Devices on different VLANs cannot reach each other without passing a
router or firewall, which is why a VLAN is the usual unit for separating
environments.

## W

**Wildcard record** — A DNS record of the form `*.apps.<cluster>.<domain>`,
fronting every application on a cluster.

## Terms to avoid

| Avoid | Use instead |
| --- | --- |
| compliant cluster, non-compliant cluster | NIST Prod, NIST Dev, Open Science |
| secure cluster, non-secure cluster | NIST environment, non-NIST environment |
| "tenant", where the project is meant | project |
| "tenant", where the namespace is meant | namespace |
| "the NIST cluster", singular | name it: NIST Prod or NIST Dev |
| "OSAC", where the commercial layer is meant | Red Hat cloud extensions |
| "IaC boundary" | authorization boundary, or the Git baseline |

## Where to look things up

- [NIST CSRC Glossary](https://csrc.nist.gov/glossary) — about ten thousand
  NIST terms, each with the publication it comes from. Cite the publication,
  not the site.
- [CUI Registry](https://www.archives.gov/cui/registry) — the CUI categories
  and the authority behind each.
- [NIST SP 800-171 Rev.
  2](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-171r2.pdf)
  — the requirements themselves, in chapter 3.
- [NIST SP
  800-171A](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-171a.pdf)
  — the assessment procedures.
