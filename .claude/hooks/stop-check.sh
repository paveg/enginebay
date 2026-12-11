#!/usr/bin/env bash
set -uo pipefail

# stop_hook_active: this hook already blocked once, so let the agent stop instead of looping.
# https://code.claude.com/docs/en/hooks
if grep -q '"stop_hook_active": *true'; then
  exit 0
fi
cd "$(git rev-parse --show-toplevel)" || exit 0

paths=('*.ts' '*.tsx' '*.css' '*.sh' '*.yml' '*.toml' '*.tf' '*.env' '*.md' 'package.json')
state=$( {
  git rev-parse HEAD 2>/dev/null
  git diff HEAD -- "${paths[@]}" 2>/dev/null
  git ls-files --others --exclude-standard -z -- "${paths[@]}" | xargs -0 -r tail -n +1 --
} | git hash-object --stdin)
passed="$(git rev-parse --git-path stop-check-passed)"
[ "$(cat "$passed" 2>/dev/null)" = "$state" ] && exit 0

if ! output=$(bun run check 2>&1 && bun run test 2>&1); then
  printf 'bun run check / bun run test failed:\n%s\n' "$(printf '%s' "$output" | tail -40)" >&2
  exit 2
fi

if command -v similarity-ts >/dev/null && ! output=$(bun run similarity 2>&1); then
  printf 'bun run similarity found near-duplicate code; merge it:\n%s\n' "$(printf '%s' "$output" | tail -40)" >&2
  exit 2
fi

printf '%s\n' "$state" > "$passed"
