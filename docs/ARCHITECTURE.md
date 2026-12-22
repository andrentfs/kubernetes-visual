# Architecture

Static site, no production build, served by GitHub Pages from the [validated static artifact](adr/ADR-024-pages-security.md). Development and tests run in Docker ([ADR-001](adr/ADR-001-docker-first.md)).

```
index.html ─┬─ css/app.css
            ├─ js/locales.js       released languages and selection rules shared with the static page generator
            ├─ data/first.js       generated: menu and first step of lesson 1, both languages
            ├─ js/start.js         picks the language and paints lesson 1 before the course data arrives (ADR-041)
            ├─ data/meta.js        reference Kubernetes version
            ├─ data/certs.js       CKA/CKAD/CKS domains, weights, competencies → lessons; CERTS_TAB (exam box tab rule)
            ├─ data/scenes.js      window.buildScenes(H): scenes per lesson/step (language-neutral)
            ├─ i18n/labels.js      window.TXT.{pt,en}.lbl: short diagram labels, both languages (always loaded)
            ├─ js/geometry.js      isometric projection, colours, icons, scene helpers
            └─ js/boot.js          loads the rest in two stages (ADR-003, ADR-041)
                 1. the lesson
                 ├─ i18n/pt.js or en.js   UI texts, lessons, captions (only the active language)
                 ├─ js/content.js         active language, builds the lesson list L
                 ├─ js/renderer.js        paint(): diff-based SVG rendering, links, packets, camera, anti-overlap
                 ├─ js/guide.js           learning paths, glossary (data/glossary.js, on demand) and module navigation
                 ├─ js/ui.js              routing (#lesson-step, #praticar, #cka, #ckad, #cks), panels, “On the exam” box (CKA/CKAD/CKS tabs), search, progress, theme, terminal wiring
                 2. questions and terminal, then window.K8S_extras() attaches them to the open step
                 ├─ data/recall/          exam mappings and bilingual question banks for modules 01–07
                 ├─ js/recall/            activity, evidence, spaced review scheduler (srs.js)
                 ├─ js/term/              lesson data, files, completion, query (jq), jsonpath (port of client-go, ADR-042), objects (API objects from the scene), shell, deployment, guide, editor, engine (window.K8STERM)
                 └─ js/recall/ui.js       in-lesson questions, module checks and review (#revisao or #review)
```

Practice (`#praticar` or `#practice`): `js/practice.js` lists incidents, shifts, simulators and YAML exercises, and feeds the search. It loads on demand with the incident catalog and keeps no state of its own.

Practice exams (`#sim/lab`, `#sim/lab/<task>`, `#sim/exam/<cka|ckad|cks>`, [ADR-043](adr/ADR-043-practical-lab.md)), loaded on demand:

- `js/lab/cluster.js` (`K8SLAB.cluster`): in-memory API objects, admission, scheduler, kubelet and controllers. No DOM.
- `js/lab/kubectl.js`: commands, tables, generators and errors over that cluster.
- `js/lab/session.js`: initial cluster, command line, filters, `ssh` to nodes and grading (`K8SLAB.query`, `K8SLAB.grade`).
- `js/lab/ui.js` and `vim.js`: screens, terminal, exam clock and editor keys.
- `data/lab/tasks.js`: tasks with setup, solution and checks. `data/lab/schema.js`: field names and types from the v1.37 OpenAPI. `explain.js` and `help.js`: field descriptions and `--help` pages of kubectl v1.37.
- `k8s-lab` keeps progress and is part of the backup. `k8s-lab-exam` keeps the running exam as the list of typed commands, replayed after a reload.

Mock exams (`#quiz`): `data/quiz/kcna.js` and `data/quiz/kcsa.js` (`window.K8SQUIZ`, both languages) and `js/quiz/ui.js` (`window.QUIZ`), loaded on demand when the tab opens and drawn inside `#cert`. Review loads these banks when local evidence refers to exam questions or when validating a backup. `scripts/gen-quiz-refs.mjs` writes `docs/quiz-references.md` so the CI link check covers every question link.

Simulators ([ADR-004](adr/ADR-004-simulation-engine.md)) live in `js/sim/` and are loaded on demand (`window.K8S_load`) when the route `#sim/<id>` opens:

- `engine.js` (`window.K8SSIM`): shared clock: speed, pause, step, seek, exact rewind, user actions. No DOM.
- `nodefail.js` (`window.K8SSIM_NODEFAIL`): node failure model (state and rules only).
- `ui.js` (`window.SIMUI`) shares the timeline and controls across node failure, disruption comparison and request tracing.
- `#sim/compare` also loads `disruptions.js` and `compare.js`. Two workload copies share a single clock and the lesson renderer. The [comparison guide](disruptions.md) documents the timeline and assumptions.

The route `#sim/packet` loads `packet.js` and `packet-ui.js`. The model filters ready endpoints with `K8STERM.targets`. The diagram, address display and history read the same sequence of events. See [ADR-013](adr/ADR-013-packet-path.md) and the [request path guide](packet-path.md).

[ADR-039](adr/ADR-039-advanced-terminal.md) binds a lesson terminal to one scene. Restore rebuilds that scene while retaining virtual files. Incident terminals keep provenance on individual lines. Only displayed lines from the current revision can verify recovery.

The incident routes `#sim/incident/01` through `#sim/incident/16` load `js/sim/incidents.js`, `js/sim/catalog.js` and `js/sim/incident-ui.js`. Each attempt has a private terminal session and an in-memory cluster snapshot. The renderer and the terminal share the same ready targets. Only observations from visible output lines advance the investigation. See [ADR-011](adr/ADR-011-guided-incidents.md) and [ADR-012](adr/ADR-012-terminal-sessions.md).

Classic scripts share top-level declarations, so **the order of `<script>` tags matters** ([ADR-002](adr/ADR-002-file-structure.md)).

## Flow of a step

1. `hashchange` → `show()` reads `#<lesson>-<step>`.
2. The step's `s()` builds the entities. `paint()` diffs them against what is on screen and animates.
3. The same scene, built in English, goes to `K8STERM.step()`, which derives a deterministic fake cluster state (pods, nodes, Services, PVCs…) and answers commands.

## State kept in the browser (`localStorage`)

`k8s-lang`, `k8s-theme` (set only by the theme button; without it the site is light, whatever the system prefers), `k8s-done` (lessons completed), `k8s-chk` (CKA/CKAD/CKS checklist), `k8s-exam` (tab chosen in the “On the exam” box), `k8s-side` (sidebar), `k8s-srs` (review schedule), `k8s-quiz-<id>` (exam attempt) and `k8s-quiz-best` (best scores).

The [adaptive review](adaptive-review.md) uses `js/recall/evidence.js` for the last 2,000 local outcomes in `k8s-evidence`. Review loads `study.js`, `exchange.js`, `study-ui.js` and the incident catalog on demand. The `k8s-ai-sessions` key holds pending session IDs, scopes and confirmed external reports. Imported reports cannot update Leitner boxes. Only explicit progress restoration replaces local review data.

## Quality gates

`make test`: unit tests (`tests/unit`), PT/EN parity (`tests/tools/i18n-parity.mjs`), end-to-end (`tests/e2e`: every step in both languages without console errors or overlapping links, terminal, views, layout). CI runs the same container (`.github/workflows/ci-cd.yml`).
