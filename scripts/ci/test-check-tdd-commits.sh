#!/usr/bin/env bash
set -uo pipefail

check="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)/check-tdd-commits.sh"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/tddtest.XXXXXX")
trap 'rm -rf "$tmp"' EXIT

g() { git -c user.name=t -c user.email=t@example.invalid -c commit.gpgsign=false -c core.excludesFile=/dev/null -c init.defaultBranch=main "$@"; }
put() { mkdir -p "$(dirname "$1")" && printf '%s\n' "$2" > "$1"; }
commit() { g add -A && g commit -qm "$1"; }

n=0
base=
new_repo() {
  n=$((n + 1))
  local dir="$tmp/case$n"
  mkdir -p "$dir" && cd "$dir" || exit 1
  g init -q
  put apps/web/src/lib/a.ts 'export const a = 1'
  put apps/web/src/lib/__tests__/a.test.ts 'it("x", () => {})'
  put apps/web/e2e/x.spec.ts 'test("y", () => {})'
  put packages/game-engine/src/b.ts 'export const b = 1'
  put packages/game-engine/vitest.config.ts 'export default {}'
  commit base
  base=$(git rev-parse HEAD)
}

pass=0
fail=0
expect() {
  local name=$1 want=$2 head=${3:-HEAD} rc out
  out=$(bash "$check" "$base" "$head" 2>&1)
  rc=$?
  if [ "$rc" = "$want" ]; then
    echo "PASS $name (exit $rc)"
    pass=$((pass + 1))
  else
    echo "FAIL $name: expected $want, got $rc"
    printf '%s\n' "$out" | sed 's/^/    /'
    fail=$((fail + 1))
  fi
}

new_repo; put apps/web/src/lib/a.ts 'export const a = 2'; commit "feat: change source only"
expect "feat: only source" 0

new_repo; put apps/web/src/lib/__tests__/a.test.ts 'it("x2", () => {})'; put apps/web/src/lib/a.ts 'export const a = 2'; commit "feat: edit test with code"
expect "feat: touches __tests__" 1

new_repo; put apps/web/e2e/x.spec.ts 'test("y2", () => {})'; commit "feat(web): tweak e2e"
expect "feat(web): touches e2e/x.spec.ts" 1

new_repo; put apps/web/src/lib/__tests__/a.test.ts 'it("x3", () => {})'; commit "test(web): RL-01 red"
expect "test: touches test" 0

new_repo; put apps/web/src/lib/__tests__/a.test.ts 'it("x4", () => {})'; put apps/web/src/lib/a.ts 'export const a = 4'; commit "fix(web): bug with regression test"
expect "fix: touches test and source" 0

new_repo
g checkout -q -b side; put apps/web/src/lib/__tests__/m.test.ts 'it("m", () => {})'; commit "test: side"
g checkout -q main; put apps/web/src/lib/a.ts 'export const a = 9'; commit "chore: main side"
g -c core.editor=true merge -q --no-ff -m "feat: merge side with tests" side
expect "merge commit with feat: subject is skipped" 0

new_repo; put packages/game-engine/vitest.config.ts 'export default { test: {} }'; commit "feat(engine)!: loosen vitest config"
expect "feat!: touches vitest.config.ts" 1

new_repo; put packages/game-engine/src/__snapshots__/b.test.ts.snap 'exports[x] = 1;'; commit "feat(engine): update snapshot"
expect "feat: touches __snapshots__" 1

new_repo; put packages/game-engine/src/c.test.ts 'it("c", () => {})'; commit "test(engine): WP-01 red"; put packages/game-engine/src/c.ts 'export const c = 1'; commit "feat(engine): WP-01 green"
expect "test: then feat: in order" 0

new_repo; put apps/web/src/lib/a.ts 'export const a = 5'; commit "featuring: not a feat type"; put apps/web/src/lib/__tests__/n.test.ts 'x'; commit "docs: feat: in subject body only"
expect "subjects that only look like feat" 0

new_repo
expect "unknown ref" 2 no-such-ref

echo "---"
echo "cases: $((pass + fail)), passed: $pass, failed: $fail"
[ "$fail" = "0" ]
