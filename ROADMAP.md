# Roadmap

**Incident lab · 16 cases.** Open the lab from the troubleshooting lesson. Choose a case, investigate in the simulated terminal, explain your diagnosis, apply a correction and check recovery. Use `help` for the available queries or Tab to complete a command.

The [investigation flow](docs/adr/ADR-011-guided-incidents.md) and [isolated terminal sessions](docs/adr/ADR-012-terminal-sessions.md) support the full [case catalog](docs/IMPLEMENTATION_PLAN.md#catálogo-de-incidentes). The next review will examine whether learners can distinguish similar symptoms.

## Terminal practice

Open **JSONPath in practice** in module 03 to build queries piece by piece, with a task in most steps and a final challenge that saves the answer to a file. For jq, see the [Portuguese walkthrough](docs/guides/jq-jsonpath.md).

[ADR-039](docs/adr/ADR-039-advanced-terminal.md) includes local virtual files, basic Bash pipelines, directories, file copies, output and error redirection and paging. The pilot includes contextual completion, editable Deployment diagrams and recovery checks using saved output. Open `k edit deploy/api` in Scaling step 1 or Pods step 7 to change replicas and image. Use `vim api.yaml` to edit a saved copy. Try `help pods` for a guided exercise or compare a saved manifest with the current scene using `k get deploy api -o yaml | diff -u api.yaml -` after saving `api.yaml` in a compatible step.

## SRE shifts · first pilot

Open **07. Extras → Autoscaling Playground → SRE on call** for the simulated checkout incident. Acknowledge the alert, update the team, verify checkout and review the shift report. [ADR-033](docs/adr/ADR-033-sre-shifts.md) tracks seven environments in the random draw and five opt-in previews, together covering all six scenario groups. Select **New shift** to draw a different environment or **Retry environment** to practice the same one. The first pair uses similar checkout alerts to teach when scaling out helps and when it adds pressure to a database. Additional scenarios cover a memory leak, a misrouted Service and a combined CPU and database incident. Five opt-in previews cover zone loss, time-limited spending exceptions, a combined zone and database failure, memory-constrained scheduling and a delayed alert with nine reproducible variants. They stay outside the random draw pending learner feedback.

## Learning paths and glossary

Open the course sidebar for seven paths with recommended prerequisites, goals and completion counts. Choose a lesson to see links to adjacent lessons in that path below the bookmarks. The selected path lasts until reload. Completed lessons still count across paths.

The glossary includes 183 terms in Portuguese and English. Search by term or definition in the sidebar glossary, or type a term in the header search. Each entry links to a lesson and official documentation. Scaling entries also link to the playground.

## Personalized learning

[Spaced review](docs/adr/ADR-008-retrieval-and-spaced-review.md) now filters due questions by KCNA and KCSA. The sidebar counts all pending questions.

[ADR-023](docs/adr/ADR-023-personalized-learning.md) starts with a mistake notebook, a daily plan that fits the learner’s available time and optional study history for AI tutoring. The knowledge map and surprise incidents are available in Review. Review also includes study streaks, weekly and monthly comparisons, and readiness by certification domain. [ADR-043](docs/adr/ADR-043-practical-lab.md) adds hands-on tasks and timed practice exams for CKA, CKAD and CKS. [ADR-044](docs/adr/ADR-044-node-side-of-the-lab.md) brings them to 57 tasks, with etcd, kubeadm, control plane manifests, Helm and Kustomize. CRDs, Gateway API, Falco and image scanning are not simulated yet.

## Progress by phase

| Phase | Available today | Remaining work |
|---|---|---|
| 1 · Foundation | Docker, CI, automated tests, manifest checks, versioned course content, licenses and SEO metadata | Confirm the external link preview and extend source and maturity notes by lesson |
| 2 · Simulations | Shared clock, interactive node failure with rewind, [six disruption scenarios](docs/disruptions.md), [request tracing](docs/packet-path.md) and [seven interactive YAML exercises](docs/adr/ADR-025-deployment-yaml.md) | Explore multi-resource scenarios |
| 3 · Troubleshooting | Guided lesson, 16 incident cases, contextual completion and scoped RBAC exercise | Learner validation and wider command coverage |
| 4 · Autoscaling | Scaling lesson and [interactive HPA, VPA, node provisioning and RabbitMQ exercises](docs/adr/ADR-026-autoscaling.md) | Validate the scenarios with learners |
| 5 · Learning | CKA, CKAD and CKS guides, lesson and module questions, spaced review, KCNA and KCSA practice exams, [adaptive review](docs/adaptive-review.md), optional AI prompts, local history, progress transfer, bookmarks, KCNA/KCSA review filters, learning paths and glossary | Expand practical labs for CKA, CKAD and CKS |
| 6 · Consolidation | On-demand lesson language, local font, static lesson pages, sitemap without placeholder dates and initial Lighthouse reports | Accessibility audit and follow-up performance measurements |

The [Burmese language proposal](docs/adr/ADR-010-burmese-locale.md) has a public review preview (`/review-my/`) for the interface and introductory lesson pending language review. The [changelog](CHANGELOG.md) records product changes.
