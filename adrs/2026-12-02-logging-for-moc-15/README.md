---
title: Logging for MOC 1.5
standards: [nist-au]
---

## Context

This ADR determines what's in scope for logging for MOC 1.5

## Decision

### AWS

- Keycloak EKS logs
- GuardDuty
- Inspector
- Config
- Separate alerting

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

What becomes easier or more difficult to do because of this change?

## See also

List here links to supporting documentation, related ADRs or RFCs, etc.
