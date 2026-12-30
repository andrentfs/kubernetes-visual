# Roadmap

**Incident lab · 16 cases.** Open the lab from the troubleshooting lesson. Choose a case, investigate in the simulated terminal, explain your diagnosis, apply a correction and check recovery. Use `help` for the available queries or Tab to complete a command.

The [investigation flow](docs/adr/ADR-011-guided-incidents.md) and [isolated terminal sessions](docs/adr/ADR-012-terminal-sessions.md) support the full [case catalog](docs/IMPLEMENTATION_PLAN.md#catálogo-de-incidentes). The next review will examine whether learners can distinguish similar symptoms.

## Integrated missions

Open **Practice → Integrated missions · Checkout**. Six independent scenarios progress from two checkout outages to DNS, NetworkPolicy, scaling and persistent storage. Inspect the terminal output, record a hypothesis and repair the service. A successful HTTP request is only one of the checks. In the scaling scenario the first request already succeeds. The [mission report](docs/adr/ADR-043-practical-lab.md#missões-integradas-de-checkout) scores the diagnosis separately. Missions stay outside the timed exam pool.

## Terminal practice

Open **JSONPath in practice** in module 03 to build queries piece by piece, with a task in most steps and a final challenge that saves the answer to a file. For jq, see the [Portuguese walkthrough](docs/guides/jq-jsonpath.md).

[ADR-039](docs/adr/ADR-039-advanced-terminal.md) includes local virtual files, basic Bash pipelines, directories, file copies, output and error redirection and paging. The pilot includes contextual completion, editable Deployment diagrams and recovery checks using saved output. Open `k edit deploy/api` in Scaling step 1 or Pods step 7 to change replicas and image. Use `vim api.yaml` to edit a saved copy. Try `help pods` for a guided exercise or compare a saved manifest with the current scene using `k get deploy api -o yaml | diff -u api.yaml -` after saving `api.yaml` in a compatible step.

## SRE shifts

Open **Practice → SRE terminal shift** to investigate two alerts in a shared simulated cluster. The [11 incident types](docs/adr/ADR-054-incidentes-plantao.md) form 121 ordered pairs. The second incident starts when you verify the first recovery. Use the optional ten-minute target, inspect both HTTP probes and replay the same pair of faults from the report. The [shift panel](docs/adr/ADR-049-observabilidade-plantao.md) shows the HTTP path and tracks changes separately for each alert. Use the [interactive post-mortem](docs/adr/ADR-051-post-mortem-plantao.md) to review the initial impact and choose a preventive action for each incident. The [local shift history](docs/adr/ADR-052-historico-plantao.md) compares completed attempts and recommends practice based on recurring diagnostic errors. Choose [Adaptive training](docs/adr/ADR-053-treino-adaptativo.md) to select the next pair from local results, or use Start shift for a random draw. See the [terminal shift rules](docs/adr/ADR-043-practical-lab.md#plantão-sre-no-terminal).

The [SRE operations panel](docs/adr/ADR-055-central-operacoes-sre.md) links terminal actions to HTTP observations. Select a node to inspect the path, then use the event slider to compare readings. Enable investigation mode before starting a shift to work without guided hints.

Use the [guided review](docs/adr/ADR-056-revisao-guiada.md) in the report to compare a reading with the previous event or the start of its alert. After reviewing or skipping an alert, open **Show one possible approach** to see a reference strategy.

Choose [Dynamic shift](docs/adr/ADR-057-plantao-dinamico.md) to handle rising memory demand and intermittent connectivity. Advance twice per alert to verify the outcome. Reading and typing do not advance the simulation.

Open [Capacity and HPA in the terminal](docs/adr/ADR-058-capacidade-hpa.md) from Practice to tune checkout resources on a single node. Predict the peak replica count, inspect scheduling events and verify that two replicas remain ready after demand drops. The [peak comparison](docs/adr/ADR-059-comparacao-pico.md) shows what changed during the peak and lets you test alternative requests on a fresh copy of the standard scenario.

Open [HPA stabilization](docs/adr/ADR-060-estabilizacao-hpa.md) in the capacity report to advance the simulated clock by 15 or 60 seconds and compare the current recommendation with the highest recommendation in the five-minute window.

Use [HPA scaling speed](docs/adr/ADR-061-velocidade-hpa.md) in the same report to vary the number of Pods added or removed per minute. Compare a drop at 75 seconds with one at 240 seconds to see how recent additions affect a reversal.

In [Advanced policies](docs/adr/ADR-062-selecao-politicas-hpa.md), combine Pods and Percent in each direction. Compare Max and Min during a reduction or disable one direction and inspect the generated YAML.

Set the scale-down window to 300 seconds in [HPA scaling speed](docs/adr/ADR-063-hpa-integrado.md). Use **Next change** to compare the instantaneous recommendation, the stabilized recommendation and the applied replica count.

Choose [Diagnose HPA incidents](docs/adr/ADR-064-diagnostico-hpa.md) from the capacity exercise. Inspect checkout in the shop namespace, submit a hypothesis and repair each of three alerts while preserving the HPA target and replica limits.

Review [hypothesis timing](docs/adr/ADR-065-contexto-hipotese-hpa.md) in the HPA incident summary. Submitting a hypothesis keeps your terminal open. Check recovery separately and compare the timing of each response with its accuracy.

Open [Compare incident readings](docs/adr/ADR-066-evidencias-hipotese-hpa.md) in the round summary to review replica counts, CPU utilization and resource requests at the time of your first hypothesis.

Try [adaptive HPA practice](docs/adr/ADR-067-reforco-adaptativo-hpa.md) after missing the same diagnosis twice in five standard rounds, with at least one miss in the last two. The follow-up summary explains the selection. Browser storage is optional.

### HPA practice with varied profiles

The optional [variable round](docs/adr/ADR-068-perfis-hpa.md) varies peak demand, replica ceilings and node memory. A future learner study could check whether participants inspect cluster conditions before applying a familiar fix.

After recovery, try the optional [replica prediction](docs/adr/ADR-069-previsao-replicas-hpa.md). Compare the number needed before applying the ceiling with the ready Pods and CPU utilization in a fresh simulation.

After checking your replica prediction, estimate the [minimum CPU request](docs/adr/ADR-070-request-minimo-hpa.md) for the same peak. Compare the replicas needed at that request and 1 mCPU below it, even when both CPU readings round to 60%.

Open **Compare peak reservations** in the variable round summary to [compare two plans](docs/adr/ADR-071-reservas-pico-hpa.md). Keeping 500 mCPU per Pod reduces the memory reservation in profile A and increases it in B and C.

In the same comparison, [raise the memory request](docs/adr/ADR-072-memoria-agendamento-hpa.md) to 1536 MiB per Pod. Compare desired and ready replicas across the three profiles, then switch back to 256 MiB.

On a plan with Pending Pods, open [How much fits per Pod?](docs/adr/ADR-073-memoria-por-pod.md) to see how existing reservations affect scheduling and why an extra 1 MiB per Pod matters.

Open [What if node-1 were larger?](docs/adr/ADR-074-memoria-adicional-no.md) to compare the minimum increase in allocatable memory for one more Pod and for all Pending Pods.

Open [What if the extra memory were on node-2?](docs/adr/ADR-075-fragmentacao-memoria.md) to see how many Pods fit on each worker and how much memory remains after scheduling.

### Autoscaling pilot

Open **07. Extras → Autoscaling Playground → SRE on call** for the simulated checkout incident. Acknowledge the alert, update the team, verify checkout and review the shift report. [ADR-033](docs/adr/ADR-033-sre-shifts.md) tracks seven environments in the random draw and five opt-in previews, together covering all six scenario groups. Select **New shift** to draw a different environment or **Retry environment** to practice the same one. The first pair uses similar checkout alerts to teach when scaling out helps and when it adds pressure to a database. Additional scenarios cover a memory leak, a misrouted Service and a combined CPU and database incident. Five opt-in previews cover zone loss, time-limited spending exceptions, a combined zone and database failure, memory-constrained scheduling and a delayed alert with nine reproducible variants. They stay outside the random draw pending learner feedback.

## Learning paths and glossary

Open the course sidebar for seven paths with recommended prerequisites, goals and completion counts. Choose a lesson to see links to adjacent lessons in that path below the bookmarks. The selected path lasts until reload. Completed lessons still count across paths.

The glossary includes 183 terms in Portuguese and English. Search by term or definition in the sidebar glossary, or type a term in the header search. Each entry links to a lesson and official documentation. Scaling entries also link to the playground.

## Personalized learning

[Spaced review](docs/adr/ADR-008-retrieval-and-spaced-review.md) now filters due questions by KCNA and KCSA. The sidebar counts all pending questions.

[ADR-023](docs/adr/ADR-023-personalized-learning.md) starts with a mistake notebook, a daily plan that fits the learner’s available time and optional study history for AI tutoring. The knowledge map and surprise incidents are available in Review. Review also includes study streaks, weekly and monthly comparisons, and readiness by certification domain. [ADR-043](docs/adr/ADR-043-practical-lab.md) adds hands-on tasks and timed practice exams for CKA, CKAD and CKS. [ADR-044](docs/adr/ADR-044-node-side-of-the-lab.md) brings them to 57 tasks, with etcd, kubeadm, control plane manifests, Helm and Kustomize. The lab now has 64 tasks. Practice writing a custom resource from a CRD, configuring an HTTPRoute, interpreting a Falco alert and acting on an image scan report. The [simulation limits](docs/lab-references.md#exercícios-com-extensões-e-relatórios) describe which inputs are supplied as files.

## Progress by phase

| Phase | Available today | Remaining work |
|---|---|---|
| 1 · Foundation | Docker, CI, automated tests, manifest checks, versioned course content, licenses and SEO metadata | Confirm the external link preview and extend source and maturity notes by lesson |
| 2 · Simulations | Shared clock, interactive node failure with rewind, [six disruption scenarios](docs/disruptions.md), [request tracing](docs/packet-path.md) and [seven interactive YAML exercises](docs/adr/ADR-025-deployment-yaml.md) | Validate the six checkout missions with learners |
| 3 · Troubleshooting | Guided lesson, 16 incident cases, contextual completion and scoped RBAC exercise | Learner validation and wider command coverage |
| 4 · Autoscaling | Scaling lesson and [interactive HPA, VPA, node provisioning and RabbitMQ exercises](docs/adr/ADR-026-autoscaling.md) | Validate the scenarios with learners |
| 5 · Learning | CKA, CKAD and CKS guides, lesson and module questions, spaced review, KCNA and KCSA practice exams, [adaptive review](docs/adaptive-review.md), optional AI prompts, local history, progress transfer, bookmarks, KCNA/KCSA review filters, learning paths and glossary | Expand practical labs for CKA, CKAD and CKS |
| 6 · Consolidation | On-demand lesson language, local font, static lesson pages, sitemap without placeholder dates and initial Lighthouse reports | Accessibility audit and follow-up performance measurements |

The [Burmese language proposal](docs/adr/ADR-010-burmese-locale.md) has a public review preview (`/review-my/`) for the interface and introductory lesson pending language review. The [changelog](CHANGELOG.md) records product changes.
