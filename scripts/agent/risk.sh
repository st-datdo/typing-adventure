#!/usr/bin/env bash
set -uo pipefail

if [ "$#" -ne 0 ]; then
  echo "usage: <paths on stdin> | risk.sh" >&2
  exit 2
fi

shopt -s nocasematch

reason_of() {
  local p=$1 r="/$1" b=${1##*/}
  case "$r" in
    /.github/*) echo "github config/workflow"; return ;;
    /.claude/*) echo "agent config"; return ;;
    /.hub/*) echo "hub config"; return ;;
    /scripts/*) echo "repo scripts"; return ;;
    /lefthook.yml) echo "git hooks"; return ;;
    /.gitleaks.toml) echo "secret scan config"; return ;;
    /.mcp.json) echo "agent MCP config"; return ;;
    /tools/agent-board/*) echo "agent board hook adapter"; return ;;
    /.devcontainer/*) echo "devcontainer"; return ;;
    */\(auth\)/*) echo "auth pages"; return ;;
    */auth/*) echo "auth"; return ;;
    */app/api/admin/*|*/app/admin/*) echo "admin area"; return ;;
    */lib/admin-guard.ts) echo "admin guard"; return ;;
    */lib/rate-limit.ts) echo "rate limit"; return ;;
    */lib/security-headers.ts) echo "security headers"; return ;;
    */lib/multiplayer/*) echo "multiplayer/anti-cheat"; return ;;
    */security/*) echo "security"; return ;;
    */migrations/*|*/migration/*|*/db/migrate/*) echo "migration"; return ;;
    */prisma/schema.prisma) echo "prisma schema"; return ;;
    */packages/db/prisma/*) echo "prisma schema/seed/migration"; return ;;
  esac
  case "$b" in
    *auth*.*) echo "auth"; return ;;
    middleware.*) echo "route protection middleware"; return ;;
    server.ts) echo "socket server"; return ;;
    next.config.*) echo "next config (security headers)"; return ;;
    *secret*) echo "secret"; return ;;
    *crypto*.*) echo "crypto"; return ;;
    *.sql) echo "sql"; return ;;
    package.json) echo "package manifest"; return ;;
    pnpm-lock.yaml|package-lock.json|yarn.lock) echo "lockfile"; return ;;
    pom.xml|build.gradle*|requirements*.txt|go.mod|Cargo.toml) echo "dependency manifest"; return ;;
    Dockerfile|docker-compose*.yml) echo "container config"; return ;;
    .env.example|.env|.env.*) echo "env file"; return ;;
    tsconfig*.json|eslint.config.*|.eslintrc*|vitest.config.*|vitest.workspace.*|turbo.json|.prettierrc*|.shellcheckrc)
      echo "lint/build config"; return ;;
  esac
  return 1
}

if ! (exec 3<&0) 2>/dev/null || ! input=$(cat 2>/dev/null); then
  echo "risk=high"
  printf '%s\t%s\n' "-" "cannot read stdin"
  exit 0
fi

risk=standard
lines=()
count=0
while IFS= read -r raw || [ -n "${raw-}" ]; do
  p=${raw%$'\r'}
  p=${p#"${p%%[![:space:]]*}"}
  p=${p%"${p##*[![:space:]]}"}
  [ -n "$p" ] || continue
  count=$((count + 1))
  if [[ "$p" == *[[:cntrl:]]* ]]; then
    risk=high
    lines+=("${p//[[:cntrl:]]/?}"$'\t'"control character in path")
    continue
  fi
  while [[ "$p" == ./* ]]; do p=${p#./}; done
  p=${p#/}
  if [[ "/$p/" == */../* ]]; then
    risk=high
    lines+=("$p"$'\t'"path escapes repo root")
  elif why=$(reason_of "$p"); then
    risk=high
    lines+=("$p"$'\t'"$why")
  fi
done <<< "$input"

if [ "$count" = "0" ]; then
  echo "risk=high"
  printf '%s\t%s\n' "-" "no paths on stdin (diff unreadable or empty)"
  exit 0
fi

echo "risk=$risk"
if [ "${#lines[@]}" -gt 0 ]; then
  printf '%s\n' "${lines[@]}"
fi
