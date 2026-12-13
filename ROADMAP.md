# Roadmap

**Incident lab · 16 cases.** Open the lab from the troubleshooting lesson. Choose a case, investigate in the simulated terminal, explain your diagnosis, apply a correction and check recovery. Use `help` for the available queries or Tab to complete a command.

The [investigation flow](docs/adr/ADR-011-guided-incidents.md) and [isolated terminal sessions](docs/adr/ADR-012-terminal-sessions.md) support the full [case catalog](docs/IMPLEMENTATION_PLAN.md#catálogo-de-incidentes). The next review will examine whether learners can distinguish similar symptoms.

## Personalized learning

[ADR-023](docs/adr/ADR-023-personalized-learning.md) starts with a mistake notebook, a daily plan that fits the learner’s available time and optional study history for AI tutoring. The knowledge map and surprise incidents are available in Review. Review also includes study streaks, weekly and monthly comparisons, and readiness by certification domain. More practical labs are needed for full coverage of CKA, CKAD and CKS.

## Progress by phase

| Phase | Available today | Remaining work |
|---|---|---|
| 1 · Foundation | Docker, CI, automated tests, manifest checks, versioned course content, licenses and SEO metadata | Confirm the external link preview and extend source and maturity notes by lesson |
| 2 · Simulations | Shared clock, interactive node failure with rewind, [six disruption scenarios](docs/disruptions.md), [request tracing](docs/packet-path.md) and [seven interactive YAML exercises](docs/adr/ADR-025-deployment-yaml.md) | Explore multi-resource scenarios |
| 3 · Troubleshooting | Guided lesson, 16 incident cases, contextual completion and scoped RBAC exercise | Learner validation and wider command coverage |
| 4 · Autoscaling | Step-by-step scaling lesson | Interactive HPA charts and controls, VPA, Cluster Autoscaler, Karpenter and KEDA with RabbitMQ |
| 5 · Learning | CKA, CKAD and CKS guides, lesson and module questions, spaced review, KCNA and KCSA practice exams, [adaptive review](docs/adaptive-review.md), optional AI prompts, local history and progress transfer | Learning paths, exam-specific review filters, favourites and glossary |
| 6 · Consolidation | On-demand lesson language, static lesson pages and initial Lighthouse reports | Accessibility audit, local font, follow-up performance measurements and accurate sitemap dates |

The [Burmese language proposal](docs/adr/ADR-010-burmese-locale.md) is tracked separately. The [changelog](CHANGELOG.md) records product changes.
