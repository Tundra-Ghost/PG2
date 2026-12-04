#!/usr/bin/env bash
# Posts the commit that just reached main to the Discord #updates channel.
#
# Inputs (env): DISCORD_UPDATES_WEBHOOK (secret), SHA, REPO, GH_TOKEN.
# Set DRY_RUN=1 to print the message instead of posting it.
# Housekeeping commits are skipped: titles starting "Status:", "Docs:" or
# "Balance: partial", and commits that only touch docs/ or test files.
set -euo pipefail

if [ -z "${DISCORD_UPDATES_WEBHOOK:-}" ] && [ -z "${DRY_RUN:-}" ]; then
  echo "No DISCORD_UPDATES_WEBHOOK secret set. Skipping."
  exit 0
fi

message=$(git log -1 --format=%B "$SHA")
title=$(printf '%s\n' "$message" | head -n1)
# A merge commit's first line is "Merge pull request #N from ..."; the PR title is the next line.
if [[ "$title" == "Merge pull request #"* ]]; then
  pr_from_merge=$(printf '%s' "$title" | sed -E 's/^Merge pull request #([0-9]+).*/\1/')
  title=$(printf '%s\n' "$message" | tail -n +2 | grep -m1 -v '^[[:space:]]*$' || true)
fi

case "$title" in
  Status:*|Docs:*|"Balance: partial"*) echo "Housekeeping title. Skipping."; exit 0 ;;
esac

files=$(git diff-tree --no-commit-id --name-only -r -m --first-parent "$SHA")
if [ -n "$files" ] && ! printf '%s\n' "$files" | grep -qvE '^docs/|(\.test|\.spec)\.[a-z]+$|(^|/)(__tests__|tests?)/'; then
  echo "Only docs or test files changed. Skipping."
  exit 0
fi

# The PR: from the API, else from "(#N)" in the title, else from the merge line.
pr=$(gh api "repos/$REPO/commits/$SHA/pulls" --jq '.[0].number // empty' 2>/dev/null || true)
# gh prints an error body on stdout when the call fails; keep only a number.
[[ "$pr" =~ ^[0-9]+$ ]] || pr=""
[ -z "$pr" ] && pr=$(printf '%s' "$title" | grep -oE '\(#[0-9]+\)' | tail -n1 | tr -dc '0-9' || true)
[ -z "$pr" ] && pr=${pr_from_merge:-}

# Drop a trailing "(#N)" so the link is not shown twice.
clean=$(printf '%s' "$title" | sed -E 's/[[:space:]]*\(#[0-9]+\)[[:space:]]*$//')
line="🐦 New in Pigeon Chess: **${clean}**"
[ -n "$pr" ] && line="$line"$'\n'"<https://github.com/$REPO/pull/$pr>"

payload=$(jq -n --arg c "$line" '{username: "Pigeon Chess Updates", content: $c, allowed_mentions: {parse: []}}')

if [ -n "${DRY_RUN:-}" ]; then
  printf '%s\n' "$payload"
  exit 0
fi

code=$(curl -sS --max-time 20 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
  -d "$payload" "$DISCORD_UPDATES_WEBHOOK" || true)
echo "Discord answered $code."
# A Discord hiccup should not turn main red.
case "$code" in 2*) ;; *) echo "::warning::Discord update was not posted (HTTP $code)." ;; esac
