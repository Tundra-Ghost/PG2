#!/bin/bash
# Resumable 2v1 balance rerun, split over 4 parallel lanes (one per core).
# Usage, from the repo root (after pnpm install):
#   bash packages/game-core/scripts/twoVsOne-lanes.sh <out.jsonl> <card,card,...> [baseline]
# Each card runs 100 games drafted by Friend A, then 100 drafted by the bot
# (seeds 1 to 100, both sides 2 deep, the live start). LANES_SEED=101 starts
# at seed 101 instead (seeds 101 to 200). "baseline" also runs
# the 200-game no-card row. Finished cards are marked in <out>.work/, so
# running the same command again after a restart skips them. When every lane
# is done, all rows are written to <out.jsonl>.
set -u
OUT=$(realpath -m "$1"); CARDS=$2; BASE=${3:-}
W="$OUT.work"; mkdir -p "$W"
cd "$(dirname "$0")/.."
IFS=, read -ra IDS <<< "$CARDS"
lane() {
  local g=$1; shift
  if [ "$g" = 0 ] && [ "$BASE" = baseline ] && [ ! -f "$W/done-baseline" ]; then
    BALANCE_CARDS=none BALANCE_GAMES=${LANES_BASE_GAMES:-200} BALANCE_SEED=${LANES_SEED:-1} BALANCE_ROWS="$W/rows-baseline.jsonl" BALANCE_OUT="$W/out$g.md" \
      npx vitest run --config vitest.balance2v1.config.ts >> "$W/log$g.txt" 2>&1 && touch "$W/done-baseline"
  fi
  for id in "$@"; do
    [ -f "$W/done-$id" ] && continue
    rm -f "$W/rows-$id.jsonl"
    BALANCE_CARDS=$id BALANCE_BASELINE=0 BALANCE_SIDES=both BALANCE_GAMES=${LANES_GAMES:-100} BALANCE_SEED=${LANES_SEED:-1} \
      BALANCE_ROWS="$W/rows-$id.jsonl" BALANCE_OUT="$W/out$g.md" \
      npx vitest run --config vitest.balance2v1.config.ts >> "$W/log$g.txt" 2>&1 && touch "$W/done-$id"
    echo "$(date -u +%H:%M) lane $g: $id $([ -f "$W/done-$id" ] && echo done || echo FAILED)"
  done
}
for g in 0 1 2 3; do
  L=(); for i in "${!IDS[@]}"; do [ $((i % 4)) -eq "$g" ] && L+=("${IDS[$i]}"); done
  lane "$g" "${L[@]}" &
done
wait
missing=0
for id in "${IDS[@]}"; do [ -f "$W/done-$id" ] || { echo "not finished: $id"; missing=1; }; done
cat "$W"/rows-*.jsonl > "$OUT"
echo "wrote $(wc -l < "$OUT") rows to $OUT"
exit $missing
