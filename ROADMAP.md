# Roadmap

**Incident lab · 16 cases.** Open the lab from the troubleshooting lesson. Choose a case, investigate in the simulated terminal, explain your diagnosis, apply a correction and check recovery. Use `help` for the available queries or Tab to complete a command.

The [investigation flow](docs/adr/ADR-011-guided-incidents.md) and [isolated terminal sessions](docs/adr/ADR-012-terminal-sessions.md) support the full [case catalog](docs/IMPLEMENTATION_PLAN.md#catálogo-de-incidentes). The next review will examine whether learners can distinguish similar symptoms.

## Terminal practice

[ADR-039](docs/adr/ADR-039-advanced-terminal.md) includes local virtual files, basic Bash pipelines, directories, file copies, output and error redirection and paging. Local changes add contextual completion, editable Deployment diagrams and recovery checks using saved output.

## SRE shifts · first pilot

Open **07. Extras → Autoscaling Playground → SRE on call** for the simulated checkout incident. Acknowledge the alert, update the team, verify checkout and review the shift report. [ADR-033](docs/adr/ADR-033-sre-shifts.md) tracks seven playable environments across four of six planned scenario groups. Select **New shift** to draw a different environment or **Retry environment** to practice the same one. The first pair uses similar checkout alerts to teach when scaling out helps and when it adds pressure to a database. Additional scenarios cover a memory leak, a misrouted Service and a combined CPU and database incident. Five opt-in previews cover zone loss, time-limited spending exceptions, a combined zone and database failure memory-constrained scheduling and a delayed alert with nine reproducible variants. They stay outside the random draw pending learner feedback.

## Personalized learning

[Spaced review](docs/adr/ADR-008-retrieval-and-spaced-review.md) now filters due questions by KCNA and KCSA. The sidebar counts all pending questions.

[ADR-023](docs/adr/ADR-023-personalized-learning.md) starts with a mistake notebook, a daily plan that fits the learner’s available time and optional study history for AI tutoring. The knowledge map and surprise incidents are available in Review. Review also includes study streaks, weekly and monthly comparisons, and readiness by certification domain. More practical labs are needed for full coverage of CKA, CKAD and CKS.

## Progress by phase

| Phase | Available today | Remaining work |
|---|---|---|
| 1 · Foundation | Docker, CI, automated tests, manifest checks, versioned course content, licenses and SEO metadata | Confirm the external link preview and extend source and maturity notes by lesson |
| 2 · Simulations | Shared clock, interactive node failure with rewind, [six disruption scenarios](docs/disruptions.md), [request tracing](docs/packet-path.md) and [seven interactive YAML exercises](docs/adr/ADR-025-deployment-yaml.md) | Explore multi-resource scenarios |
| 3 · Troubleshooting | Guided lesson, 16 incident cases, contextual completion and scoped RBAC exercise | Learner validation and wider command coverage |
| 4 · Autoscaling | Scaling lesson and [interactive HPA, VPA, node provisioning and RabbitMQ exercises](docs/adr/ADR-026-autoscaling.md) | Validate the scenarios with learners |
| 5 · Learning | CKA, CKAD and CKS guides, lesson and module questions, spaced review, KCNA and KCSA practice exams, [adaptive review](docs/adaptive-review.md), optional AI prompts, local history and progress transfer | Learning paths, exam-specific review filters, favourites and glossary |
| 6 · Consolidation | On-demand lesson language, local font, static lesson pages, sitemap without placeholder dates and initial Lighthouse reports | Accessibility audit and follow-up performance measurements |

The [Burmese language proposal](docs/adr/ADR-010-burmese-locale.md) is tracked separately. The [changelog](CHANGELOG.md) records product changes.
