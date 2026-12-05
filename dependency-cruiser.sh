#!/bin/bash
set -euo pipefail
shopt -s nullglob            # empty globs expand to nothing, not the literal pattern
rm -rf graphs logs
mkdir -p graphs logs

BASE=(--config .dependency-cruiser.js --include-only "^src")
TESTS='[.]test[.]tsx?$'
failed=0
pids=(); labels=()

# render <label> <focus> <collapse> <exclude>
render() {
  local label=$1 focus=$2 collapse=$3 exclude=$4
  npx depcruise src "${BASE[@]}" --exclude "$exclude" \
    --focus "$focus" --collapse "$collapse" --output-type dot \
    2> "logs/$label.err" \
    | node render-dot.mjs > "graphs/$label.svg" 2>> "logs/$label.err"
}

drain() {
  local i
  for i in "${!pids[@]}"; do
    wait "${pids[i]}" || { echo "FAILED: ${labels[i]} (see logs/${labels[i]}.err)" >&2; failed=1; }
  done
  pids=(); labels=()
}

launch() {                   # launch <label> <args for render...>
  local label=$1
  render "$@" &
  pids+=("$!"); labels+=("$label")
  if ((${#pids[@]} >= 5)); then drain; fi
}

# 1. Architecture
npx depcruise src "${BASE[@]}" --exclude "src/(shared)/|$TESTS" --output-type archi \
  | node render-dot.mjs > graphs/architecture.svg || failed=1

# 2. One graph per top-level folder
for dir in src/*/; do
  name=$(basename "$dir"); [ "$name" = shared ] && continue
  launch "folder-$name" "^src/$name/" "^src/(?!$name/)[^/]+" "src/(shared)/|$TESTS"
done
drain

# 3. One graph per shared class
for dir in src/shared/classes/*/; do
  name=$(basename "$dir")
  launch "shared-classes-$name" "^src/shared/classes/$name/" \
    "^src/(?!shared/)[^/]+|^src/shared/(?!classes/)[^/]+|^src/shared/classes/(?!$name/)[^/]+" "$TESTS"
done
drain

# 4. One graph per shared folder
for dir in src/shared/*/; do
  name=$(basename "$dir")
  launch "shared-$name" "^src/shared/$name/" \
    "^src/(?!shared/)[^/]+|^src/shared/(?!$name/)[^/]+" "$TESTS"
done
drain

# 5. Full graph
npx depcruise src "${BASE[@]}" --exclude "$TESTS" --output-type dot \
  | node render-dot.mjs > graphs/full.svg || failed=1

exit "$failed"