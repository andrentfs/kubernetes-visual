"""Run the same Semgrep check locally and in CI, inside the scanner image."""
from collections import defaultdict
import json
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


scan = subprocess.run([
    "semgrep", "scan", "--json", "--metrics=off", "--disable-version-check",
    "--config", "p/default", "--config", "p/github-actions",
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

failed = bool(report["errors"])
for error in report["errors"]:
    print(error["message"], file=sys.stderr)
for (severity, rule), hits in sorted(groups.items()):
    failed = True
    print(f"{severity} {rule} ({len(hits)})")
    print(hits[0]["extra"]["message"])
    for hit in hits[:10]:
        print(f'  {hit["path"]}:{hit["start"]["line"]}')
    if len(hits) > 10:
        print(f"  ... +{len(hits) - 10}")
sys.exit(int(failed))
