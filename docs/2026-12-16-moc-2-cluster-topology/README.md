---
title: MOC 2.0 cluster topology
---

> [!NOTE]
> This is a living document.
> The current state changes almost daily while feedback comes in.
> Each diagram carries the date it was created as its version, in the form
> `vYYYY.MM.DD`.

## Versions

- Current state: `v2026.12.16`, feedback still open.
- Planned state: `v2026.12.16`, coming.

## Current state

What runs today, by site and environment.
The revisions at the bottom of the diagram list what changed and why.

![Current cluster topology, v2026.12.16](current.svg)

Feedback from further colleagues is still open.
Corrections are welcome as a comment on the pull request or as an issue.

## Planned state

Coming.
Decisions that change the target state get their own ADR, linked from here.

![Planned cluster topology, v2026.12.16](planned.svg)

## How the diagrams are made

The `.d2` files are the source, the SVGs are rendered with
[D2](https://d2lang.com) and its TALA layout engine:

```sh
d2 --layout=tala current.d2 current.svg
d2 --layout=tala planned.d2 planned.svg
```

`current.d2` is generated from a cluster inventory that is checked against the
clusters with read-only `oc` queries.
A hand edit to it is overwritten with the next update, so please send
corrections as feedback instead.

## See also

- [MOC 2.0 glossary](../2026-12-04-moc-2-glossary/)
