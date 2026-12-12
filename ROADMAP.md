# Roadmap

**Proposed next milestone · Diagnose and verify a Service outage.** The troubleshooting lesson already walks through 11 steps with a simulated terminal. The next step is to let learners investigate an incident on their own, apply a fix and verify recovery.

## Proposed sequence

1. **Make the terminal reliable for this exercise.** Fix namespace lookup, label filtering and a simulated request that succeeds even when the Service has no ready targets. Isolate each attempt from the lesson. See [ADR-012](docs/adr/ADR-012-terminal-sessions.md).
2. **Demonstrate one complete exercise.** Start with a failed request. Let the learner compare the Service selector with pod labels, make a change and retry the request. See [ADR-011](docs/adr/ADR-011-guided-incidents.md).
3. **Test the same symptom with a different cause.** In the second case the selector matches, but readiness checks fail. The first fix must leave this case unresolved. Review both cases before expanding to the [proposed set of 16](docs/IMPLEMENTATION_PLAN.md#catálogo-proposto), including these two.

Both ADRs are proposals. The [implementation plan in Portuguese](docs/IMPLEMENTATION_PLAN.md) tracks acceptance criteria and dependencies. Phase numbers refer to the original plan.

## Progress by phase

| Phase | Available today | Remaining work |
|---|---|---|
| 1 · Foundation | Docker, CI, automated tests, manifest checks, versioned course content, licenses and SEO metadata | Confirm the external link preview and extend source and maturity notes by lesson |
| 2 · Simulations | Shared clock and interactive node failure with rewind | Compare disruptions, trace individual packets and edit validated YAML alongside the diagram |
| 3 · Troubleshooting | Guided lesson and simulated diagnostic commands | Independent incident lab, then additional cases and permission-aware RBAC checks |
| 4 · Autoscaling | Step-by-step scaling lesson | Interactive HPA charts and controls, VPA, Cluster Autoscaler, Karpenter and KEDA with RabbitMQ |
| 5 · Learning | CKA, CKAD and CKS guides, lesson and module questions, spaced review, KCNA and KCSA practice exams | Learning paths, exam-specific review filters, progress transfer, history, favourites and glossary |
| 6 · Consolidation | On-demand lesson language, static lesson pages and initial Lighthouse reports | Accessibility audit, local font, follow-up performance measurements and accurate sitemap dates |

The [Burmese language proposal](docs/adr/ADR-010-burmese-locale.md) is tracked separately. The [changelog](CHANGELOG.md) records product changes.
