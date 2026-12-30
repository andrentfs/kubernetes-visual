# Changelog

All notable changes to this project. Format based on [Keep a Changelog](https://keepachangelog.com/); dates are in UTC-3.

## [Unreleased]

### Practical lab
- Compare memory headroom on two nodes and see why a Pod can stay Pending even when the combined free memory matches its request.
- Simulate a larger node-1 while keeping Pod requests fixed. Compare the memory needed for the next Pending Pod with the amount needed for all replicas.
- Open **How much fits per Pod?** on a plan with Pending Pods to compare the largest memory request that fits with a request just 1 MiB higher.
- Switch between 256 and 1536 MiB per Pod in the HPA comparison. See which Pods stay Pending and compare the resources requested by all desired replicas with the reservations of ready Pods.
- Compare total CPU and memory requests across two scaling plans for each profile in the variable HPA round summary.
- Predict the smallest CPU request that meets the simulated HPA target at the replica ceiling. Compare it with a request just 1 mCPU lower to see what a rounded CPU reading can hide.
- After recovering a variable HPA incident, predict how many replicas a 500 mCPU request would require at the 60% target. Compare your estimate with a separate simulation under the profile’s replica ceiling.
- Practice HPA diagnosis with three shuffled load profiles. Restarting keeps the same conditions, and these rounds stay out of adaptive history.
- Repeated HPA diagnosis mistakes now unlock a two-incident follow-up. Standard rounds drive recommendations. History stays in memory unless you choose to save it in your browser.
- HPA incident reports now compare the initial alert, the first hypothesis and recovery. Reopen each comparison in the round summary and see when a restart separated the attempts.
- HPA incident reviews now show whether the first hypothesis preceded an observed change, followed an intervention or came after recovery. The round summary separates timing from accuracy.
- Diagnose three shuffled HPA incidents in the terminal. Compare the original symptoms with the repaired checkout and review your first diagnosis separately from recovery.
- The HPA scaling speed panel now offers a 300-second scale-down stabilization window. Jump to the next change and see whether stabilization, a rate limit or a disabled direction is holding the replica count.
- Advanced HPA policies let learners compare Pods and Percent limits, choose Max, Min or Disabled separately for each direction, and inspect the selected change and matching YAML.
- In the capacity report, choose separate HPA scale-up and scale-down limits, try an early traffic drop and inspect the matching behavior YAML. The demo disables stabilization to isolate scaling speed.
- The capacity report now includes an optional HPA stabilization demo. Step through two traffic peaks and see why a smaller peak keeps three replicas after the recommendation for four expires.
- The capacity report compares peak entry with the resolved peak. Try different CPU and memory requests under the same limits in a fresh simulation without changing the completed attempt.
- Capacity and HPA in the terminal lets learners diagnose missing CPU requests, resolve Pending Pods during a traffic peak and verify scale-down. The report compares an optional prediction with the observed replica count.
- Dynamic shift adds a separate two-stage drill. Advance traffic and memory demand manually, then keep access working after a temporary network exception expires. The report records load by round without changing local training history.
- The SRE shift report now lets you jump between milestones, compare readings within each alert and optionally explore a repair strategy after reviewing or skipping that alert’s post-mortem.
- In SRE terminal shifts, select a node to inspect the HTTP path and scrub through the last 80 recorded events. Optional investigation mode hides guided hints while keeping raw measurements available.
- SRE terminal shifts now cover 121 ordered pairs across 11 incident types. New cases include image pulls, crash loops, memory limits, readiness probes, ingress policies, storage claims, CoreDNS and a Service with two faults. Existing scenario IDs stay valid.
- Optional adaptive training in SRE terminal shifts prioritizes recurring mistakes, revisits previously difficult topics and covers less practiced causes. The post-mortem explains each selection. All decisions run locally.
- SRE terminal shifts keep up to 20 completed results in this browser. Compare your last run of the same scenario and mode, review first diagnoses and see practice suggestions for recurring mistakes. You can clear this history independently.
- The SRE terminal shift report now offers an optional post-mortem for each incident. Review the technical cause, initial HTTP impact and a preventive action, or skip straight to the explanation. Your shift score stays the same.
- SRE shifts now explain why both HTTP probes can pass while an alert remains open. The report preserves the first partial check for each alert without changing the score.
- The SRE terminal shift now shows HTTP reachability, ready Pods, replicas and endpoints. Compare each alert with its latest reading and review up to 80 events in the shift report.
- Practice → SRE terminal shift includes the original nine incident pairs. Recover checkout and then payments in one cluster, review your first diagnosis and the effect of your changes, and retry the same scenario. The optional ten-minute target does not affect scoring.
- Practice → Integrated missions offers six checkout scenarios across three difficulty levels. Two outages share the same symptom. Four further missions cover CoreDNS, selective access with NetworkPolicy, HPA configuration and retrieving an order from the original volume. Record your diagnosis, repair the Deployment and Service in the terminal, then compare your prediction with the recovery report.
- Four new tasks cover HTTPRoute configuration, writing a custom resource from a CRD, responding to a Falco alert and selecting an image from a scan report. The alert and report are simulated inputs.
- CKA, CKAD and CKS practice exams now favor different skills and fewer repeat tasks. Each browser remembers the task IDs from the last completed exam for each certification. Progress backups exclude these IDs.
- In practice, the first failed check after a command and before solving the task counts as one mistake in study history. Checking again or starting over adds no further mistakes until you reopen the task. Solving it still records your result.

### Incident lab
- `kubectl top pods` and `kubectl top nodes` work in the incidents, with `--sort-by` and `-l`. Pods that are not running have no metrics, as in a cluster. In the Pending case, compare usage with requests: the nodes are almost idle and the pod still doesn't fit.

### Sharing
- Share the step you are on with the new button next to the diagram controls. The link opens the lesson at that step, and WhatsApp and LinkedIn can show the lesson title and its diagram instead of the generic image.

### Corrections
- NetworkPolicy, step 7: two separate items in `from` allow any pod in `loja`, or `app=web` pods in the policy's own namespace. The lesson used to say a `podSelector` alone reached every namespace. The diagram, the terminal and the question now match Kubernetes.
- Pods: the question about how long Kubernetes waits after a node stops responding now has the right answer, about 5 minutes.
- Practice tasks solved after a hint, or after reading the solution and starting over, now count as solved with help. They used to raise your retention and readiness. Earlier results stay as they were.

### Practice exams
- Take a 2-hour practice exam for CKA, CKAD or CKS in a terminal. Tasks are in English, weights follow the official curriculum and the report shows a score for each domain with links to the lessons.
- Practice any of the 64 tasks on its own, with a hint, a solution, instant grading and a Portuguese translation. Grading looks at the cluster, so any correct path counts.
- Three new CKA tasks: fix CoreDNS after a bad edit, create a volume that waits for its Pod and keep its data, and split what is left on a node among replicas.
- CoreDNS now reads its Corefile from the ConfigMap. A mistake stops name resolution in the cluster, and `kubectl logs` shows the CoreDNS message with the file and line.
- A container that recovers keeps its restart count.
- The simulated cluster changes with each command: `create`, `apply`, `edit`, `patch`, `set`, `scale`, `rollout`, `label`, `taint`, `drain`, `auth can-i`, `exec` and more. Output matches kubectl v1.37 in 330 recorded commands.
- Add `--help` to any command, or type `kubectl help`, to read the kubectl v1.37 help with its examples. Tab suggests the options of each command.
- `kubectl explain` shows the description, type and accepted values of each field.
- Back up and restore etcd, upgrade the cluster with `kubeadm`, and fix a control plane that doesn't start. Edit the files in `/etc/kubernetes/manifests`: a mistake takes the cluster down, and `crictl logs` shows why.
- Install, upgrade and roll back charts with `helm`, and build overlays with `kubectl kustomize` and `apply -k`.
- Harden the cluster in new CKS tasks: audit logs, encryption at rest, kubelet and API server settings, checksums, AppArmor, RuntimeClass and cloud metadata.
- Practice exam results now count toward certification readiness. The CKA, CKAD and CKS pages link each competency to its tasks and show your best score.
- The CKS page shows the passing score, 67%.
- `create secret tls`, `create secret docker-registry`, `create token`, `auth can-i --list`, `logs --all-containers`, `run --overrides`, `-f` in `get`, `describe`, `label` and `patch`, `sed -i`, `sha256sum`, `$(command)` and `mkdir -p` with several levels now work.
- `kubectl get endpoints`, `set subject` and headless Services work in practice exams. Pod addresses are always valid.
- Edit files with common vim keys, paste heredocs, use pipes with `grep`, `awk`, `cut` and `sed`, and connect to a node with `ssh`.
- A running exam continues after a reload. Lab progress is part of the backup, and older backups still work.

### JSONPath
- Learn JSONPath in its own lesson, **JSONPath in practice**, in module 03. Build each command piece by piece, see the output so far, then solve a task. The terminal checks your output, so any correct command counts.
- Query nodes, Services, RBAC, volumes, Secrets and more with `-o json`, `jsonpath`, `custom-columns` and `--sort-by` in every lesson. Results and error messages match kubectl.
- See one question about the topic in most lessons, with the command that answers it. RBAC asks who has `cluster-admin`; scheduling asks which nodes have taints.
- The jq and JSONPath course no longer appears in other lessons. Type `help jsonpath` for an example and a link.
- The rolling update lesson now shows one `api` Deployment with a ReplicaSet per version, as in a cluster. `kubectl rollout status`, `history` and `undo` use the real messages, including the progress deadline error.
- `kubectl top --sort-by` now puts the highest usage first, and taints, labels and cordons from the scheduling lesson appear in `kubectl get` and `describe`.

### Arrival and practice
- Open **Practice** in the top menu for the 16 incidents, SRE shifts, simulators and YAML exercises. Filter incidents by type and see which ones you solved. Search now finds labs by name, symptom or error text.
- Read the first lesson while the terminal and questions are still loading. In lab measurements the text appears in 0.4 s instead of 5.1 s on a desktop connection, and in 1.0 s instead of 7.3 s on a slow phone. The page no longer jumps.
- Choose how to start on your first visit: from scratch, for an exam or by solving incidents. Review explains how it works until you finish a lesson.
- Report a mistake from any step or incident. The link opens a GitHub issue with the location filled in.
- Find each incident on its own page, in Portuguese and English, with symptoms, commands and a collapsed answer.
- Follow traffic, pods and new nodes on the isometric diagram in the autoscaling playground.
- Read small labels more easily in both themes. The **Outside CKA, CKAD and CKS** tag is legible in the dark theme.

### Guided troubleshooting
- Select **Ask the coach** in incidents 01 and 02 to follow the evidence from Service targets to Pod labels, readiness and verification. **Get hint** gives a single hint. Dismiss the coach at any time without losing your draft. Suggested commands stay editable and run only on request.

### Shift review and localization
- Review evidence from the current shift timeline without adding course points. Identical alerts no longer trigger repeated live region updates.
- Publish a Burmese translation preview with English source text and shareable links for individual corrections. The course language selector still offers Portuguese and English.

### Lesson navigation
- The site always opens in the light theme. Use the theme button to switch to dark; your choice is kept on this browser.
- Choose from seven learning paths in the sidebar.
- Look up 183 terms in the glossary, covering every lesson, in Portuguese and English. Search by name, acronym or synonym. Each term opens the step that explains it and links to an official source, and the terms of the open lesson come first.
- Resume the last step on the home page, bookmark steps and restart lesson progress from Backup. Bookmarks and reading position stay on this browser.

### Spaced review
- Filter due questions by KCNA or KCSA. Shared questions count once and keep the same answer across filters.

### Simulated terminal
- Expand the lesson terminal to use the whole screen. Inspect fields with `kubectl explain`.
- Edit replicas and image together with `k edit deploy/api` in compatible Pods and Scaling steps. Preview changes and correct invalid fields before applying. Use `vim file.yaml` to edit a lesson file separately.
- Compare saved output with live queries using `diff -u`, sort numbers and count duplicates. Try `help pods` for editable examples. In lessons, Ctrl+R searches history and Escape restores the draft.
- Practice changing replicas and images in supported Pods and Scaling scenes. Restore the diagram without deleting saved files.
- Verify a fix from saved command output in incident labs. Only displayed lines from the current revision count.
- Save lesson snapshots in virtual files, filter them with pipes and page through results with `more`. Type `help` for examples.
- Practice in all 35 interactive lessons. Compare permissions across RBAC steps and explore simulated Helm releases, audit entries and runtime alerts.

### Autoscaling playground
- Choose guided steps, general clues or manual hints. Compare completed shifts and track incoming, completed and rejected purchases separately from connection retries.
- Try five optional shifts outside the original seven-case rotation. Recover a zone, negotiate a temporary budget increase, handle a zone outage alongside database contention schedule pods under memory pressure or respond to a delayed incident.
- Open the playground from Extras without affecting lesson progress. Draw a different checkout incident or replay one of seven environments. Investigate a memory leak, a mismatched Service port or two bottlenecks in the same shift. Update Product and Infrastructure together or individually. Review the shift with ChatGPT or Claude after confirmation. Free-text messages stay in the simulator.
- Practice an SRE shift with a fictional hourly budget, preview node costs, choose HPA or manual replica counts and release excess capacity after a traffic spike.
- Trace traffic, CPU, replicas and node capacity on a reversible timeline. Compare HPA and VPA, try fixed nodes, Cluster Autoscaler or Karpenter, and drain a RabbitMQ queue with KEDA. Import replica and routing settings from the YAML labs.

### Interactive YAML labs
- Edit one field at a time in seven exercises. Compare replica counts, image revisions, Service selectors, target ports, Ingress paths, readiness checks and CPU requests.
- Trace requests to individual pods, inspect simulated command output and copy the complete manifest for the selected resource.

### Adaptive review
- Track daily and weekly goals, streaks, measured activity time and a 365-day calendar. Compare completed weeks and months. Backup version 3 includes goals and activity and accepts versions 1 and 2.
- Inspect local evidence by certification domain. Readiness distinguishes missing practice opportunities from gaps in learner history.
- Explore lesson dependencies and recent practice in the knowledge map. Try a random lab incident with an optional 15 minute timer and review the investigation after verifying recovery.
- Build a 15, 30, 45 or 60 minute practice plan, resume unfinished blocks and keep private notes in the mistake notebook. Version 2 backups include the plan and notes. Version 1 imports remain supported.
- Choose automatic difficulty or a manual level. Preview optional tutor memory before including it in a prompt. Personal notes and feedback text stay out of generated summaries.
- The Review page recommends practice using local answers and incident outcomes. Students can inspect their recent progress by skill and revisit a lesson or case.
- Add optional ChatGPT and Claude prompts with editable previews, validated JSON feedback and a separate external history. Added local progress backup and restore with confirmation.

### Request tracing
- Added `#sim/packet` to the Service, networking, NetworkPolicy and Cilium lessons. Follow a request and reply through address translation, policy decisions, proxy routing and socket load balancing. Replay individual steps from the connection history.

### Disruption comparison
- Compare two of six disruptions on one timeline in `#sim/compare`. Track pod identity, advertised targets, serving replicas and time at reduced capacity. Each scenario has an independent PodDisruptionBudget setting.

### Incident lab
- 16 bilingual cases in the troubleshooting lesson with isolated terminal sessions, evidence linked to command output, optional hints and recovery checks.
- Added command completion for `kubectl` and `k` in the lab and lesson terminals. Lab help lists queries for the active case.
- Fixed Service namespace lookup, label selectors containing an equals sign and simulated requests to Services with no ready destinations.

### Added — KCNA and KCSA question banks (ADR-008, step 7)
- **200 questions per exam** (KCNA and KCSA), original, in PT and EN, distributed by the official domain weights (KCNA 88/56/32/24; KCSA 28/44/44/32/32/20). Written in six batches, each one tested.
- **Real exam format:** each attempt draws 60 questions by weight (largest remainder) in 90 minutes. Old 30-question attempts start over.
- **“Review: lesson, step X”** on every corrected question, leading back to the diagram that teaches it. A test checks that every question points to a step that exists.
- **Mock exams feed the Review:** wrong answers join the spaced-repetition queue with the lesson questions; the bank loads on demand when a due item needs it.
- **No giveaways:** a test keeps the right answer from standing out by length (≤ 25% of questions), and positions stay balanced.
- **New step in Storage, “Securing volumes”:** fsGroup, readOnly mounts, Secrets in tmpfs and no hostPath. The coverage map now has no gaps (KCNA 13/13, KCSA 42/42).

### Added — toward Kubestronaut: KCNA and KCSA content inside the course
- **New lesson in module 05: “The cloud native ecosystem and community”** (11 steps): what cloud native means (CNCF definition v1.1), immutable and declarative, the CNCF, Sandbox → Incubating → Graduated (and Archived), the landscape, open standards (OCI, CRI, CNI, CSI), SIGs, KEPs and the Steering Committee, ~3 releases a year with ~14 months of patches, and how to take part.
- **New lesson in module 06: “Threat model: 4Cs, boundaries and frameworks”** (14 steps): the 4Cs, trust boundaries and data flow, STRIDE, persistence, denial of service, attacker on the network, MITRE ATT&CK and the Kubernetes threat matrix, CIS, NSA/CISA and NIST SP 800-190, SLSA and provenance, and automating compliance.
- **Steps added to existing lessons**: logs, metrics and traces, Prometheus and OpenTelemetry (*Observability*); controller-manager, scheduler and kube-proxy hardening and kubeconfig protection (*Cluster security*); Pod Security enforce/audit/warn (*ConfigMaps, Secrets and SecurityContext*); admission webhooks and ValidatingAdmissionPolicy (*Supply chain*).
- 21 new questions with KCNA/KCSA seals. Coverage map (`docs/exam-coverage.md`): KCNA 13/13 covered, KCSA 41/42 (Storage still partial). Sources in `docs/kcna-kcsa-references.md`, checked 2026-12-04.
- Module 07 tag now reads “not on CKA, CKAD or CKS”, since GitOps, Istio and Cilium do count for KCNA/KCSA.

### Added — questions in every lesson and module review (ADR-008, phase 2)
- **All 27 lessons** now have questions: 60 “guess before you see”, 40 “point it out” and 150 “check what stuck” (5 per lesson), in PT and EN, each with its KCNA/KCSA seal.
- **Module review**: at the end of each module’s last lesson, 6 questions that tie its lessons together, mixed with 4 random questions from that module (42 new).
- **No giveaways**: options are shuffled every time they appear (lesson, checks and Review), and distractors were rewritten as plausible mistakes with a reason, so the right answer is no longer the longest one. A test keeps it that way.
- Questions moved to one file per module (`data/recall/m01.js`…`m07.js`). Tests: content (minimums per lesson, module review, answer length) and E2E updated for the new questions.

### Added — community suggestions ([ADR-009](docs/adr/ADR-009-community-suggestions-mesh-delivery.md))
- Istio now covers per-request gRPC balancing and JWT. Cilium covers IPsec alongside WireGuard.
- Two extra lessons cover progressive delivery and DevSecOps, each with 12 steps in both languages.

### Added — questions inside the lessons and spaced review (ADR-008, pilot: module 01)
- **Guess before you see**: before a key step, the diagram pauses and asks what will happen; the answer is revealed by the animation (“See what happens ▶”). Always skippable. Placed only where the outcome is counterintuitive (about 1 every 4–5 steps, never in the first 2).
- **Point it out**: click the right component in the diagram (also works with Tab + Enter). The card moves so it never covers the target.
- **Check what stuck**: 3 questions at the end of each lesson.
- **Review** (`#revisao`): spaced repetition with Leitner boxes (wrong → 10 min; right → 1, 3, 7, 14, 30 days), lessons mixed, options shuffled, counter in the menu and a banner at the top of the lessons. Saved in the browser.
- **Exam seals**: each question shows the exam domain and weight from the official CNCF curriculum (checked 2026-12-04), e.g. “KCNA · Kubernetes Fundamentals · 44%”.
- Pilot covers *Why Kubernetes?*, *Anatomy of a cluster* and *Container images* (17 questions, PT/EN). New tests: 7 unit (scheduler), 5 content, 6 E2E.

### Fixed — step tables in narrow boxes
- Collapsed menu: completed folders also show their count (✓ 3/3), like every other folder.
- Tables inside a step (e.g. the rollout summary) broke words letter by letter on phones and in the full-screen text panel. Cells now wrap between words, the first column wraps too, and a table that still doesn’t fit scrolls sideways.
- Rollout summary: a sentence tying the lesson together (rolling update, probes, maxSurge/maxUnavailable, rollback) before the table.

### Added — stuck rollout in “Updating without downtime” (11 → 14 steps; checked against the Kubernetes Deployment docs, 2026-12-03)
- **Stuck**: version 2.1 fails its readiness probe; with 3 replicas and the defaults (maxSurge 25% rounds up to 1, maxUnavailable 25% rounds down to 0) the Deployment creates 1 new pod and keeps the 3 old ones serving.
- **maxSurge**: what each setting means, why they can’t both be 0, and the same stuck rollout with maxSurge 0 / maxUnavailable 1 (an old pod leaves first, so only 2 of 3 serve).
- **Deadline**: progressDeadlineSeconds (600 s by default) → condition Progressing=False, reason ProgressDeadlineExceeded; `kubectl rollout status` exits non-zero; Kubernetes reports but does not roll back on its own.
- Suggested in a LinkedIn comment. **Menu**: the counts (0/3, 0/7…) in the open menu no longer shrink on two-line items, so they all end at the same right edge.

### Changed — diagrams always animate; menu alignment
- **Animation**: the diagrams now animate the same way for everyone, including people whose system has “reduce motion” turned on (before, they saw packets standing still unless they clicked “Animate”). The extra “Animate” button was removed. To stop the motion, use the Pause button. Interface controls (menus, buttons) still follow the system setting.
- **Menu**: in items whose name wraps to two lines, the arrow, the folder and the count line up with the first line. In the progress card, names wrap like in the menu instead of being cut with “…”.
- **Collapsed menu**: the count sits inside each folder button, under its number, in the same place for every folder (no more tags hanging over the button edge).

### Fixed — labels overlapping in the diagrams, and consistency of the step bar and menu
- **Diagram labels never overlap**: the renderer now places each label in a free spot. Node and pod names move along the front edges, names under blocks move down or to the side, and tags above blocks rise or shift sideways (with a dotted line back to their block). This fixed overlaps in 114 steps across the course, the Cilium node/pod close-ups included.
- **New automated check**: the diagram audit fails if any label touches another label or sits on top of another block, in every step of all 30 lessons, in both languages.
- **Cilium close-ups** (eBPF, maps, hooks): more room between pod, tc program, eth0, maps and the agent. **Argo CD**: the three pods on node-1 are spread out.
- **Step bar**: the same rule for every lesson. On desktop, every step name is shown. When names don’t fit under their own step, they alternate between two rows, and that choice is made for the whole course at the current screen width (no longer lesson by lesson). Istio step 8 is now called “Política” / “Policy”.
- **Collapsed menu**: every folder shows its count (e.g. 0/7, muted when nothing is done yet), or ✓ when complete, instead of showing counts only on some folders.

### Changed — Istio and Cilium/eBPF lessons rewritten for expert review (checked 2026-12-03)
- **Istio (10 → 15 steps)**: new steps for istiod (control plane + CA), the sidecar inside the pod (mutating webhook, istio-init/Istio CNI, ports 15001/15006), SPIFFE identity via istio-agent and SDS, “mTLS ≠ authorization” (compromised in-mesh pod), observability (standard metrics, port 15090, header propagation for tracing) and where ambient policies are enforced (ztunnel L4 vs waypoint L7, including the ALLOW-with-L7 and DENY-L7-only traps). AuthorizationPolicy now covers evaluation order (CUSTOM → DENY → ALLOW) and the 403 “RBAC: access denied” response.
- **Cilium (10 → 13 steps)**: new steps for eBPF itself (verifier, JIT, helpers; runs in the node kernel), eBPF maps (LB, CT, NAT, policy, ipcache) and hooks (XDP, tc, socket/cgroup). kube-proxy step reflects Kubernetes 1.37 (iptables default, nftables GA, IPVS deprecated). Socket LB at connect()/sendmsg, numeric identities (256–65535, 24 bits), L7 via the node’s Envoy (403 vs drop), Hubble verdicts, WireGuard limits, ztunnel (beta) and the `socketLB.hostNamespaceOnly` note for Istio sidecars.
- New zoomed-in diagrams of a node and a pod; every claim is sourced in `docs/extras-references.md`.

### Changed — design review of the Extras (emil-design-eng checklist)
- **Legend**: “encrypted traffic” now shows the same blue dot **with the padlock** used in the diagram.
- **Menu**: the “not on the exams” tag sits on its own line under “07. Extras”, so the folder title no longer wraps awkwardly. The tag also shows in the collapsed rail tooltip and in the folder’s pop-out menu.
- **Progress card**: no longer lists the Extras row; it only tracks the 27 exam lessons (the folder keeps its own 0/3 counter).
- **Step bar**: step names are hidden only when the longest word doesn’t fit (measured with the real font), instead of a fixed 62 px per step. When the bar is tight, hovering or focusing a step with the keyboard shows its name in a small label, without moving the layout.
- **GitOps lesson**: shorter step names (e.g. “Fonte”, “Aplicar”, “Auto sync”), so all 13 names fit on common screens.

### Added — Extras: GitOps with Flux and Argo CD
- New lesson **GitOps: Flux and Argo CD** (13 steps, PT/EN) in the 07. Extras folder, suggested in the LinkedIn comments: the problem with manual deploys, the four OpenGitOps principles, pull instead of push, drift being reverted; then **Flux** (bootstrap, GitRepository, Kustomization with prune, a commit becoming a deploy) and **Argo CD** (Application, Synced/Healthy, automated sync with prune and selfHeal, which are off by default, and the **app of apps** pattern, with ApplicationSet as the docs’ recommendation for new clusters), closing with Flux vs Argo CD.
- Sources checked on 3 Dec 2026 (opengitops.dev, Flux v2.10 and Argo CD stable docs) in [`docs/extras-references.md`](docs/extras-references.md).

### Added — “07. Extras” folder: Istio and Cilium
- New folder **07. Extras** in the course menu, marked **“not on the exams”**, with two lessons of 10 steps each (PT/EN), suggested in the LinkedIn comments:
  - **Istio: service mesh and mTLS**: plain traffic inside the cluster, what istiod does, sidecar mode, PERMISSIVE vs STRICT (`PeerAuthentication`), ambient mode with ztunnel and HBONE, waypoints for layer 7, coming in through a Gateway API `Gateway` (`gatewayClassName: istio`), and sidecar vs ambient.
  - **Cilium: networking with eBPF**: kube-proxy and iptables, the eBPF agent, `kubeProxyReplacement`, identity-based policies, layer 7 rules, WireGuard between nodes (node keys, not workload identity), mTLS with ztunnel (beta; the old Mutual Authentication is deprecated) and the Gateway (`gatewayClassName: cilium`), plus Cilium vs Istio.
- **Encrypted traffic** in the diagrams: a new blue packet with a padlock (`tls` flow kind), with its own legend entry.
- Facts checked against the official Istio (1.32.1) and Cilium (1.20.5) docs on 3 Dec 2026: [`docs/extras-references.md`](docs/extras-references.md).

### Changed
- **Course progress still counts the 27 exam lessons**: extras have their own counter in the folder, the header shows “Extra 1 of 2”, and the progress ring, the “27 lessons” count and the progress card ignore them.

### Changed — live traffic in the diagrams
- **New traffic engine** (`js/renderer.js`), modelled on the behaviour of designed-to-scale.vercel.app (our own code): each dot moves at a **constant speed in px/s**, whatever the arrow's length. Before, the duration was fixed, so dots on short arrows crawled and dots on long ones raced, up to 4× apart. Dots are born continuously and **stop before the arrowhead**.
- **Arrival**: a green ring grows and fades where the request arrives (0.45 s). Error flows end in a red burst with an X (0.65 s).
- **Health checks go and come back**: the probe travels hollow, “processes” for a moment at the pod (pulsing outline) and returns with the answer. The answer follows the scene: green if the pod is healthy, red if it answers “no” (readiness failing, restarting), and **no answer** if the pod is dead or frozen, which fails at the pod with a red burst.
- Traffic pauses with the Pause button, when the diagram is off screen and when the tab is hidden.

### Added
- **“Animate” button** next to Replay/Pause, shown **only when the system asks for reduced motion**. It turns the diagram animations on anyway, and the choice is saved in the browser. Clicking again goes back to the still dots.

### Fixed
- **Traffic dots with “Reduce motion” on**: with the system setting on (macOS/iOS: Accessibility → Display → Reduce motion; Windows: animation effects off), the dots that show requests travelling along the arrows disappeared entirely, so that information was lost. They now stay still along each arrow, evenly spaced, and the arrow tip shows the direction. Reported on a Mac (Chrome and Edge).
- **Tab icon**: the site had no icon, so the browser asked for `/favicon.ico` and got a 404 in the console. Added `favicon.svg` (the site logo) to the home page and the 54 lesson pages.

### Changed — motion and touch feedback (review with the emil-design-eng skill)
- **Skimming steps**: pressing → (or ←) again within 350 ms draws the next step already in place, with no entrance and no camera glide. Step by step, the diagram still animates as before.
- **Every clickable thing responds**: tabs, rail icons, lesson items, mock-exam options, exam tabs, terminal chips and the full-screen text toggle now press in on click, and colour changes on hover use a short 150 ms `ease`. Back/Next press in and spring back smoothly (120 ms).
- **Rail tooltips**: the first one waits 350 ms (no tooltip just from crossing the rail). While the mouse moves along the rail, the next ones appear at once, with no animation.
- **Hover only with a mouse**: hover effects with movement (rail, edge handle, author link) apply only to `(hover:hover) and (pointer:fine)`, so they no longer stick after a tap on an iPad.
- **Menus grow from their button**: the language menu and the rail submenu fade and scale in from the button that opened them (150 ms). Opened from the keyboard, they appear at once.
- **Phone drawer**: drawer curve, opening in 280 ms and closing in 200 ms. The dark backdrop now fades along with it instead of appearing abruptly.
- **Easing curves as variables** (`--ease-out`, `--ease-in-out`, `--ease-drawer`, `--ease-back`) so all motion shares the same character. The “pod pops in” animation overshoots less (scale 0.8 → 1.1 → 1 instead of 0.45 → 1.28 → 1).
- **Terminal highlight**: the glow is now a copy with a fixed filter that only fades its opacity, instead of animating `filter` on the piece itself.
- **Mock-exam result**: the per-domain bars grow one after another when the result appears.
- **Reduced motion**: also covers the highlight (steady glow instead of blinking), menus, buttons, the author icon, folder arrows and the result bars.
- Removed a progress-bar `width` transition that never ran, because the bar is redrawn each time.
- **Curriculum links (KCNA/KCSA)**: they now point to the PDF file itself (`raw.githubusercontent.com`, same commit `f5ab45e`) instead of GitHub's viewer page, which answered `503` to the link check in CI.

### Added
- **Text in full screen**: the full-screen diagram now shows the step text on the side (below it on portrait screens), with Back/Next working. “Hide the text” (or the T key) leaves only the diagram, and “Show the text” brings it back. The “On the exam” box and the terminal (in lessons that have one) come along below the text, so you can switch exam tabs and run commands without leaving full screen.
- **KCNA and KCSA mock exams** (new “Mock exams” tab, `#quiz`): 30 original questions per exam in PT and EN, spread by the official domain weights (cncf/curriculum `f5ab45e`), 45 min, 75% to pass (the real exams have 60 questions in 90 min, per the Linux Foundation docs). Shuffled order, timer, flag for review, question map, keyboard, resume after reload, score by domain and a review with an explanation and an official docs link for every question. Loaded only when the tab opens. All question links are listed in `docs/quiz-references.md` so the CI link check verifies them.

### Fixed
- With the new tab there are 5 tabs, which overflowed the width on phones; on screens up to 560 px each tab now shows the icon above the name.
- **“On the exam” tabs stuck** in lessons with tips for a single exam (`cluster`, `nodefail` and the 5 module 06 lessons): clicking CKAD/CKS (or CKA/CKAD in module 06) did nothing. Cause: since the CKS release, the box forced the only exam with tips even after a click. Now a click always wins in that lesson; without a click the box still opens on the only exam with tips. The rule lives in one pure function (`CERTS_TAB` in `data/certs.js`) with unit tests. Reported by Júlio César.
- The “no tips” messages claimed things that are not always true (the CKAD one said the topic “is covered by the CKA”, wrong for CKS topics; the CKS one still spoke of content “coming”). Replaced by a neutral message that lists the tabs that do have tips.
- The review lesson (`tudo`) had CKAD and CKS tips but no CKA tips; added from the facts already on the CKA page and the CKA v1.37 weights.
- The collapse handle (‹) is now always visible on wide screens, at the same height of the window as you scroll; it used to appear only on hover and could end up off-screen, because a `<button>` centres its content vertically.
- **Collapsed menu in front of the text**: with the sidebar collapsed, the icon rail (and its flyout) now stays above the lesson content instead of being covered by it.
- **Long words no longer overflow**: long commands, URLs and resource names in the panel, the diagram caption, the “On the exam” box, the certification pages, the mock exams and the progress tracker now wrap inside their box.
- **Fast arrow keys**: pressing → then ← quickly could jump to the previous lesson, because the second key read the position from before the first one. Now each key starts from the step the previous key asked for.

- **Header overlap**: between about 1440 and 1560 px wide, the “Lesson X of 27” counter did not fit and slid under the language button, and on narrow tablets (561–760 px) the header ran off the screen. The counter and the “made by” text now show only from 1680 px, the tab names only from 1280 px, and on narrow tablets the tabs move to a second row. Reported on a Mac.
- **Diagram fits short windows**: on laptops with a short window, the diagram shrinks so the title, diagram and caption fit without scrolling. In the narrow side panel (1280–1599 px), “Back” becomes just the arrow so “Next: …” no longer wraps onto three lines.
- **Tests use the real font**: the E2E tests now load JetBrains Mono from the `@fontsource/jetbrains-mono` package (dev only; the site still uses Google Fonts). With the fallback font the header fit in the tests but not on screen. New tests: header in 14 widths (PT and EN), diagram fit in 4 short windows, and full screen with text.

### Changed
- **Better use of large screens**: the page grows up to 1640 px (2000 px from 1920 px wide, 2240 px from 2400 px), with wider side columns on those screens, and the header lines up with the content. On tablets (561–1000 px) the diagram is wider (16:11) so it is less cramped. An E2E test checks 5 window sizes (1024×768 to 2560×1440) for horizontal scroll and text overflowing its box.

## 2026-11-27 — Collapsible sidebar

### Added
- **Collapsible sidebar** on wide screens (≥ 1280 px). A handle with an arrow on the menu’s right edge collapses it. Collapsed, it becomes a column of module icons (colour, number, progress badge, current module highlighted, overall progress ring); hovering shows the module name and progress, and clicking opens a submenu with that module’s lessons (arrow keys, Esc, click outside). » opens the full menu, the `[` key toggles, and the choice is remembered. The lesson gains about 200 px. Smaller screens keep the drawer.

### Fixed
- Module 06 folder had the same colour as module 01; it now has its own.

## 2026-11-27 — ADRs 003–006 and node failure simulator

### Added
- CI validates the 28 example manifests with **kubeconform** (strict, Kubernetes v1.37.0 schemas + Gateway API CRD) and checks Markdown links with **lychee** ([ADR-006](docs/adr/ADR-006-kubeconform.md)). Locally: `make manifests`.
- Only the active language's texts are downloaded on first visit (≈ 67–69 KB gzip less); the other one is fetched when you switch. Diagram labels moved to `i18n/labels.js` ([ADR-003](docs/adr/ADR-003-lazy-language.md)).
- **A page per lesson and language** (`licao/<id>/`, `en/lesson/<id>/`, 54 pages) with its own title, description, Open Graph, `hreflang` and JSON-LD, the full lesson text and a button to the interactive version; the sitemap lists them all. Generated by `make pages` ([ADR-005](docs/adr/ADR-005-lesson-pages.md)). The app accepts `?lang=pt|en`.
- Shared **simulation engine** `js/sim/engine.js`: speed 0.5×–10×, pause, step forward/back, seek and exact rewind via checkpoints, immutable snapshots; 13 unit tests ([ADR-004](docs/adr/ADR-004-simulation-engine.md)). Users can act mid-timeline (`act`): going back and acting again creates a new future.
- **Node failure simulator** (`#sim/nodefail`, “Simulator” button in the “When a node goes down” lesson): take any node down or bring it back and watch the Lease, NotReady, taint, EndpointSlice, eviction, ReplicaSet, scheduler and StatefulSet second by second; speed 0.5×–10×, ±1 s, jump to next event, time slider and adjustable timings (v1.37 defaults). No pod ever moves. Loaded only when opened.

### Changed
- Docs brought up to date: implementation plan statuses (Phase 1 done, CKS track done, pending ADRs), ADR-001/002 marked accepted, new [ADR-007](docs/adr/ADR-007-license.md) for the license, architecture and lesson guide cover CKS (`examS`, `adv` level, module 06).

## 2026-11-27 — CKAD and CKS tracks

### Added
- “On the exam” box now has **CKA | CKAD** tabs. CKAD tips for the 18 lessons in the CKAD v1.37 curriculum, in PT and EN; lessons outside it say so. The choice is remembered.
- **CKS track**: new CKS tab with the 6 domains and weights of `CKS_Curriculum v1.37.pdf` (cncf/curriculum `f5ab45e`), honest coverage (covered / partial / coming soon, each gap pointing to a planned lesson), exam facts and tips.
- “On the exam” box gains a **CKS** tab, with tips in 9 lessons (RBAC, NetworkPolicy, ConfigMaps/Secrets/securityContext, images, kubeadm, Service/Ingress, extensions, observability, review).
- **Module 06 — Advanced security (CKS)**, 5 new lessons (69 min, 52 steps) in PT and EN: cluster security (CIS/kube-bench, API access, ServiceAccount tokens, cloud metadata, Ingress TLS, binary verification); system hardening (host footprint, ports, firewall, IAM, AppArmor, seccomp); isolation and encryption (Secrets at rest, multi-tenancy, RuntimeClass sandboxes, mTLS); supply chain (minimal images, Trivy, SBOM, Kubesec/KubeLinter, cosign, allowed registries); runtime security (Falco, threats, attack investigation, immutability, audit logs). Each has CKS exam tips.
- CKS coverage is now **26 of 26 competencies**.

### Changed
- “On the exam” box also shows on lessons that only have CKS tips, opening on that tab.

## 2026-11-27 — Phase 1 (foundation)

### Added
- Docker-first development: `site` (nginx), `dev` (Playwright/Node) and `preview` containers, `Makefile`, CI workflow ([ADR-001](docs/adr/ADR-001-docker-first.md)).
- Test suite: unit tests (`node:test`) for the simulated terminal, certification data and SEO; PT/EN parity check; Playwright end-to-end tests over all 236 steps in both languages.
- Reference Kubernetes version (**v1.37**, the CKA/CKAD exam version on 27 Nov 2026) shown in the sidebar ([`data/meta.js`](data/meta.js)).
- Terminal: `kubectl get endpointslices`, deprecation warning on `get endpoints`, read-only example YAML files (`ls`, `cat`).
- SEO: description, canonical, Open Graph image, Twitter Card, Schema.org `Course`, `robots.txt`, `sitemap.xml`.
- Lighthouse baseline in [`docs/lighthouse/`](docs/lighthouse/README.md).
- Licenses (MIT for code, CC BY 4.0 for content) and community files.

### Changed
- Code split by responsibility: `css/`, `js/`, `js/term/`, `data/`, `i18n/` ([ADR-002](docs/adr/ADR-002-file-structure.md)). Rendered output identical for all steps.
- Lessons use EndpointSlice instead of the deprecated Endpoints API.
- Node failure timeline uses the current `node-monitor-grace-period` default (50 s).
- kubeadm upgrade example: 1.35 → 1.36 → 1.37.
- CKA/CKAD domains and competencies re-checked against `cncf/curriculum` v1.37 (matched 1:1); source shown on the exam pages.

### Fixed
- Exam box overflowing the page width (Scheduling lesson).
- CKA/CKAD panel staying visible after returning to “Learn”.
- Orphan diagram blocks left behind when switching lessons.

## 2026-11-26 — Interactive terminal and node failure
- Simulated `kubectl` terminal in 10 lessons; new lesson “When a node goes down”; layout fixes for small screens; LinkedIn credit.
