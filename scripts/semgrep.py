"""Run the same Semgrep check locally and in CI, inside the scanner image."""
from collections import defaultdict
import json
import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

# Exercise both positive and negative cases without publishing executable fixtures.
rule = ".semgrep/integrity.yml"
with TemporaryDirectory() as directory:
    fixture = Path(directory) / "integrity.html"
    fixture.write_bytes(Path(".semgrep/integrity.html.txt").read_bytes())
    subprocess.run([
        "semgrep", "--test", "--metrics=off", "--disable-version-check",
        "--config", rule, str(fixture),
    ], check=True)


# Authenticated Registry packs include rules using metavariable-name:module(s),
# unsupported by the pinned Community engine. Reassess if a library is added.
pro_only = {
    "crypto-js": "javascript.crypto-js.cryptojs-weak-algorithm.cryptojs-weak-algorithm",
    "express": "javascript.express.web.cors-default-config-express.cors-default-config-express",
    "koa": "javascript.koa.web.cors-default-config-koa.cors-default-config-koa",
}
packages = json.loads(Path("package-lock.json").read_text())["packages"]
exclusions = []
if os.environ.get("SEMGREP_APP_TOKEN"):
    for library, rule_id in pro_only.items():
        if any(path.endswith("node_modules/" + library) for path in packages):
            sys.exit(f"Review Semgrep Pro compatibility before adding {library}: {rule_id}")
        exclusions.extend(["--exclude-rule", rule_id])

scan = subprocess.run([
    "semgrep", "scan", "--json", "--metrics=off", "--disable-version-check",
    # Large lesson and translation files can exceed the default 5s per rule.
    # Keep a finite limit and fail the check on every reported timeout.
    "--timeout", "30",
    "--config", "p/default", "--config", "p/github-actions",
    *exclusions,
    # Replace the generic link check with a tested rule that understands metadata.
    "--exclude-rule", "html.security.audit.missing-integrity.missing-integrity",
    "--config", rule,
    "--exclude", "node_modules", "--exclude", "test-results", ".",
], stdout=subprocess.PIPE)
if scan.returncode:
    sys.stderr.buffer.write(scan.stdout)
    sys.exit(scan.returncode)

report = json.loads(scan.stdout)
if not report["paths"]["scanned"]:
    sys.exit("Semgrep scanned no files")

groups = defaultdict(list)
for finding in report["results"]:
    key = finding["extra"]["severity"], finding["check_id"]
    groups[key].append(finding)

# ADR-078. A split must not cause a file to silently disappear from coverage.
expected = {Path(name) for name in ("i18n/pt.js", "i18n/en.js", "data/lab/tasks.js", "js/script-parts.js")}
for pattern in ("i18n/pt/*.js", "i18n/en/*.js", "data/lab/tasks/*.js", "js/lab/ui*.js"):
    expected.update(Path(".").glob(pattern))
scanned = {Path(name).resolve() for name in report["paths"]["scanned"]}
missing = sorted(str(file) for file in expected if file.resolve() not in scanned)
if missing:
    print("Semgrep did not scan: " + ", ".join(missing), file=sys.stderr)
print(f"ADR-078: {len(expected)-len(missing)}/{len(expected)} files in Semgrep report.")
failed = bool(report["errors"] or missing)
seen_errors = set()
for error in report["errors"]:
    key = (str(error.get("type")), error.get("rule_id"), error.get("path"))
    if not key[1] or key not in seen_errors:
        print(error["message"], file=sys.stderr)
    seen_errors.add(key)
if failed:
    print(f'Semgrep reported {len(report["errors"])} scan errors.', file=sys.stderr)
for (severity, rule), hits in sorted(groups.items()):
    failed = True
    print(f"{severity} {rule} ({len(hits)})")
    print(hits[0]["extra"]["message"])
    for hit in hits[:10]:
        print(f'  {hit["path"]}:{hit["start"]["line"]}')
    if len(hits) > 10:
        print(f"  ... +{len(hits) - 10}")
timeouts = sum("timeout" in str(error.get("type")).lower() for error in report["errors"])
print(f"Semgrep timeouts: {timeouts}")
sys.exit(int(failed))
