#!/usr/bin/env bash
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
risk="$here/risk.sh"
fmap="$here/feature-map.sh"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/risk.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
tab=$'\t'
bt=$'\x60'

pass=0
fail=0

ok() {
  echo "PASS $1"
  pass=$((pass + 1))
}

ko() {
  echo "FAIL $1"
  fail=$((fail + 1))
}

expect_risk() {
  local name=$1 input=$2 want out rc
  shift 2
  want=$(printf '%s\n' "$@")
  out=$(printf '%b' "$input" | bash "$risk" 2>&1)
  rc=$?
  if [ "$rc" = "0" ] && [ "$out" = "$want" ]; then
    ok "$name -> ${want%%$'\n'*}"
  else
    ko "$name: exit $rc, expected:"
    printf '%s\n' "$want" | sed 's/^/    /'
    echo "  got:"
    printf '%s\n' "$out" | sed 's/^/    /'
  fi
}

pr10='docs/ai-levelup/learner/L07-parallel/task-A.md\nspecs/RG/spec.md\ntyping-adventure/apps/web/src/app/api/auth/register/__tests__/register-limit.test.ts\ntyping-adventure/apps/web/src/app/api/auth/register/route.ts\ntyping-adventure/apps/web/src/lib/__tests__/rate-limit.test.ts\ntyping-adventure/apps/web/src/lib/rate-limit.ts\n'
pr11='docs/ai-levelup/learner/L07-parallel/task-B.md\nspecs/WM/spec.md\nspecs/WP/spec.md\ntyping-adventure/packages/game-engine/src/__tests__/moderation-v3.test.ts\ntyping-adventure/packages/game-engine/src/moderation.ts\n'
expect_risk "plain file" "typing-adventure/packages/game-engine/src/scoring.ts\n" "risk=standard"
expect_risk "workflow file" ".github/workflows/x.yml\n" "risk=high" ".github/workflows/x.yml${tab}github config/workflow"
expect_risk "auth dir" "src/auth/login.ts\n" "risk=high" "src/auth/login.ts${tab}auth"
expect_risk "migration file" "typing-adventure/packages/db/prisma/migrations/20261030_x/migration.sql\n" \
  "risk=high" "typing-adventure/packages/db/prisma/migrations/20261030_x/migration.sql${tab}migration"
expect_risk "nested package.json" "typing-adventure/apps/web/package.json\n" "risk=high" "typing-adventure/apps/web/package.json${tab}package manifest"
expect_risk "empty stdin fails closed" "" "risk=high" "-${tab}no paths on stdin (diff unreadable or empty)"
expect_risk "blank-only stdin fails closed" "\n  \n\r\n" "risk=high" "-${tab}no paths on stdin (diff unreadable or empty)"
expect_risk "path with .. fails closed" "docs/../README.md\n../etc/passwd\ndocs/..\n" \
  "risk=high" "docs/../README.md${tab}path escapes repo root" "../etc/passwd${tab}path escapes repo root" "docs/..${tab}path escapes repo root"
expect_risk "mixed files: only high ones listed" \
  "docs/readme.md\n.github/workflows/ci.yml\ntyping-adventure/packages/game-engine/src/combo.ts\ntyping-adventure/apps/web/src/lib/auth.ts\ntyping-adventure/pnpm-lock.yaml\n" \
  "risk=high" ".github/workflows/ci.yml${tab}github config/workflow" "typing-adventure/apps/web/src/lib/auth.ts${tab}auth" "typing-adventure/pnpm-lock.yaml${tab}lockfile"
expect_risk "PR #10 file list (auth register + rate limit)" "$pr10" "risk=high" \
  "typing-adventure/apps/web/src/app/api/auth/register/__tests__/register-limit.test.ts${tab}auth" \
  "typing-adventure/apps/web/src/app/api/auth/register/route.ts${tab}auth" \
  "typing-adventure/apps/web/src/lib/rate-limit.ts${tab}rate limit"
expect_risk "PR #11 file list (game-engine only)" "$pr11" "risk=standard"
expect_risk "control character fails closed" "docs/a\033[2Jb.md\n" "risk=high" "docs/a?[2Jb.md${tab}control character in path"
expect_risk "tab inside path fails closed" "docs/a\tb.md\n" "risk=high" "docs/a?b.md${tab}control character in path"

out=$(bash "$risk" <&- 2>/dev/null)
rc=$?
if [ "$rc" = "0" ] && [ "$out" = "risk=high"$'\n'"-${tab}cannot read stdin" ]; then ok "closed stdin fails closed -> risk=high"; else ko "closed stdin: exit $rc '$out'"; fi

while IFS='|' read -r path why; do
  expect_risk "high path $path" "docs/readme.md\n$path\n" "risk=high" "$path${tab}$why"
done <<'EOF'
.github/ISSUE_TEMPLATE/agent-task.yml|github config/workflow
.claude/agents/reviewer-spec.md|agent config
.claude/rules/game-engine.md|agent config
.hub/services.compose.yml|hub config
scripts/agent/ready-gate.sh|repo scripts
lefthook.yml|git hooks
.gitleaks.toml|secret scan config
.mcp.json|agent MCP config
tools/agent-board/hook-adapter.mjs|agent board hook adapter
.devcontainer/init-db/01.sql|devcontainer
typing-adventure/apps/web/src/app/(auth)/login/page.tsx|auth pages
typing-adventure/apps/web/src/app/api/auth/[...nextauth]/route.ts|auth
typing-adventure/apps/web/src/lib/auth-helpers.ts|auth
typing-adventure/apps/web/src/components/AuthButton.tsx|auth
typing-adventure/apps/web/src/app/admin/dashboard/page.tsx|admin area
typing-adventure/apps/web/src/app/api/admin/stats/route.ts|admin area
typing-adventure/apps/web/src/lib/admin-guard.ts|admin guard
typing-adventure/apps/web/src/lib/rate-limit.ts|rate limit
typing-adventure/apps/web/src/lib/security-headers.ts|security headers
typing-adventure/apps/web/src/lib/multiplayer/anti-cheat.ts|multiplayer/anti-cheat
src/security/policy.ts|security
typing-adventure/apps/web/src/middleware.ts|route protection middleware
typing-adventure/apps/web/server.ts|socket server
typing-adventure/apps/web/next.config.ts|next config (security headers)
config/client_secret.json|secret
src/lib/crypto-utils.ts|crypto
db/migration/V1__init.java|migration
db/migrate/001_init.rb|migration
data/fix.sql|sql
typing-adventure/packages/db/prisma/schema.prisma|prisma schema
typing-adventure/packages/db/prisma/seed.ts|prisma schema/seed/migration
package.json|package manifest
web/package-lock.json|lockfile
web/yarn.lock|lockfile
api/pom.xml|dependency manifest
api/build.gradle.kts|dependency manifest
py/requirements-dev.txt|dependency manifest
svc/go.mod|dependency manifest
rs/Cargo.toml|dependency manifest
typing-adventure/Dockerfile|container config
typing-adventure/docker-compose.yml|container config
.devcontainer/docker-compose.devcontainer.yml|devcontainer
typing-adventure/.env.example|env file
typing-adventure/apps/web/.env.local|env file
typing-adventure/apps/web/tsconfig.json|lint/build config
typing-adventure/apps/web/eslint.config.mjs|lint/build config
typing-adventure/turbo.json|lint/build config
EOF

expect_risk "near-miss paths stay standard" \
  "typing-adventure/apps/web/src/app/api/authors/route.ts\ntyping-adventure/apps/web/scripts/voice-clips.ts\ntyping-adventure/apps/web/src/lib/rate-limit-store.ts\ndocs/scripts/notes.md\ndocs/plans/L03-security-headers.md\npackage.json.bak\nmy-migrations.md\n" \
  "risk=standard"
expect_risk "case variants on case-insensitive FS" ".GitHub/workflows/ci.yml\nTyping-Adventure/apps/web/src/Middleware.ts\n" \
  "risk=high" ".GitHub/workflows/ci.yml${tab}github config/workflow" "Typing-Adventure/apps/web/src/Middleware.ts${tab}route protection middleware"
expect_risk "./ prefix, CRLF, blank lines, no trailing newline" "\r\n./.claude/hooks/guard-bash.sh\r\n\n  docs/a.md  \ndocs/b.md" \
  "risk=high" ".claude/hooks/guard-bash.sh${tab}agent config"

out=$(printf 'a\n' | bash "$risk" extra 2>&1)
rc=$?
if [ "$rc" = "2" ] && grep -q usage <<< "$out"; then ok "argument given: exit 2"; else ko "argument given: got exit $rc '$out'"; fi

mkdir -p "$tmp/bin"
cat > "$tmp/bin/gh" <<'EOF'
#!/usr/bin/env bash
d=${GH_STUB_DIR:?}
case "$1 $2" in
  "pr view") cat "$d/view.json" ;;
  "pr diff") cat "$d/diff.patch" ;;
  api\ *)
    case "$2" in
      */pulls/*/files) cat "$d/files.json" ;;
      */contents/*)
        p=${2#*/contents/}
        p=${p%%\?*}
        f="$d/contents/$(printf '%s' "$p" | tr '/' '_')"
        [ -f "$f" ] || { echo '{"message":"Not Found"}'; exit 1; }
        printf '{"content":"%s"}' "$(base64 < "$f" | tr -d '\n')"
        ;;
      *) exit 1 ;;
    esac
    ;;
  *) exit 1 ;;
esac
EOF
chmod +x "$tmp/bin/gh"

fm_case() {
  local d="$tmp/$1"
  mkdir -p "$d/contents"
  printf '%s' "$d"
}

view_json() {
  printf '{"number":5,"headRefOid":"0000000000000000000000000000000000000abc","statusCheckRollup":%s}\n' "$2" > "$1/view.json"
}

files_json() {
  local d=$1 sep="" out="["
  shift
  for pair in "$@"; do
    out="$out$sep{\"status\":\"${pair%%=*}\",\"filename\":\"${pair#*=}\"}"
    sep=","
  done
  printf '%s]\n' "$out" > "$d/files.json"
}

spec_zz() {
  cat <<EOF
# ZZ · test spec

Trạng thái: approved (issue #4)

| ID | EARS | Test |
|---|---|---|
| ZZ-01 | WHEN a THE SYSTEM SHALL b | ${bt}x.test.ts${bt} |
| ZZ-02 | IF c THEN THE SYSTEM SHALL d | ${bt}x.test.ts${bt} |

File dự kiến: ${bt}typing-adventure/packages/game-engine/src/zz.ts${bt} (thêm). Test: ${bt}typing-adventure/packages/game-engine/src/__tests__/zz.test.ts${bt} (thêm)

## Ngoài phạm vi
- ${bt}typing-adventure/apps/web/src/lib/auth.ts${bt}
EOF
}

expect_fm() {
  local name=$1 dir=$2 want=$3 out rc
  out=$(cd "$tmp" && GH_STUB_DIR="$dir" PATH="$tmp/bin:$PATH" bash "$fmap" 5 2>&1)
  rc=$?
  if [ "$rc" = "0" ] && [ "$out" = "$want" ]; then
    ok "feature-map $name: $out"
  else
    ko "feature-map $name: expected '$want', got exit $rc '$out'"
  fi
}

d=$(fm_case fm-clean)
spec_zz > "$d/contents/specs_ZZ_spec.md"
view_json "$d" '[{"name":"checks","status":"COMPLETED","conclusion":"SUCCESS"},{"name":"guard","status":"COMPLETED","conclusion":"SUCCESS"},{"name":"checks","status":"COMPLETED","conclusion":"SKIPPED"}]'
files_json "$d" added=specs/ZZ/spec.md added=typing-adventure/packages/game-engine/src/zz.ts added=typing-adventure/packages/game-engine/src/__tests__/zz.test.ts added=docs/ai-levelup/learner/L08-autonomous/issue-4.md
cat > "$d/diff.patch" <<'EOF'
diff --git a/typing-adventure/packages/game-engine/src/__tests__/zz.test.ts b/typing-adventure/packages/game-engine/src/__tests__/zz.test.ts
+++ b/typing-adventure/packages/game-engine/src/__tests__/zz.test.ts
@@ -0,0 +1,2 @@
+it('ZZ-01: a', () => {})
+it('ZZ-02: c', () => {})
EOF
expect_fm "all IDs cited, no deviation" "$d" "| #5 | specs/ZZ/spec.md | 2/2 | standard | checks:success, guard:success |  |"

d=$(fm_case fm-drift)
spec_zz > "$d/contents/specs_ZZ_spec.md"
view_json "$d" '[{"name":"checks","status":"COMPLETED","conclusion":"SUCCESS"},{"name":"checks","status":"COMPLETED","conclusion":"FAILURE"},{"name":"guard","status":"IN_PROGRESS","conclusion":null}]'
files_json "$d" modified=specs/WP/spec.md added=specs/ZZ/spec.md added=typing-adventure/packages/game-engine/src/zz.ts added=typing-adventure/packages/game-engine/src/__tests__/zz.test.ts modified=.github/workflows/ci.yml modified=typing-adventure/apps/web/src/lib/auth.ts
cat > "$d/diff.patch" <<'EOF'
+++ b/typing-adventure/packages/game-engine/src/zz.ts
+export const note = 'ZZ-02'
+++ b/typing-adventure/packages/game-engine/src/__tests__/zz.test.ts
+it('ZZ-01: a', () => {})
 it('ZZ-02: context line is not an added line', () => {})
EOF
expect_fm "uncited ID, out-of-scope files, failing and pending checks" "$d" \
  "| #5 | specs/ZZ/spec.md | 1/2 | high | checks:failure, guard:pending | ${bt}.github/workflows/ci.yml${bt}, ${bt}typing-adventure/apps/web/src/lib/auth.ts${bt} |"

d=$(fm_case fm-plan)
cat > "$d/contents/docs_plans_rule-await.md" <<EOF
# Plan: rule

Trạng thái: approved (issue #6)

## File thay đổi (dự đoán)
- ${bt}.claude/rules/game-engine.md${bt} (sửa)
- ${bt}typing-adventure/packages/game-engine/src/__tests__/little-content.test.ts${bt} (thêm)

## Verify
- ${bt}README.md${bt}
EOF
view_json "$d" '[]'
files_json "$d" added=docs/plans/rule-await.md modified=.claude/rules/game-engine.md added=typing-adventure/packages/game-engine/src/__tests__/little-content.test.ts modified=README.md
printf '+++ b/x\n+y\n' > "$d/diff.patch"
expect_fm "chore plan: criteria n/a, file outside plan list" "$d" "| #5 | docs/plans/rule-await.md | n/a | high | no checks | ${bt}README.md${bt} |"

d=$(fm_case fm-sigpipe)
spec_zz > "$d/contents/specs_ZZ_spec.md"
view_json "$d" '[{"name":"checks","status":"COMPLETED","conclusion":"SUCCESS"}]'
many=(added=specs/ZZ/spec.md added=typing-adventure/packages/game-engine/src/zz.ts added=typing-adventure/packages/game-engine/src/__tests__/zz.test.ts)
for i in $(seq 1 3000); do
  many+=("added=docs/ai-levelup/learner/L08-autonomous/many/notes-$i-padding-padding-padding.md")
done
files_json "$d" "${many[@]}"
printf '+++ b/typing-adventure/packages/game-engine/src/__tests__/zz.test.ts\n+ZZ-01 ZZ-02\n' > "$d/diff.patch"
out=$( (trap '' PIPE; cd "$tmp" && GH_STUB_DIR="$d" PATH="$tmp/bin:$PATH" bash "$fmap" 5) 2>"$tmp/sigpipe.err")
rc=$?
want="| #5 | specs/ZZ/spec.md | 2/2 | standard | checks:success |  |"
if [ "$rc" = "0" ] && [ "$out" = "$want" ] && [ ! -s "$tmp/sigpipe.err" ]; then
  ok "feature-map with SIGPIPE ignored and 3003 files: no broken pipe on stderr"
else
  ko "feature-map with SIGPIPE ignored: exit $rc '$out' stderr: $(sed -n '1,3p' "$tmp/sigpipe.err")"
fi

d=$(fm_case fm-gh-down)
out=$(cd "$tmp" && GH_STUB_DIR="$d" PATH="$tmp/bin:$PATH" bash "$fmap" 5 2>&1)
rc=$?
if [ "$rc" = "1" ] && grep -q "cannot read PR #5" <<< "$out"; then ok "feature-map gh failure: exit 1"; else ko "feature-map gh failure: got exit $rc '$out'"; fi

out=$(bash "$fmap" 'x; rm -rf /' 2>&1)
rc=$?
if [ "$rc" = "2" ]; then ok "feature-map bad PR number: exit 2"; else ko "feature-map bad PR number: got exit $rc '$out'"; fi

echo "---"
echo "cases: $((pass + fail)), passed: $pass, failed: $fail"
[ "$fail" = "0" ]
