#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=build/pages
# Never reuse old files or follow a symlink into the checkout.
mkdir -p build
mkdir "$out"
cp -R index.html favicon.svg robots.txt sitemap.xml assets css data i18n js licao incidente en "$out/"
node scripts/review-my.mjs --pages
if find "$out" -type l -print -quit | grep -q .; then
  echo "Symlinks are not allowed in the Pages artifact" >&2
  exit 1
fi
while IFS= read -r -d '' page; do
  grep -Fq 'http-equiv="Content-Security-Policy"' "$page" || { echo "Missing CSP: $page" >&2; exit 1; }
done < <(find "$out" -name '*.html' -print0)
