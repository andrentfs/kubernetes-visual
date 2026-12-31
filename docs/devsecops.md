# DevSecOps in Kubernetes Visual

**English** · [Português (Brasil)](devsecops.pt-BR.md) · [README](../README.md) · [Report a vulnerability](../SECURITY.md)

Kubernetes Visual is a static site. The terminal simulates commands in the browser and progress stays on the learner’s device. We protect both the JavaScript that reaches the browser and the process that selects which files go live on GitHub Pages.

## Reading the README badges

GitHub shows the workflow status for `main`. The other two badges include the commit of the last successful Pages release. If a run fails, the site and those two badges stay on the published revision. GitHub’s image cache can delay updates.

- **Semgrep CI** shows the elapsed time for `make semgrep` on the runner, including image setup, and timeouts reported by the CI scanner. Semgrep Cloud managed scans have separate logs.
- **Playwright** adds up first-attempt passes across both browser test partitions. It excludes skipped tests, flaky tests that passed on retry and unit tests.

The [generator](../scripts/ci-badges.mjs) requires complete results from both partitions and Semgrep before publishing badges.

## From pull request to production

```mermaid
flowchart TD
    PR[Pull request] --> CI[Security analysis, tests and packaging]
    CI --> R{Main branch requirements met?}
    R -->|No| F[Block merge]
    R -->|Yes| M[Merge into main]
    M --> V[Repeat scans and run the full test suite]
    V --> D{All checks passed and commit still current?}
    D -->|No| H[Keep the published version]
    D -->|Yes| P[Deploy the artifact to GitHub Pages]
```

1. **Before merge.** The `main` ruleset requires a PR, 11 GitHub Actions checks and resolution of review conversations. It blocks deletion and force pushes. Authors can merge once requirements are met without a second reviewer’s approval. The ruleset allows a PR branch to be behind the base branch.
2. **After merge.** The [CI/CD workflow](../.github/workflows/ci-cd.yml) repeats security scans and runs the full browser suite in two groups, course and practice. If a required job fails, the code is already on `main`, but the previous site stays live.
3. **At deployment.** Only a run on `main` outside a PR can upload the Pages artifact. Immediately before deployment, the workflow compares the tested commit with the current tip of `main`. If a newer commit has landed, it skips the older deployment.

## What blocks a change

The first four tools run in sequence in **Security Checks**. The first failure stops that job. The remaining analyses run in separate jobs and can finish independently.

| Control | What it checks | Failure condition |
|---|---|---|
| Gitleaks | Secrets in available Git history, with values redacted in logs | A potential secret |
| Trivy FS | Project vulnerabilities and misconfigurations, including development dependencies | High or critical severity |
| Actionlint | Workflow syntax and references | A validation error |
| Semgrep | Risky patterns in code and workflows, including integrity checks for external scripts and stylesheets | Any finding, scan error or zero files scanned |
| CodeQL | Data flows in JavaScript/TypeScript, Python and GitHub Actions using `security-extended` queries | Any alert or missing valid report |
| Zizmor | Workflow security, including permissions and untrusted inputs | Medium severity or higher, or failure to read workflows |
| Dependency Review | Vulnerabilities introduced by the PR, including development dependencies | Moderate severity or higher. Runs on PRs only |

**Why 11 checks?** Security Checks, three CodeQL analyses, Zizmor and Dependency Review account for six. The other five cover change detection, automated tests, Kubernetes examples, links and packaging. [Impact analysis](adr/ADR-040-selective-tests.md) can skip browser tests, manifest validation or link checks on a PR. Kubeconform validates examples against the Kubernetes schema. A valid manifest can still grant excessive permissions.

## Who gets access to what

- **CI.** The GitHub token defaults to read-only access to repository contents. Checkout does not persist Git credentials and CI actions are pinned to commit SHAs. Only the deployment job receives `pages: write` and `id-token: write`.
- **Semgrep.** The step validates the optional `SEMGREP_APP_TOKEN` before using it on `main` and internal PRs from owners, members or collaborators. Forks and Dependabot PRs use public rules and the [local integrity rule](../.semgrep/integrity.yml). The [scanner script](../scripts/semgrep.py) documents Community engine exceptions and blocks the introduction of affected libraries during authenticated scans.
- **Dependabot.** [Weekly updates](../.github/dependabot.yml) cover npm, Docker, Compose and Actions. A [separate workflow](../.github/workflows/dependabot-merge.yml) with write access checks PRs every six hours or on demand. The [script from main](../scripts/dependabot_merge.py) verifies authorship, signature, version, checks and SHA without running PR code. Only eligible single-commit patch and minor updates can merge automatically.
- **Public files.** The [packaging script](../scripts/package-pages.sh) copies an explicit list of files and directories, rejects symbolic links and requires a Content Security Policy declaration in every HTML file. The check confirms that a policy exists. Reviewing whether its directives are restrictive enough takes a separate assessment.

## Reading a real CI run

A [main run](https://github.com/andrentfs/kubernetes-visual/actions/runs/52804249340) found eight alerts after a PR had passed. In [PR #11](https://github.com/andrentfs/kubernetes-visual/pull/11), we configured CodeQL to request full queries on PRs too. One fix made the YAML simulator render pod names and values as text so the browser would not interpret them as HTML.

The first commit still shows a failure in the history. Always check the latest SHA. The [corrected revision](https://github.com/andrentfs/kubernetes-visual/actions/runs/52805809937) passed and the [main run](https://github.com/andrentfs/kubernetes-visual/actions/runs/52810816250) deployed the site.

## Investigating a failure

1. In the PR’s **Checks** tab, verify the commit and open the first failing step in the job. Record the rule, file and line. CodeQL failure reports remain available as SARIF artifacts for seven days.
2. Trace the data and assess the impact. Fix the cause and add a regression test where possible. If a real secret was exposed, revoke or rotate it immediately. Deleting the line leaves the credential active.
3. Push the fix to the PR and check the new run. For a potentially exploitable issue, follow the [private reporting policy](../SECURITY.md). Keep credentials and sensitive details out of public issues.

## Reusing this setup

Start with the [workflow](../.github/workflows/ci-cd.yml) and [Makefile](../Makefile). Adapt the languages, tests, public files and deployment target. Configure branch protection separately in GitHub. When renaming jobs, update both the required checks and the Dependabot script’s checklist. Review changes to workflows and scripts that receive secrets or write access carefully.

These controls cover the rules and files analyzed. Application logic and the behavior of the running site still need review. See [ADR-021](adr/ADR-021-semgrep.md), [ADR-024](adr/ADR-024-pages-security.md) and [ADR-076](adr/ADR-076-seguranca-ci.md) for the decisions behind this setup.
