---
title: Separate hub configuration from oac-apps
standards: [nist-cm]
---

## Context

`oac-apps` holds both the Helm charts we deploy and the configuration of every
cluster that deploys them, and every hub tracks its `main` branch. Right now
it is one big bundle, and that is unlikely to be viable long-term
([MOC-issues #801][801]). A commit to `oac-apps` can immediately affect every
running cluster, so there is no way to move a change from development to
staging to production ([MOC-issues #804][804]).

### How a hub is assembled today

```mermaid
flowchart TD
    op["Operator, once per hub: render bootstrap chart with hubName, oc apply"]
    boot["bootstrap Application"]
    as["applicationsets chart: 17 ApplicationSets, 2 Applications"]
    hc["hub-components: fixed list of 24 charts, plus a compliance set on marked hubs"]
    hcl["hosted-clusters and hosted-cluster-compliance: one per directory"]
    ms["13 managed sets: chart list times ACM placement"]
    ca["cluster-apps and hub-pure-cosi"]
    render["Argo CD renders each chart with values layered per hub and per cluster"]

    op --> boot --> as
    as --> hc --> render
    as --> hcl --> render
    as --> ms --> render
    as --> ca --> render
    hcl -. "ACM imports the new cluster, placements then match" .-> ms
```

Every arrow in that picture reads `oac-apps` at `main`. At commit `41f44da`
that is 33 references in 25 files: the bootstrap Application, the 19 templates
under `applicationsets/templates/`, and five drop-in Applications under
`apps/`.

### What is in the repository

| Item | Count |
|---|---|
| Hubs | 4 (`oac-dev-infra`, `oac-prod-infra`, `bu-ist-demo-infra`, `compliant-dev-infra`) |
| Hosted clusters | 7 |
| Charts | 60 |
| Directories keyed by hub name | 4 (`values/`, `hosted-clusters/`, `apps/`, `kustomize/pure-cosi/overlays/`) |

These counts are from `41f44da`, the baseline for the examples. The
repository has moved since. At `e5e39de` (2026-12-14) there is a fifth hub,
`se-prod-hub`, which carries a compliance marker, and the `applicationsets`
chart renders 18 ApplicationSets and 2 Applications. The design below does
not depend on the counts.

### What works and should be kept

The charts themselves are hub-agnostic. No chart template contains a hub or
cluster name, and no chart carries a `repoURL` or `targetRevision`. Everything
hub-specific arrives through the values layering from the multi-hub design,
with `hubName` as the single per-hub input. That separation is what makes a
split practical, and this ADR does not change it.

### What is difficult

1. A change cannot be promoted. A merge to `main` reaches every hub at once:
   development, staging, production and compliant hubs alike. There is no
   point at which a change is approved for a particular hub, and no record of
   what a hub was running at a given time (NIST 800-171 3.4.3, configuration
   change control).
2. All hubs' configuration sits under the same write permissions. Restricting
   who may change a compliant hub is a convention, not a repository setting
   (3.4.5, access restrictions for change).
3. The common component list does not fit every hub. `hub-components` deploys
   the same 24 charts everywhere. Rendering each chart with each hub's values
   gives the following. This is from rendering the charts with `helm template`
   (Helm 3.18.5) at commit `41f44da`, after running `helm dependency build`
   for each chart. This is not from Argo CD on the clusters and still needs
   confirming there.

   | Hub | Charts that render | Charts that fail on a required value |
   |---|---|---|
   | `oac-dev-infra` | 24 of 24 | none |
   | `oac-prod-infra` | 24 of 24 | none |
   | `bu-ist-demo-infra` | 22 of 24 | `lvmcluster`, `object-storage-proxy` |
   | `compliant-dev-infra` | 24 of 24 | none |

   We already work around this in two ways. `github-oauth`,
   `github-group-sync` and `keycloak-oauth` are per-hub drop-ins under `apps/`
   (`keycloak-oauth` is now a drop-in on three of the four hubs). Compliance
   charts are switched on per hub by the `compliance.yaml` marker, through
   `hub-components-compliance` and `hosted-cluster-compliance`.

## Decision

We separate code from configuration, following the discussion in
[MOC-issues #802][802]. The approach is the one tzumainn proposed there, with
the compliance layering EldritchJS described in [MOC-issues #803][803].

- `oac-apps` becomes the code repository and starts tagging releases.
- Each hub, together with its hosted clusters, gets its own configuration
  repository.
- Each hub repository states which release of `oac-apps` the hub runs.
- A hub repository may also state which commit of its own configuration
  the hub runs. This is optional per hub and defaults to `main`.
- Existing OAC hubs are not migrated. They are due to be decommissioned, and
  their directories are removed from `oac-apps` when they go.
- `compliant-dev-infra` is not covered by that. It is proposed as the MOC 1.5
  development hub ([MOC-issues #790][790]) and is not due to be
  decommissioned. It stays on `oac-apps` at `main` for now: compliance work
  is in active development there against a mid-January deadline, and moving
  a running hub in the middle of that is not worth the disruption. When it
  moves is deferred item 6.
- `se-prod-hub`, a second compliant hub added since the baseline, is in the
  same position today: it reads `oac-apps` at `main`. Whether it starts on a
  hub repository is part of deferred item 6.
- Hub repositories are named `hub-config-<name>`.

### Repository layout

```mermaid
flowchart LR
    subgraph code["oac-apps: code, tagged releases"]
        direction TB
        subgraph pinned["Pinned together by the hub"]
            direction TB
            charts["charts/"]
            appsets["applicationsets/"]
            kbase["kustomize/pure-cosi/base"]
        end
        bootc["bootstrap/: applied once, by hand"]
        ci["scripts/ and CI"]
    end

    subgraph hub["Hub repository: one per hub"]
        direction TB
        pin["bootstrap/applicationsets.yaml: names the release"]
        vals["values/"]
        hcs["hosted-clusters/"]
        apps["apps/"]
        kov["kustomize overlay for this hub"]
    end

    cluster["Hub cluster, Argo CD"]

    pin -- "pins" --> pinned
    code --> cluster
    hub --> cluster
```

| Directory | Today | After |
|---|---|---|
| `charts/` | `oac-apps` | `oac-apps` |
| `applicationsets/` | `oac-apps` | `oac-apps` |
| `bootstrap/` | `oac-apps` | `oac-apps` |
| `kustomize/pure-cosi/base` | `oac-apps` | `oac-apps` |
| `values/<hub>/` | `oac-apps` | hub repository |
| `hosted-clusters/<hub>/`, including the `compliance.yaml` marker | `oac-apps` | hub repository |
| `apps/<hub>/` | `oac-apps` | hub repository |
| `kustomize/pure-cosi/overlays/<hub>/` | `oac-apps` | hub repository |

Hub repositories keep the directory structure we have today. The kustomize
overlay moves with the rest because it is also keyed by hub name, and
`hub-pure-cosi` reads it by path.

### Finding the hub repository

The location of the hub repository is a value with an empty default, so that
a hub which sets nothing keeps reading its configuration from `oac-apps`:

<!-- {% raw %} -->
```
{{- $hub := required "hubName must be set" .Values.hubName }}
{{- $configRepoURL := .Values.configRepoURL }}
```
<!-- {% endraw %} -->

An earlier sketch in [#802][802] derived the URL from the hub name
(`CCI-MOC/<hub>-config`). Because every hub tracks `main`, the existing hubs
would pick up that template on merge and look for repositories that do not
exist. With the empty default, and with `chartsVersion` and `configVersion`
defaulting to `main`, existing hubs are unaffected and only a new hub sets
any of the three values.
Empty rather than the `oac-apps` URL because the templates have to tell the
two cases apart: a hub with its own repository gets a second source, and one
without keeps the single source it has today. It also keeps the repository
naming convention, `hub-config-<name>`, out of the templates, so the
convention can change without a chart release.

This was applied to `bootstrap` and `hub-components` in a scratch copy and
rendered for both cases (Helm 3.18.5, no cluster):

| Case | Configuration source | Charts source |
|---|---|---|
| Existing hub, nothing set | `oac-apps` at `main`, one source | `oac-apps` at `main` |
| New hub, URL and release set | hub repository at `main`, `$config` ref | `oac-apps` at `v1.0.0` |
| New hub, all three set | hub repository at the pinned commit, `$config` ref | `oac-apps` at `v1.0.0` |

The third row was not part of that render. It was run on a local cluster on
2026-12-14; see "Tested on a local cluster" below.

### Visibility and access

Hub repositories hold the values that [ops-docs PR #49][ops49] proposes to
keep out of public repositories: IP addresses, hostnames and network
topology. The split described here gives those values a natural home, so hub
repositories should be able to be private, with the charts staying public.

That has two consequences:

- Argo CD needs a read credential for a private hub repository. It has to
  exist in `openshift-gitops` before the bootstrap Application is applied, so
  bringing up a hub gains one step. Argo CD supports GitHub App credentials
  for repositories; which credential we use is deferred item 5.
- Hub repositories, their branch protection and their required reviewers are
  created through [moc-github][moc-github], in line with the change control
  described in [ops-docs PR #59][ops59].

### Where the version is written

The release is pinned in the hub repository, in one place, and covers both
the ApplicationSet templates and the charts they deploy.

The earlier sketch in [#802][802] put `chartsVersion` in a `bootstrap.yaml`
in the hub repository and used it for the chart source only, leaving the
`applicationsets` path on `main`. That allows skew: if a component is added
to `hub-components` on `main`, a hub pinned at `v1.0.0` generates an
Application for a chart that is not in its release. A change to an
ApplicationSet template would also reach a compliant hub without passing that
hub's review.

[MOC-issues #831][831] is a current example. Its last step removes
`patch-operator` from the `hub-components` list. That is a change to a
template, not to a chart, so with a charts-only pin it would reach every hub
on merge, including a hub pinned to an older release.

Instead, the hand-applied bootstrap Application does one thing, which is to
watch a directory in the hub repository:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: bootstrap
  namespace: openshift-gitops
spec:
  project: default
  source:
    repoURL: https://github.com/CCI-MOC/hub-config-moc-dev.git
    targetRevision: main
    path: bootstrap
  destination:
    server: https://kubernetes.default.svc
    namespace: openshift-gitops
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
```

That directory holds one file, `bootstrap/applicationsets.yaml`, which is the
pin:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: applicationsets
  namespace: openshift-gitops
spec:
  project: default
  source:
    repoURL: https://github.com/CCI-MOC/oac-apps.git
    targetRevision: &release v1.0.0
    path: applicationsets
    helm:
      parameters:
        - name: hubName
          value: moc-dev
        - name: configRepoURL
          value: https://github.com/CCI-MOC/hub-config-moc-dev.git
        - name: chartsVersion
          value: *release
        - name: configVersion
          value: 4f1c2a9e7b3d5068a1c4e2f9b7d3a6c5e8f01b2d
  destination:
    server: https://kubernetes.default.svc
    namespace: openshift-gitops
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
```

The YAML anchor means the release is typed once, so the templates and the
charts cannot drift apart. `configVersion` is the second version line and is
described in the next section; a hub that leaves it out reads its
configuration at `main`. The hub name `moc-dev` is a placeholder; the
repository name follows from it as `hub-config-moc-dev`.

```mermaid
flowchart TD
    op["Operator, once per hub: oc apply the bootstrap Application"]
    boot["bootstrap Application: watches bootstrap/ in the hub repository"]
    pin["applicationsets Application: oac-apps at v1.0.0"]
    sets["ApplicationSets from the v1.0.0 templates"]
    appl["Generated Applications"]
    charts["charts/ from oac-apps at v1.0.0"]
    vals["values/, hosted-clusters/, apps/ from the hub repository at configVersion (main unless pinned)"]

    op --> boot --> pin --> sets --> appl
    appl --> charts
    appl --> vals
```

### Pinning the hub repository's own configuration

The release pin alone leaves the hub repository read at `main`: the values
files, the `hosted-clusters/` directories, the `compliance.yaml` and
`signing.yaml` markers, and the drop-ins. Those changes are reviewed pull
requests, but merge and deploy are the same event, and rolling the release
pin back does not roll the values back.

`configVersion` closes that. It is a second value in the same pin file,
defaulting to `main`, and the templates use it everywhere they read the hub
repository:

- the `revision` of every git generator. These read the cluster directories
  and the compliance and signing markers, which decide whether the compliance
  chart sets are applied at all, so a pin on the values files alone would be
  partial;
- the `targetRevision` of every `ref: config` source;
- `cluster-apps` and `hub-pure-cosi`.

The bootstrap Application still reads `bootstrap/` at `main`. It is the only
thing that does, and all it reads is the pin file. A hub that sets
`configVersion` to a commit SHA or a protected tag then has two steps for a
configuration change: review and merge the change, which deploys nothing,
then move the pin by a second pull request. Reverting a pin commit restores
both the release and the configuration it named.

Every version a hub runs is selected in that one file. Hosted clusters
follow their hub's pin; there is no per-cluster version.

What it costs:

- Every configuration change on a pinned hub takes two pull requests. For a
  development hub that is overhead, which is why the value is optional and
  defaults to `main`.
- One commit covers every cluster on the hub. Promoting a change for one
  hosted cluster also promotes whatever else has been merged for its siblings
  since the last pin move.
- A pin move is one reviewed decision, not an atomic change on the cluster.
  Argo CD picks the changes up together, but Applications that are removed
  as a result are pruned on their own schedule.

### What a generated Application becomes

`hub-components` renders one Application per component, 24 of them on every
hub, so it is the shape to read first. For `nmstate` on `oac-prod-infra`, the
Application is
[hub-components-before.yaml](examples/hub-components-before.yaml) today and
[hub-components-after.yaml](examples/hub-components-after.yaml) with the hub
pinned at `v1.0.0` and its configuration in `hub-config-oac-prod-infra`.

The chart source moves to the release. The values become a second source
marked `ref: config`, which the templates address as `$config`, and each
value file gains that prefix: `/values/oac-prod-infra/nmstate.yaml` becomes
`$config/values/oac-prod-infra/nmstate.yaml`. Nothing else about the
Application changes: same name, destination, ignore rules and sync policy.

The template change is in
[hub-components-template.diff](examples/hub-components-template.diff). The two
values and their defaults are added to the chart in
[applicationsets-values.diff](examples/applicationsets-values.diff). The
`$config` prefix and the second source are emitted only when
`configRepoURL` is set. A hub that sets neither it nor `chartsVersion`
keeps the single `source` it has today and reads the same paths; its
rendered Application is unchanged. Writing that case as a one-entry `sources`
list would rewrite every existing Application and break the chart's unit
tests, so the templates keep `source` when there is no hub repository.
That is why `configRepoURL` defaults to empty rather than to the `oac-apps`
URL, and why the templates never need two sources pointing at the same
repository.

The git generators that walk hub directories change as well, with no chart
source involved: the generator reads the hub repository at `configVersion`,
and the value files it points at move behind the same `$config` ref. See
[hosted-clusters-template.diff](examples/hosted-clusters-template.diff).

All three diffs are against `oac-apps` at `41f44da`, and both templates render
under Helm 3.18.5 with the values set and unset.

### Keeping drop-ins on the hub release

Keep the full Application manifests for optional deployments such as Keycloak
OAuth and invoicing. Today `cluster-apps` applies the files under `apps/<hub>/`
verbatim. Each child Application names its own source revision, so pinning the
parent or deleting the child's `targetRevision` does not pass the pin down.
While the current setup gives each drop-in control over its destination, sync
policy and values, it also lets an `oac-apps` chart follow `main` independently
of the rest of the hub.

For a hub with a config repository, make `apps/<hub>/` one Helm chart.
`cluster-apps` reads it at `configVersion` and passes `chartsVersion`,
`configRepoURL` and `configVersion` to it. Each existing drop-in moves under
`templates/`, uses `chartsVersion` for its `oac-apps` source and
`configVersion` for its `ref: config` source. Helm renders one Application
per drop-in. There is one `Chart.yaml`
per hub, including an empty chart if the hub has no drop-ins. Hubs that stay
on `oac-apps` keep the directory-mode parent and their existing drop-ins.

The complete example uses `oac-prod-infra` to show the shape of a migration;
the rollout below does not move that hub. Both charts are present in
`oac-apps` at `b035a47`; invoicing is absent at `41f44da`, the baseline for the
earlier examples. `v1.0.0` below is illustrative; use a release containing
both charts.

| Repository | Destination | Complete file |
|---|---|---|
| `oac-apps` | `applicationsets/templates/hub/cluster-apps.yaml` | [Parent Application template](examples/drop-ins/cluster-apps.yaml.gotmpl) |
| `hub-config-oac-prod-infra` | `bootstrap/applicationsets.yaml` | [Application holding the release pin](examples/drop-ins/applicationsets.yaml) |
| `hub-config-oac-prod-infra` | `apps/oac-prod-infra/Chart.yaml` | [Drop-in chart metadata](examples/drop-ins/Chart.yaml) |
| `hub-config-oac-prod-infra` | `apps/oac-prod-infra/templates/keycloak-oauth.yaml` | [Keycloak OAuth template](examples/drop-ins/keycloak-oauth.yaml.gotmpl) |
| `hub-config-oac-prod-infra` | `apps/oac-prod-infra/templates/invoicing.yaml` | [Invoicing template](examples/drop-ins/invoicing.yaml.gotmpl) |

Use the destination filenames above when copying the examples. Move the
existing Keycloak and invoicing values from
`values/oac-prod-infra/local-cluster/` in `oac-apps` to the same path in the hub
repo. The child Applications read them via `$config`, after the optional
hub-wide values files. Their names, namespaces, destinations, finalizers and
sync policies stay the same.

With Helm 3.18.5, both Application templates render with two example release
strings, an empty chart renders no Applications, and the drop-in templates
fail to render without a pin. Directory-mode output matches the original
`cluster-apps` at `41f44da`. The Argo CD handoff still needs a cluster test.

#### Required checks

The hub repo owns these templates, so it can also change them to bypass the
pin. Require a render-and-validate check on hub repo pull requests, with the
check defined outside the files that the pull request can change. Render the
whole drop-in chart with the proposed pin and inspect each Application's
`spec.source` or `spec.sources`. Every source that resolves to `oac-apps` must
use the pinned revision. Review and record exceptions for genuinely external
sources separately; those revisions are outside the hub pin.

The check must also render each selected `oac-apps` chart at that release
with the candidate hub values. Check that the intended values files exist:
`ignoreMissingValueFiles` can hide a missing override. Show which Applications
would be removed compared with the current configuration so reviewers can
distinguish a deliberate removal from an accidental omission.

#### Trade-offs

- Keeping the full Application preserves per-app settings. Driving optional
    apps from a component list would reduce repeated YAML but would also
    require the shared template to expose each override a hub needs.
- One invalid drop-in template can block the whole `cluster-apps` render.
    Existing Applications can still reconcile their last applied specs, but
    the parent cannot deliver an update until rendering is fixed.
- A pin bump changes both desired chart revisions, but the children reconcile
    independently. Consider promotion complete when the parent is synced and
    both children are synced and healthy at the requested revision. Rolling
    the release pin back does not roll back values on the hub repo's `main`;
    a hub that also sets `configVersion` rolls both back together.
- `cluster-apps` prunes removed Applications, and both examples have a
    resources finalizer. For a running hub, stage the complete drop-in chart
    and values first, then switch the existing parent directly to the new
    source with the same child names and namespaces. Keep the old files until
    the new source has reconciled, and test the handoff on a non-production
    cluster before moving a running hub.

### Promoting a release to a hub

A release reaches a hub through a pull request to that hub's repository which
changes the release line in `bootstrap/applicationsets.yaml`. On a hub that
pins its configuration, a merged configuration change reaches the hub the
same way, through a pull request that changes the `configVersion` line.

- The pull request is the approval, and the repository history is the record
  of what the hub ran and when.
- Review rules are per repository. A compliant hub can require a compliance
  reviewer through CODEOWNERS and branch protection without affecting a
  development hub.
- Promotion should not depend on one person. The people who may promote to a
    hub, and the people who may review for it, are groups, so that a release
    is not held up when someone is away. How those groups are set up is
    deferred item 1.
- A development hub may set the release to `main` and behave as hubs do today.
- Development, staging and production hubs each carry their own pin, so a
  release moves from one to the next as one small pull request per hub.
- Hubs that should move together pin the same tag. One shared release for all
  compliant hubs and a release per hub are both expressible, and the choice
  can change later without touching the templates.

This is the first of the three layers set out in [MOC-issues #803][803],
expressed as a per-hub pin instead of a shared tag or `compliant` branch. The
other two layers are unchanged by this ADR: CI that renders charts with a
compliant hub's values, and admission policy with the Compliance Operator on
the cluster. The CI layer has a natural home on the promotion pull request,
where the old and new release can be rendered with that hub's values and the
difference attached.

### Rollout

1. Add `configRepoURL`, `chartsVersion` and `configVersion` to the
   `bootstrap` and `applicationsets` charts, all defaulting to today's
   behavior. No hub changes.
2. Add the Helm-mode `cluster-apps` path and required hub PR check before
    adopting drop-ins on pinned hubs. Start tagging releases of `oac-apps`.
3. Create the first hub repository for the next hub that is built from
   scratch, and bring that hub up from it. `compliant-dev-infra` is not that
   hub; it stays on `oac-apps` through this step.
4. Once the compliance work on `compliant-dev-infra` has landed, decide
   whether to move it (deferred item 6). Moving it is a migration of a
   running hub: create its hub repository, move its directories out of
   `oac-apps`, and replace its bootstrap Application with one that reads the
   hub repository. That path has not been tried.
5. When the current OAC clusters are decommissioned, remove the hub
   directories from `oac-apps`.
6. Rename `oac-apps` if desired.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Only accept compliant changes into `oac-apps` | Rejected in [#803][803]: compliance depends on the values and the target cluster, not the chart alone, and it puts the burden on every contributor. |
| Separate compliant and non-compliant charts | Rejected in [#803][803]: they drift, and fixes are made twice. |
| A `compliant` or per-hub branch in `oac-apps` | Workable. Promotion becomes a branch move in the code repository, and the multi-hub design chose a single `main` specifically to avoid per-hub branches. |
| Pin only the charts and leave `applicationsets` on `main` | Simpler, with one fewer level. Allows the skew described above, and template changes reach a compliant hub unreviewed. |
| Move `charts/` out and leave configuration in `oac-apps` | Same versioning, but one configuration repository for all hubs, so no per-hub access control, and every existing hub breaks at once when the chart paths move. |
| Pass the release on the bootstrap command line | The pin would live in a cluster object, not in Git. No review and no history. |

## Consequences

### Easier

- Knowing what a hub runs. It is one line in one file, with history, or two
  lines on a hub that also pins its configuration.
- Rolling a hub back. On a hub that pins its configuration, reverting the pin
  commit restores the release and the values together.
- Gating a compliant hub. Review and write access are settings on that hub's
  repository.
- Changing a chart without touching production. Nothing moves until a hub
  takes the release.
- Standing up a new hub. The hub repository is small and self-contained.
- Mirroring for a disconnected site. A tagged release is something that can be
  copied; `main` is not.

### Harder

- A fix takes two steps to reach a hub: a release of `oac-apps`, then a pull
  request per hub. For a compliant hub the delay is intended. For an urgent
  fix it is overhead, and the answer in [#803][803] is fast promotion, not a
  second development line.
- A change that alters a chart's values interface can no longer land in one
  commit with its values. Required values and breaking changes need to be
  stated in release notes.
- There is one more level in the chain (bootstrap, `applicationsets`,
  ApplicationSets, Applications).
- On a hub that pins its configuration, every configuration change takes two
  pull requests, and one pin move promotes all of that hub's merged changes
  at once, for every cluster on it.
- The hub repository names a path inside `oac-apps`. Renaming
  `applicationsets/` would touch every hub repository.

### Not changed

- The pin covers what Argo CD deploys, which is `oac-apps`. It does not cover
  `oac-infra`. Nothing in `oac-infra` reaches a hub on merge, but its
  playbooks are run from `main` against a shared inventory and the repository
  has no tags. A later change can be run against a hub that was built with
  older code. See deferred item 7.
- Hubs without a hub repository keep following `main`. A change that has to
  be held back from one of them still needs its own gate, as the per-chart
  flag in [MOC-issues #831][831] does.
- That includes `compliant-dev-infra` for as long as it stays on `oac-apps`.
  Until it moves, a merge to `main` reaches a compliant hub without a
  per-hub approval, and the first difficulty in the Context section still
  applies to it. The other two layers from [MOC-issues #803][803], CI that
  renders with that hub's values and admission policy on the cluster, are
  what stand in front of it in the meantime.

### Work this implies

- Every template under `applicationsets/templates/` takes the configuration
  repository as a second source when the hub has one, and uses the pinned
  release for the chart source.
- The git generators read cluster directories and the `compliance.yaml` and
  `signing.yaml` markers. At `e5e39de` there are 10 of them in 6 templates:
  `hosted-clusters`, `hosted-cluster-compliance`, `hub-components-compliance`,
  `compliance-clusters`, `compliance-gpu-clusters` and `signing-clusters`.
  They need the configuration repository URL and `configVersion` in the
  generator, not only in the chart source.
- `cluster-apps` renders the hub's drop-in chart for a hub with a config
    repository, reads it at `configVersion` and passes the three values
    down. Hub PRs that change the pin or drop-ins must pass the
    render-and-validate check.
- `scripts/check_hub_policy_compliance.py` finds compliant hubs through
  `hosted-clusters/<hub>/compliance.yaml` in `oac-apps`. Once those
  directories move, it needs the hub repository as well, and so does the
  rendered-chart check proposed in [MOC-issues #903][903].
- The `pure-cosi` overlay would reference its base across repositories with
  its own ref. Converting `pure-cosi` to a chart would avoid a second place
  where the version is written.
- `scripts/check-values-files.sh` compares values files to `charts/`, and the
  ApplicationSet unit tests use real hub names. Those checks need both
  repositories or need to move.
- Tags can be moved. A compliant hub should pin a protected tag or a commit
  SHA.
- Private hub repositories need a repository credential in each hub's Argo
  CD, created before bootstrap and rotated.
- New hub repositories and their review rules are added in `moc-github`.

### Tested on a local cluster

The counts, the per-hub render table and the example diffs were re-run from
fresh clones with Helm 3.18.5 on 2026-12-07 and reproduce. The
`configVersion` changes to the example diffs were made after that. The three
diffs were re-applied to `41f44da` and rendered with Helm 3.18.5 on
2026-12-15: a hub that sets nothing renders the same as before the change,
and a hub that sets the values gets the two sources and the pinned
generator revision. The count and render tables were not re-run.

On 2026-12-14 the pin was exercised on a kind cluster with upstream Argo CD
v3.5.12 (the 3.5 line, to match OpenShift GitOps 1.22 on the hubs), an
in-cluster git server and an invented hub. This was not an MOC cluster and
not OpenShift GitOps.

- `ignoreMissingValueFiles` works with a `$config` ref, and the YAML anchor
  survives manifest parsing.
- A release bump rolls through all four levels.
- A commit SHA works as a git generator `revision`, including through the
  matrix generators that read the compliance marker. A tag works the same
  way.
- With `configVersion` set, a new cluster directory, a removed compliance
  marker and a changed values file on the hub repository's `main` did not
  deploy. Moving `configVersion` deployed all three.
- Reverting the pin commits restored the earlier release, values, cluster
  list and compliance Applications.
- A drop-in rendered by Helm-mode `cluster-apps` followed both pins. The two
  pins were moved in one commit for that test, not each on its own.

One result needs care. When the pin move removed the compliance marker, the
compliance Applications took about 10 minutes to go. On kind those
Applications never sync, because there is no OLM, so this says nothing about
how the prune behaves on a real hub.

### Not yet tested

The items below need an MOC cluster and have not been done.

- The ApplicationSets driven by ACM placements. kind has no ACM, so they
  were rendered but never generated Applications.
- Pruning synced Applications when a pin move removes them.
- `cluster-apps` switching a running hub from directory mode to Helm mode
    without pruning the existing child Applications, and both children
    reconciling after a pin bump.
- Argo CD reading a private hub repository as a `$config` ref source.
- Whether the Applications in the Context table are in error on
  `bu-ist-demo-infra` today.
- Moving a running hub from `oac-apps` to a hub repository.

### Settled in review

- Hub repositories are named `hub-config-<name>`.
- The release pin covers the `applicationsets` templates as well as the
  charts. A pin on the charts alone would let a template change reach a
  compliant hub without that hub's review, and a release of the repository
  pins both in any case.
- Existing hubs stay on `oac-apps` and new hubs start with a hub
  repository. `configRepoURL` defaults to empty so that a hub which sets
  nothing is unaffected.

### Deferred, not decided here

Approving this ADR does not decide the following. They are expected to be
settled during implementation ([MOC-issues #804][804]) unless an item says
otherwise.

1. Who promotes a release to a compliant hub, how often, and who is the
   compliance reviewer? The discussion in [#803][803] suggests roughly monthly
   promotion and a reviewer from IS&T or InfoSec, possibly with an automated
   first pass. Review agreed that both should be groups and not one person.
   Who is in those groups, and how membership is granted, is not the team's
   decision alone and probably needs its own policy write-up.
2. Do all compliant hubs share one release tag to start with, or does each
   move on its own? The pin allows either. One view from review is that a
   compliant hub simply starts at whatever release is current when it is
   created.
3. Should the default component list use per-hub values or cluster metadata
    to address the component-list problem in Context? For example,
    "compliant" could be cluster metadata of the same kind as "GPU cluster".
    This is separate from how the existing drop-ins use the pin.
4. Do hubs that share an environment (for example development, staging and
   production for MOC 1.5) each get a repository, or share one with a
   directory per hub?
5. Are hub repositories private ([ops-docs PR #49][ops49]), and which
   credential does Argo CD use to read them?
6. `compliant-dev-infra` stays on `oac-apps` at `main` for now (see the
   Decision). When does it move to a hub repository, and what is the trigger:
   the compliance work landing, the first hub repository having been proven
   on another hub, or something else? The same question applies to
   `se-prod-hub`. Until a compliant hub moves, a merge to `main` still
   reaches it.
7. Should each hub repository record the `oac-infra` commit the hub was built
   or last updated from?

## See also

- [MOC-issues #801][801]: Define interaction between our clusters and the
  charts in `oac-apps`
- [MOC-issues #802][802]: How we will handle interaction between clusters and
  `oac-apps`
- [MOC-issues #803][803]: How do we ensure non-compliant changes don't sneak
  into compliant clusters?
- [MOC-issues #804][804]: Implement desired changes to oac-apps and possible
  new cluster repositories
- [MOC-issues #790][790]: Identify hardware for building MOC 1.5 dev,
  staging and production clusters
- [MOC-issues #831][831]: Remove patch-operator: move its Patches to ACM
  ConfigurationPolicies
- [MOC-issues #903][903]: image, registry and privileged-pod checks on
  rendered charts (the CI layer of [#803][803])
- [Multi-hub values layering design][multihub] in `oac-apps`
- [ops-docs PR #49][ops49]: Split platform configuration into public and
  private repositories
- [ops-docs PR #59][ops59]: GitOps Reconciliation and Change Control
- [ADR PRs policy](../../policies/2026-10-22-adr-prs/)

[790]: https://github.com/CCI-MOC/MOC-issues/issues/790
[801]: https://github.com/CCI-MOC/MOC-issues/issues/801
[802]: https://github.com/CCI-MOC/MOC-issues/issues/802
[803]: https://github.com/CCI-MOC/MOC-issues/issues/803
[804]: https://github.com/CCI-MOC/MOC-issues/issues/804
[831]: https://github.com/CCI-MOC/MOC-issues/issues/831
[903]: https://github.com/CCI-MOC/MOC-issues/issues/903
[multihub]: https://github.com/CCI-MOC/oac-apps/blob/d51317683a6b262c7d1470a113710ef134750cbf/docs/superpowers/specs/2026-08-26-multi-hub-values-layering-design.md
[ops49]: https://github.com/CCI-MOC/ops-docs/pull/49
[ops59]: https://github.com/CCI-MOC/ops-docs/pull/59
[moc-github]: https://github.com/CCI-MOC/moc-github
