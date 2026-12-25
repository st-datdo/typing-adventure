#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ] || [ $# -gt 2 ]; then
  echo "usage: check-image.sh <image> [baseline-image]" >&2
  exit 2
fi

image=$1
baseline=${2:-}
min_reduction=${MIN_REDUCTION:-40}
wait_seconds=${WAIT_SECONDS:-90}
id="ta-check-$$-$RANDOM"
network="$id-net"
pg="$id-pg"
web="$id-web"
database_url="postgresql://typing:check@$pg:5432/typing_adventure"
failures=0

cleanup() {
  docker ps -aq --filter "label=check-image=$id" | while read -r container; do
    docker rm -fv "$container" >/dev/null 2>&1 || true
  done
  docker network rm "$network" >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

pass() { echo "ok    $1"; }
fail() {
  echo "FAIL  $1" >&2
  failures=$((failures + 1))
}
expect_eq() {
  if [ "$2" = "$3" ]; then
    pass "$1: $2"
  else
    fail "$1: got '$2', want '$3'"
  fi
}
run() { docker run --rm --label "check-image=$id" "$@"; }
in_db_package() {
  run --network "$network" --workdir /app/packages/db -e "DATABASE_URL=$database_url" "$image" "$@"
}
query() {
  docker exec "$pg" psql -h 127.0.0.1 -U typing -d typing_adventure -tAc "$1"
}

docker image inspect "$image" >/dev/null
[ -z "$baseline" ] || docker image inspect "$baseline" >/dev/null

echo "== config"
expect_eq "Cmd" "$(docker image inspect -f '{{json .Config.Cmd}}' "$image")" '["node","--import","tsx","server.ts"]'
expect_eq "User" "$(docker image inspect -f '{{.Config.User}}' "$image")" node
expect_eq "WorkingDir" "$(docker image inspect -f '{{.Config.WorkingDir}}' "$image")" /app/apps/web
expect_eq "id -un" "$(run "$image" id -un || true)" node

echo "== content"
if unwanted=$(run -i --user root --entrypoint sh "$image" -s <<'SH'
set -eu
packages=$(ls /app/node_modules/.pnpm)
printf '%s\n' "$packages" | grep -E '^(@playwright\+test@|playwright@|playwright-core@|eslint@|vitest@|@stryker-mutator\+)' || true
for path in /app/apps/web/e2e /app/apps/web/.next/cache /app/apps/web/.next/standalone; do
  if [ -e "$path" ]; then echo "$path"; fi
done
find /app/apps/web/src /app/packages/*/src -type d -name __tests__
SH
); then
  if [ -z "$unwanted" ]; then
    pass "no dev packages, tests or build cache"
  else
    fail "unwanted content:"
    printf '%s\n' "$unwanted" | head -n 20 >&2
  fi
else
  fail "cannot list image content"
fi

echo "== database"
docker network create --label "check-image=$id" "$network" >/dev/null
docker run -d --name "$pg" --label "check-image=$id" --network "$network" \
  -e POSTGRES_DB=typing_adventure -e POSTGRES_USER=typing -e POSTGRES_PASSWORD=check \
  postgres:16-alpine >/dev/null
db_ready=false
for ((i = 0; i < wait_seconds; i++)); do
  if docker exec "$pg" pg_isready -h 127.0.0.1 -U typing -d typing_adventure >/dev/null 2>&1; then
    db_ready=true
    break
  fi
  sleep 1
done
if [ "$db_ready" = true ]; then
  if in_db_package node_modules/.bin/prisma migrate deploy; then
    pass "prisma migrate deploy"
    wanted=$(in_db_package sh -c 'ls -d prisma/migrations/*/ | wc -l' | tr -d '[:space:]' || true)
    applied=$(query 'SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL' || true)
    if [ "${wanted:-0}" -gt 0 ]; then
      expect_eq "applied migrations" "$applied" "$wanted"
    else
      fail "no migrations in image"
    fi
  else
    fail "prisma migrate deploy"
  fi
  for attempt in 1 2; do
    if in_db_package node_modules/.bin/tsx prisma/seed.ts; then
      pass "seed run $attempt"
    else
      fail "seed run $attempt"
    fi
  done
  packs=$(query 'SELECT count(*) FROM "WordPack"' || true)
  if [ "${packs:-0}" -gt 0 ]; then
    pass "seeded word packs: $packs"
  else
    fail "seed left no word packs"
  fi
else
  fail "postgres did not become ready"
fi

echo "== web"
if docker run -d --name "$web" --label "check-image=$id" --network "$network" \
  --memory 640m -p 127.0.0.1::3000 \
  -e "DATABASE_URL=$database_url" \
  -e NODE_OPTIONS=--max-old-space-size=384 \
  -e AUTH_SECRET=check-image-not-a-secret \
  -e AUTH_TRUST_HOST=true \
  "$image" >/dev/null; then
  address=$(docker port "$web" 3000/tcp 2>/dev/null | head -n 1 || true)
  status=000
  for ((i = 0; i < wait_seconds; i++)); do
    status=$(curl -s --noproxy '*' -m 10 -o /dev/null -w '%{http_code}' "http://$address/" || true)
    [ "$status" != 200 ] || break
    [ "$(docker inspect -f '{{.State.Running}}' "$web")" = true ] || break
    sleep 1
  done
  expect_eq "GET /" "$status" 200
  handshake=$(curl -s --noproxy '*' -m 10 "http://$address/socket.io/?EIO=4&transport=polling" || true)
  expect_eq "Socket.IO polling" "${handshake:0:2}" '0{'
  status=$(curl -s --noproxy '*' -m 10 -o /dev/null -w '%{http_code}' "http://$address/api/wordpacks" || true)
  expect_eq "GET /api/wordpacks" "$status" 200
  expect_eq "container running" "$(docker inspect -f '{{.State.Running}}' "$web")" true
  expect_eq "out of memory" "$(docker inspect -f '{{.State.OOMKilled}}' "$web")" false
  logs=$(docker logs "$web" 2>&1 || true)
  if grep -qiE 'installing (typescript|dependencies|devDependencies)|failed to install|cannot find (module|package)|module_not_found' <<<"$logs"; then
    fail "web log shows a missing module or a package install"
  else
    pass "web log has no missing module or package install"
  fi
  if [ "$failures" -gt 0 ]; then
    printf '%s\n' "$logs" | tail -n 40 >&2
  fi
else
  fail "web container did not start"
fi

echo "== size"
size=$(docker image inspect -f '{{.Size}}' "$image")
echo "$image: $size bytes"
if [ -n "$baseline" ]; then
  baseline_size=$(docker image inspect -f '{{.Size}}' "$baseline")
  echo "$baseline: $baseline_size bytes"
  reduction=$(((baseline_size - size) * 100 / baseline_size))
  if [ "$reduction" -ge "$min_reduction" ]; then
    pass "size reduced by $reduction%"
  else
    fail "size reduced by $reduction%, want at least $min_reduction%"
  fi
fi

if [ "$failures" -gt 0 ]; then
  echo "check-image: $failures check(s) failed for $image" >&2
  exit 1
fi
echo "check-image: all checks passed for $image"
