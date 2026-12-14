#!/usr/bin/env bash
# Print NUL-separated repository paths. An empty stream selects the entire suite.
set -euo pipefail
if [[ -n ${PUSH_HEAD:-} ]]; then
  # Running a different checkout cannot validate another branch's push.
  [[ $(git rev-parse HEAD) == "$PUSH_HEAD" ]] || exit 0
  base=${PUSH_BASE:-}
  [[ -n $base ]] && git cat-file -e "$base^{commit}" 2>/dev/null || exit 0
elif [[ -n ${BASE:-} ]]; then
  base=$(git merge-base "$BASE" HEAD)
elif [[ -n $(git status --porcelain --untracked-files=normal) ]]; then
  base=HEAD
else
  base=$(git merge-base HEAD origin/main 2>/dev/null) || exit 0
fi
# Include staged, unstaged, untracked, deleted and both sides of moved files.
if [[ -n ${PUSH_HEAD:-} ]]; then
  git diff --no-renames --name-only -z "$base" "$PUSH_HEAD" --
fi
git diff --no-renames --name-only -z "$base" --
git ls-files --others --exclude-standard -z
