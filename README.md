# Kubernetes Visual

[![CI/CD on main](https://github.com/andrentfs/kubernetes-visual/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/andrentfs/kubernetes-visual/actions/workflows/ci-cd.yml)
[![Semgrep CI · duration and timeouts for the published release](https://andrentfs.github.io/kubernetes-visual/badges/semgrep.svg)](docs/devsecops.md)
[![Playwright · passing tests in the published release](https://andrentfs.github.io/kubernetes-visual/badges/playwright.svg)](https://github.com/andrentfs/kubernetes-visual/actions/workflows/ci-cd.yml)

[🇧🇷 Português](README.pt-BR.md) · 🇺🇸 English

Learn Kubernetes in your browser without setting up a cluster. Step through animated diagrams, run simulated `kubectl` commands and watch resources change as you investigate a problem. The course is free in English and Brazilian Portuguese.

**[Start the course](https://andrentfs.github.io/kubernetes-visual/?lang=en)** · [Practice with incidents](https://andrentfs.github.io/kubernetes-visual/?lang=en#practice) · [Review weak topics](https://andrentfs.github.io/kubernetes-visual/?lang=en#revisao)

**DevSecOps** · [English](docs/devsecops.md) · [Português (Brasil)](docs/devsecops.pt-BR.md)

![“When a node goes down” lesson served by the preview container](docs/img/preview-docker.png)

## What's inside

- **35 lessons and 403 steps** in each language. The six core modules cover 30 lessons and 337 steps. Course progress tracks these lessons. The [Kubernetes reference version](data/meta.js) is v1.37.
- **Five extra lessons** with 66 steps cover Istio, Cilium, GitOps, progressive delivery and DevSecOps. See the [sources for the extras](docs/extras-references.md).
- **Animated diagrams:** controllers creating pods, packets flowing through Services, nodes failing, probes, rollouts…
- **Simulated terminal** in all 35 interactive lessons. Try kubectl, Helm, Falco logs and other lesson examples. The browser uses diagram data and sample output without running external commands.
- **KCNA and KCSA mock exams:** a bank of 200 original questions per exam, weighted by the official curriculum. Each attempt draws 60 by weight in 90 minutes, like the real exam, with review, docs links and “review step X” back to the lesson. Wrong answers join the spaced Review.
- **[My performance](docs/adr/ADR-022-performance.md)** combines local results and AI feedback by topic, module and skill. Filter the last 7, 30 or 90 days and prepare targeted practice.
- **[Adaptive review](docs/adaptive-review.md)** prioritizes weak topics and tracks local practice. Prepare a ChatGPT or Claude session, review the returned JSON and back up your progress.
- **[Study consistency and readiness](docs/adaptive-review.md)** include a year of activity, goals and skills by certification domain.
- **Daily training** with 15 to 60 minute plans, a mistake notebook, private notes, automatic difficulty and optional tutor memory.
- **Questions inside the lessons:** predict before the diagram moves, point at the right block, and “check what stuck”, all feeding a spaced Review (ADR-008).
- **[Trace a request](docs/packet-path.md)** from client to pod and back. Inspect IPs and ports, compare iptables with eBPF and test NetworkPolicy decisions.
- **[Compare disruptions](docs/disruptions.md)** in the node failure lesson. Pick two scenarios, set each PodDisruptionBudget and track pod identity and availability on a shared timeline.
- **Node failure simulator:** take nodes down, go back in time, change the timings ([ADR-004](docs/adr/ADR-004-simulation-engine.md)).
- **CKA, CKAD and CKS pages:** official domains and weights ([`cncf/curriculum`](https://github.com/cncf/curriculum) v1.37), competency → lesson mapping, checklist and exam tips.

**Incident lab.** Open **Practice** in the menu to choose from 16 cases. Type `help` for supported queries. Tab completes `kubectl` and `k` commands in the lab and lessons. See the [case catalog](docs/IMPLEMENTATION_PLAN.md#catálogo-de-incidentes).

## Development (Docker)

Development is Docker-first ([ADR-001](docs/adr/ADR-001-docker-first.md)). You only need Docker (and `make`).

```bash
make up          # site at http://localhost:8082 — serves the folder: edit and reload
make test-plan     # preview affected browser tests
make test-changed  # run affected browser tests
make test-terminal # terminal, commands, incidents and layout
make test-full     # full suite
make test        # unit tests + PT/EN parity + end-to-end (Playwright/Chromium)
make hooks          # enable pre-commit and pre-push in this clone
make security-fast  # after git add, before committing
make security       # before pushing
make shell       # shell inside the dev container
make preview     # production-like image at http://localhost:8081
make lighthouse  # Lighthouse (mobile + desktop) into docs/lighthouse/
make pages       # regenerate the per-lesson static pages and the sitemap
make og          # regenerate the lesson share images that changed
make manifests   # validate the lessons' YAML with kubeconform (also runs in CI)
make down        # stop everything
```

**Windows without `make`:**

```powershell
docker compose up site                                    # http://localhost:8082
docker compose --profile dev run --rm dev npm test        # tests
docker compose --profile preview up --build preview       # http://localhost:8081
```

The site also opens straight from disk (`index.html`), no server needed.

## Security and testing

The protected `main` branch requires 11 checks before merge. GitHub Actions runs the full browser suite on `main` and checks that the tested commit is still current before deploying to Pages. The DevSecOps guide walks through the checks, their limits and a real CodeQL failure.

[English](docs/devsecops.md) · [Português (Brasil)](docs/devsecops.pt-BR.md)

[ADR-040](docs/adr/ADR-040-selective-tests.md) describes test selection. With hooks enabled, pushing runs security checks and affected browser tests. Pull requests use the same selection rules. Main runs the full suite.

With Docker running, use **`make security-fast`** after `git add`. Gitleaks scans staged changes. Trivy checks the working tree, including unstaged changes. Actionlint checks workflows. The local `k8s-visual-trivy` volume reuses the database between runs.

After committing, run **`make security`** before `git push`. [CI](.github/workflows/ci-cd.yml) follows the same order and stops on the first failure. Gitleaks checks available Git history with redaction enabled. Trivy FS blocks HIGH and CRITICAL vulnerabilities and misconfigurations, including development dependencies. Semgrep uses `p/default`, `p/github-actions` and local rules. Any Semgrep finding or execution error fails the step.

Only the Semgrep step receives the optional `SEMGREP_APP_TOKEN` on `main` and internal PRs from owners, members or collaborators. It validates the token before scanning. Forks, Dependabot PRs and runs without a token use public rules and the local rule.

Authenticated scans skip three Pro-only rules for CryptoJS, Express and Koa. The check fails if the lockfile introduces any of these dependencies, including transitive ones.

The [integrity rule](.semgrep/integrity.yml) checks external scripts and stylesheets. Its [test cases](.semgrep/integrity.html.txt) distinguish these resources from language links, canonical URLs and icons. See [ADR-021](docs/adr/ADR-021-semgrep.md) for the rationale. GitHub Pages deploys the public files only after CI passes on `main`. See [ADR-024](docs/adr/ADR-024-pages-security.md).

| Check | Run locally | Coverage |
|---|---|---|
| Gitleaks | `make gitleaks` | Git history |
| Trivy FS | `make trivy-fs` | Dependencies and configuration |
| Actionlint | `make actionlint` | GitHub Actions workflows |
| Semgrep | `make semgrep` | Application code, workflows and external resources |
| Unit tests | `make test-unit` | Terminal, simulations, lesson data and generated pages |
| Language parity | `make test-i18n` | Matching lessons, steps and labels in both languages |
| Browser tests | `make test-e2e` | Desktop and mobile layouts, interactions and navigation |
| Kubernetes manifests | `make manifests` | Lesson YAML against the reference Kubernetes schema |
| Documentation links | GitHub Actions | Markdown links checked by lychee |

## Project layout

| Path | Content |
|---|---|
| `index.html` | Page structure and script order |
| `css/app.css` | Styles |
| `data/` | `scenes.js` (diagrams per step), `certs.js` (CKA/CKAD/CKS), `meta.js` (reference version) |
| `i18n/` | `pt.js`, `en.js` (texts, only the active language is loaded), `labels.js` (diagram labels) |
| `licao/`, `en/lesson/` | Static page per lesson, generated by `scripts/gen-lesson-pages.mjs` ([ADR-005](docs/adr/ADR-005-lesson-pages.md)) |
| `incidente/`, `en/incident/` | Static page per incident, from the same generator ([ADR-041](docs/adr/ADR-041-arrival-and-practice.md)) |
| `js/start.js`, `data/first.js` | First paint of lesson 1 before the course loads. `first.js` is generated |
| `js/practice.js` | Practice page and lab search, loaded on demand |
| `js/` | `geometry.js`, `content.js`, `renderer.js`, `ui.js` (engine and UI) |
| `js/recall/`, `data/recall/` | Lesson questions, module checks and spaced review |
| `js/quiz/`, `data/quiz/` | KCNA and KCSA mock exams, loaded on demand |
| `js/sim/` | Simulators, loaded on demand: `engine.js` (clock), `disruptions.js` + `compare.js`, `packet.js` + `packet-ui.js`, `nodefail.js` (model), `ui.js` (screen) |
| `js/lab/`, `data/lab/` | Practice exams ([ADR-043](docs/adr/ADR-043-practical-lab.md)): in-memory cluster, kubectl, control plane, Helm, Kustomize, tasks and grading, loaded on demand |
| `js/term/` | Simulated terminal: `lessons.js` (data), `practice.js` (lesson commands), `files.js` (example YAML), `jsonpath.js` and `objects.js` (kubectl queries), `engine.js` (interpreter) |
| `tests/` | `unit/`, `e2e/`, `tools/` |

## Documentation

- [Architecture](docs/ARCHITECTURE.md) · [ADRs](docs/adr/) · [Implementation plan (PT)](docs/IMPLEMENTATION_PLAN.md) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md)
- [Adding a lesson](docs/guides/NEW_LESSON.md) · [Diagrams and animations](docs/guides/ANIMATIONS.md)
- [Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md)
- [Lighthouse measurements](docs/lighthouse/README.md)

## License

Code under [MIT](LICENSE). Educational content (texts, scenes, examples and images) under [CC BY 4.0](LICENSE-CONTENT.md).
Kubernetes® is a registered trademark of The Linux Foundation. This project is independent and not affiliated with the CNCF or The Linux Foundation.
