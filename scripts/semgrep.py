"""Run the same Semgrep check locally and in CI, inside the scanner image."""
from collections import defaultdict
import json
import subprocess
import sys

scan = subprocess.run([
    "semgrep", "scan", "--json", "--metrics=off", "--disable-version-check",
    "--config", "p/default", "--config", "p/github-actions",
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

failed = False
for (severity, rule), hits in sorted(groups.items()):
    blocking = severity in {"ERROR", "HIGH", "CRITICAL"}
    failed |= blocking
    print(f"{severity} {rule} ({len(hits)})")
    print(hits[0]["extra"]["message"])
    for hit in hits if blocking else hits[:10]:
        print(f'  {hit["path"]}:{hit["start"]["line"]}')
    if not blocking and len(hits) > 10:
        print(f"  ... +{len(hits) - 10}")
sys.exit(int(failed))
