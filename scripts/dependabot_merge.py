"""Merge eligible signed Dependabot updates using only GitHub metadata."""
import json, os, re, subprocess

repo = os.environ["GITHUB_REPOSITORY"]
bot = "dependabot[bot]"
required = {
    "Zizmor", "Dependency Review", "CodeQL / javascript-typescript",
    "CodeQL / actions", "CodeQL / python", "🛡️ Security Checks",
    "🔎 Detect changes", "🧪 Automated Tests", "☸️ Kubernetes Validation",
    "🔗 Link Validation", "📦 Package Website",
}

def api(path):
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{repo}/{path}"]))

def eligible(pr):
    return (pr["user"]["login"] == bot and pr["base"]["ref"] == "main"
            and not pr["draft"] and pr["head"]["repo"]
            and pr["head"]["repo"]["full_name"] == repo
            and pr["head"]["ref"].startswith("dependabot/"))

def safe_bump(data):
    commit = data["commit"]
    if (data["author"] or {}).get("login") != bot or not commit["verification"]["verified"]:
        return False
    match = re.fullmatch(
        r"build\(deps(?:-dev)?\): bump \S+ from v?(\d+)\.(\d+)(?:\.(\d+))?(-alpine)?"
        r" to v?(\d+)\.(\d+)(?:\.(\d+))?(-alpine)?(?: in /\S*)?",
        commit["message"].splitlines()[0])
    if not match:
        return False
    a, b, c, tag, x, y, z, new_tag = match.groups()
    return (a == x and tag == new_tag and (c is None) == (z is None)
            and (int(y), int(z or 0)) > (int(b), int(c or 0)))

for candidate in api("pulls?state=open&base=main&per_page=100"):
    if not eligible(candidate):
        continue
    number = str(candidate["number"])
    pr = api(f"pulls/{number}")
    if not eligible(pr) or pr["commits"] != 1 or pr["mergeable_state"] != "clean":
        continue
    sha = pr["head"]["sha"]
    if not safe_bump(api(f"commits/{sha}")):
        continue
    runs = api(f"actions/workflows/ci-cd.yml/runs?event=pull_request&head_sha={sha}&per_page=1")
    if not runs["workflow_runs"] or runs["workflow_runs"][0]["conclusion"] != "success":
        continue
    checks = json.loads(subprocess.check_output([
        "gh", "pr", "checks", number, "--repo", repo, "--json", "name,state"]))
    if not required.issubset({c["name"] for c in checks}):
        continue
    if any(c["state"] != "SUCCESS" and
           (c["name"], c["state"]) != ("🚀 Deploy to GitHub Pages", "SKIPPED")
           for c in checks):
        continue
    subprocess.run(["gh", "pr", "merge", number, "--repo", repo,
                    "--match-head-commit", sha, "--squash"], check=True)
    # GITHUB_TOKEN does not trigger push workflows.
    subprocess.run(["gh", "workflow", "run", "ci-cd.yml", "--repo", repo,
                    "--ref", "main"], check=True)
