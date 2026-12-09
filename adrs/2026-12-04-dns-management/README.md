---
title: Standardizing domain resource records for OpenShift clusters
---

## Context

We have ~~three~~ ~~four~~ several mechanisms for managing DNS records:

1. We declare hosted zones in the [moc-aws] repository. A hosted zone is a container for DNS records in a specific DNS (sub-)domain. Declaring a hosted zone creates the hosted zone resource itself and populates it with `SOA` and `NS` records.

1. We manage static records for entire zones through the [moc-dns] repository. By "static" we mean that they only change when we make explicit manual updates to the repository. The [moc-dns] repository is authoritative for a zone: any resource records in the zone that are not managed by the repository will be removed whenever we apply changes. As of this writing, the [moc-dns] repository manages:

    - `massopen.cloud`
    - `int.massopen.cloud`
    - `ocp.massopen.cloud`

1. We manage individual static records in the [moc-aws] repository. These records are managed with [OpenTofu], which will only reconcile resources it knows about -- in other words, OpenTofu will not make any changes to resource records other than the ones it has been explicitly configured to manage. These ~~are~~ should be only wildcard records for hub cluster ingress routers.

1. The [external DNS operator](https://github.com/openshift/external-dns-operator) on hosted clusters is responsible for creating records for the hosted cluster. These records include:

    - The internal API endpoint (a private address on the machine network).
    - The external API endpoint (a publicly routable address used for external access to the API).
    - The hosted cluster ingress.
    - The S3 endpoint used by the COSI driver

1. [cert-manager] creates dynamic records in order to respond to ACME [DNS-01] challenges. These records are ephemeral (that is, they are removed after the challenge is complete).

1. [AWS Certificate Manager][acm] ("the other ACM") requires a validation record in DNS, which we manage in the [moc-aws] repository. Unlike domain validation records used by ACME, ACM requires a persistent record.

## Problems with the current model

1. There are too many decisions.

    Cluster hostnames and zones require manual selection, leading to inconsistency and decision fatigue.

1. What do we do about hub clusters?

    While we have some automated mechanisms in place for generating the domain records required by hosted clusters, we don't (currently) have similar mechanisms in place for hub clusters.

1. Conflicts between dynamic records and statically managed zones.

    If a tool like ACM or the external DNS operator creates a resource record in a zone managed by the [moc-dns] repository, that record will be deleted the next time [moc-dns] applies an update to the zone.

1. Proliferation of hosted zones.

    We are creating multiple hosted zones for each new cluster. This introduces both additional (though minimal) financial costs and management overhead, and may also cause confusion.

[moc-aws]: https://github.com/CCI-MOC/moc-aws/
[opentofu]: https://opentofu.org/
[cert-manager]: https://cert-manager.io/
[dns-01]: https://letsencrypt.org/docs/challenge-types/#dns-01-challenge
[acm]: https://aws.amazon.com/certificate-manager/
[moc-dns]: https://github.com/cci-moc/moc-dns/

## What do we actually need?

For any OpenShift cluster, we need the following entries:

| What                  | Why                                                       | Example                      |
| --------------------- | --------------------------------------------------------- | ---------------------------- |
| External API endpoint | Client access to Kubernetes API                           | `api.<cluster>.<domain>`     |
| Ingress wildcard      | Allows Routes to share a common certificate               | `*.apps.<cluster>.<domain>`  |
| EverPure object proxy | Provides a trusted endpoint for object storage operations | `s3.apps.<cluster>.<domain>` |

For a hub cluster, we also need:

| What                                     | Why                                                                     | Example                        |
| ---------------------------------------- | ----------------------------------------------------------------------- | ------------------------------ |
| Internal API endpoint                    | Access to API by hosted clusters                                        | `api-int.<cluster>.<domain>`   |
| Hosted cluster ingress external wildcard | Expose hcp services externally without exposting default Ingress | `*.hcp.<cluster>.<domain>`     |
| Hosted cluster ingress internal wildcard | Expose hcp services internally without exposing default Ingress         | `*.hcp-int.<cluster>.<domain>` |

The "hosted cluster ingress external wildcard" is used to handle services on the hub that are required for login to hosted clusters:

- `oauth-<cluster>`

The "hosted cluster ingress internal wildcard" is used to handle services on the hub that are required by the hosted cluster:

- `ignition-server-<cluster>`
- `konnectivity-<cluster>`

## Proposed naming standard

### Environment

An "environment" consists of a single hub cluster and the spoke clusters that it manages (which can be some combination of hosted clusters and standalone clusters). Each environment gets it own hosted zone in AWS, which eliminates any potential conflicts with zones managed in the [moc-dns] repository. We cannot mix management mechanisms: all resource records for zones covered by this proposal must be managed through our OpenTofu-based AWS configuration. The base domain for an environment is:

- `<environment>.massopen.cloud`

#### Examples

- `oac.massopen.cloud`
- `oac-dev.massopen.cloud`
- `se.massopen.cloud`
- `se-dev.massopen.cloud`

### Hub clusters

The base domain for a hub cluster is `hub.<environment>.massopen.cloud`. This will result the following records:

- `api.hub.<environment>.massopen.cloud`
- `s3.hub.<environment>.massopen.cloud`
- `*.apps.hub.<environment>.massopen.cloud`

For a hub providing Hosted Control Plane services, this will also include:

- `*.hcp.hub.<environment>.massopen.cloud`
- `*.hcp-int.hub.<environment>.massopen.cloud`

#### Examples

- `api.hub.se.massopen.cloud`
- `console-openshift-console.apps.hub.se.massopen.cloud`

### Spoke clusters

The base domain for a spoke cluster is `<cluster>.<environment>.massopen.cloud`. For example, for a cluster named `workload0` in the `se` environment, that would be:

- `workload0.se.massopen.cloud`

This will result in the following records:

- `api.<cluster>.<environment>.massopen.cloud`
- `api-int.<cluster>.<environment>.massopen.cloud`
- `s3.<cluster>.<environment>.massopen.cloud`
- `*.apps.<cluster>.<environment>.massopen.cloud`

For a hosted cluster that provides an external endpoint, this will also include the following names that will be resolved by the hub hcp/hcp-int ingress wildcards:

- `oauth-<cluster>.hcp.hub.<environment>.massopen.cloud`
- `konnectivity-<cluster>.hcp-int.hub.<environment>.massopen.cloud`
- `ignition-server.<cluster>.hcp-int.hub.<environment>.massopen.cloud`

#### Examples

- `api.workload0.se.massopen.cloud`
- `api.workload0-staging.se.massopen.cloud`
- `oauth-workload0.hcp.hub.se.massopen.cloud`
- `console-openshift-console.apps.workload0.se.massopen.cloud`

## What does this get us?

Having a systematic naming convention for clusters means that we can derive all of the required resource records from a reduced set of inputs. For setting up a hub cluster we need only:

- The environment name
- IP addresses for the api, default ingress wildcard, hcp-int/hcp-ext wildcards, and the S3 proxy.

For a hosted cluster, we need only:

- The cluster name
- The environment name
- IP addresses for the api, api-int, S3 proxy, and default ingress.

We can craft a module in our [moc-aws] repository that will take these values as inputs and create all the necessary records (and potentially also handle the required policy configuration to enable cert-manager, external secrets, and other tooling that interacts with AWS resources).

## What's still missing?

Creating a new hosted zone requires placing [nameserver delegation records] in the parent domain. This proposal makes `massopen.cloud` the parent domain for each environment, and as of this writing that domain is managed using [moc-dns], which means we cannot automatically add records their through our OpenTofu configuration. We will need to either:

1. Move management of the massopen.cloud domain into the [moc-aws] repository, or
2. Use a different parent domain for our OpenShift clusters.

[nameserver delegation records]: https://en.wikipedia.org/wiki/Domain_Name_System#Delegation
