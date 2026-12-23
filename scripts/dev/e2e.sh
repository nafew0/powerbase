#!/usr/bin/env bash
# The browser tests a developer runs before every release (docs/TESTING.md).
#
#   scripts/dev/e2e.sh                        # everything, on the "alt" stack (553xx)
#   scripts/dev/e2e.sh --stack opus           # on the opus stack (563xx)
#   scripts/dev/e2e.sh --stack opus feed      # only the files whose name contains "feed"
#   scripts/dev/e2e.sh --keep-data feed       # while writing a test: no reset, same builds if --keep-build
#
# It resets that database once, builds the web app as a release would and the API,
# starts both on ports of their own, runs Playwright and stops what it started.
# What comes after the options goes to Playwright (--headed, --debug, -g "name").
#
# Only the two extra local stacks of scripts/dev/alt-supabase.sh can be used. The
# default one (543xx) holds the data people work with, so it is refused.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
say() { printf '\n== %s\n' "$*"; }
die() { printf 'e2e: %s\n' "$*" >&2; exit 1; }

STACK="${ALT_NAME:-alt}"; KEEP_DATA=0; KEEP_BUILD=0
while [[ $# -gt 0 ]]; do
    case "$1" in
        --stack) [[ $# -ge 2 ]] || die "--stack needs a name: alt or opus."; STACK="$2"; shift 2 ;;
        --keep-data) KEEP_DATA=1; shift ;;
        --keep-build) KEEP_BUILD=1; shift ;;
        --help|-h) sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
        *) break ;;
    esac
done

case "$STACK" in
    alt) PREFIX=553; WEB=5185; PASSWORD_WEB=5195; API=3012 ;;
    opus) PREFIX=563; WEB=5184; PASSWORD_WEB=5194; API=3011 ;;
    *) die "The stack must be alt or opus. The default stack (543xx) is never used, because the tests reset their database." ;;
esac
export ALT_NAME="$STACK"
SUPABASE=scripts/dev/alt-supabase.sh
DB_CONTAINER="supabase_db_powerbase-$STACK"
RUN="$ROOT/.e2e"; LOGS="$RUN/logs"
mkdir -p "$LOGS" "$RUN/sessions"

for port in $WEB $PASSWORD_WEB $API; do
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
        die "Port $port is in use. Is another run of these tests still going on the $STACK stack?"
    fi
done

# ---------------------------------------------------------------- what we start, we stop
PIDS=(); STARTED_STACK=0
clean_up() {
    local code=$?
    trap - EXIT INT TERM
    for pid in ${PIDS[@]+"${PIDS[@]}"}; do kill "$pid" 2>/dev/null || true; done
    for pid in ${PIDS[@]+"${PIDS[@]}"}; do wait "$pid" 2>/dev/null || true; done
    if [[ "$STARTED_STACK" == 1 ]]; then say "Stopping the $STACK stack"; "$SUPABASE" stop >"$LOGS/stop.log" 2>&1 || true; fi
    exit "$code"
}
trap clean_up EXIT
trap 'exit 130' INT TERM

# ---------------------------------------------------------------- the stack
if ! docker ps --format '{{.Names}}' | grep -qx "$DB_CONTAINER"; then
    say "Starting the $STACK stack"
    STARTED_STACK=1
    "$SUPABASE" start -x studio,vector,logflare,imgproxy,edge-runtime,supavisor >"$LOGS/start.log" 2>&1 || die "The stack did not start. See $LOGS/start.log"
fi
STATUS="$("$SUPABASE" status -o env 2>/dev/null)"
value() { printf '%s\n' "$STATUS" | sed -n "s/^$1=\"\(.*\)\"$/\1/p" | head -1; }
SUPABASE_URL="$(value API_URL)"
[[ "$SUPABASE_URL" == "http://127.0.0.1:${PREFIX}21" ]] || die "Refusing: ${SUPABASE_URL:-nothing} is not the local $STACK stack."
KEY="$(value PUBLISHABLE_KEY)"; SECRET="$(value SECRET_KEY)"
[[ -n "$KEY" && -n "$SECRET" ]] || die "The stack did not give its keys. Update the Supabase CLI (npm install)."

# The admin's password goes to server/.env when that file belongs to this stack, as after any reset. Otherwise it stays out of it.
ADMIN_ENV="$RUN/admin.env"
if [[ -f server/.env ]] && grep -q "^SUPABASE_URL=[\"']\{0,1\}$SUPABASE_URL" server/.env; then ADMIN_ENV="$ROOT/server/.env"; fi

reset_database() {
    "$SUPABASE" db reset >"$LOGS/reset.log" 2>&1 || { echo "The reset failed. See $LOGS/reset.log" >&2; return 1; }
    ADMIN_EMAIL=admin@example.test ADMIN_ENV_FILE="$ADMIN_ENV" scripts/dev/create-local-admin.sh --alt >"$LOGS/admin.log" 2>&1 \
        || { cat "$LOGS/admin.log" >&2; return 1; }
}

# ---------------------------------------------------------------- the builds
# As a release: production mode, the flags of e2e/release.env, and no .env.local.
build_web() { # name, extra variables
    local name="$1"; shift
    (
        while IFS= read -r variable; do unset "$variable"; done < <(compgen -e | grep '^VITE_' || true)
        set -a; . e2e/release.env; set +a
        exec env "$@" VITE_SUPABASE_URL="$SUPABASE_URL" VITE_SUPABASE_PUBLISHABLE_KEY="$KEY" VITE_API_URL="http://localhost:$API" \
            node node_modules/vite/bin/vite.js build --config e2e/vite.config.ts --outDir "$RUN/$name" --emptyOutDir
    ) >"$LOGS/build-$name.log" 2>&1 || { tail -30 "$LOGS/build-$name.log" >&2; return 1; }
}

SECONDS=0
JOBS=()
if [[ "$KEEP_DATA" == 0 ]]; then say "Resetting the $STACK database"; reset_database & JOBS+=($!); fi
if [[ "$KEEP_BUILD" == 0 || ! -f "$RUN/web/index.html" || ! -f "$RUN/web-password/index.html" || ! -f server/dist/index.js ]]; then
    say "Building the web app and the API"
    build_web web & JOBS+=($!)
    build_web web-password VITE_FEATURE_PASSWORD_AUTH=true & JOBS+=($!)
    (npm run build:server >"$LOGS/build-server.log" 2>&1 || { tail -30 "$LOGS/build-server.log" >&2; exit 1; }) & JOBS+=($!)
    (node node_modules/typescript/bin/tsc --noEmit -p e2e || exit 1) & JOBS+=($!)
fi
failed=0
for job in ${JOBS[@]+"${JOBS[@]}"}; do wait "$job" || failed=1; done
[[ "$failed" == 0 ]] || die "Not ready to test."

# ---------------------------------------------------------------- the servers
serve() { # folder, port
    node node_modules/vite/bin/vite.js preview --config e2e/vite.config.ts --outDir "$RUN/$1" --port "$2" --strictPort >"$LOGS/$1.log" 2>&1 &
    PIDS+=($!)
}
serve web "$WEB"
serve web-password "$PASSWORD_WEB"
# From an empty folder and with these variables only, so nothing in server/.env can reach the API.
mkdir -p "$RUN/api"
(cd "$RUN/api" && exec env -i PATH="$PATH" HOME="$HOME" NODE_ENV=production PORT="$API" DB_PROVIDER=supabase-selfhosted \
    SUPABASE_URL="$SUPABASE_URL" SUPABASE_SECRET_KEY="$SECRET" \
    AWS_REGION="$(value S3_PROTOCOL_REGION)" AWS_S3_BUCKET=uploads AWS_ACCESS_KEY_ID="$(value S3_PROTOCOL_ACCESS_KEY_ID)" \
    AWS_SECRET_ACCESS_KEY="$(value S3_PROTOCOL_ACCESS_KEY_SECRET)" S3_ENDPOINT="$SUPABASE_URL/storage/v1/s3" \
    PUBLIC_API_URL="http://localhost:$API" BACKUP_SECRET_TOKEN="$(openssl rand -hex 24)" \
    SMTP_HOST=127.0.0.1 SMTP_PORT="${PREFIX}25" SMTP_USER=local SMTP_PASS=local SMTP_FROM_EMAIL=noreply@powerbase.local SMTP_FROM_NAME=PowerBase \
    ALLOWED_ORIGINS="http://localhost:$WEB,http://localhost:$PASSWORD_WEB" FRONTEND_URL="http://localhost:$WEB" \
    node "$ROOT/server/dist/index.js") >"$LOGS/api.log" 2>&1 &
PIDS+=($!)

answers() { curl -fsS -o /dev/null --max-time 5 "$1" 2>/dev/null; }
for url in "http://localhost:$WEB/" "http://localhost:$PASSWORD_WEB/" "http://localhost:$API/api/health" "$SUPABASE_URL/auth/v1/health?apikey=$KEY"; do
    for _ in $(seq 60); do answers "$url" && break; sleep 0.5; done
    answers "$url" || die "${url%%\?*} does not answer. See $LOGS"
done
say "Ready after ${SECONDS}s"

# ---------------------------------------------------------------- the tests
secret_of() { sed -n "s/^$1=//p" "$ADMIN_ENV" | tail -1; }
export E2E_STACK="$STACK" E2E_WEB_URL="http://localhost:$WEB" E2E_PASSWORD_WEB_URL="http://localhost:$PASSWORD_WEB" E2E_API_URL="http://localhost:$API"
export E2E_SUPABASE_URL="$SUPABASE_URL" E2E_KEY="$KEY" E2E_SECRET="$SECRET" E2E_DB_CONTAINER="$DB_CONTAINER" E2E_MAIL_URL="http://127.0.0.1:${PREFIX}24" E2E_RUN="$RUN"
LOCAL_ADMIN_EMAIL="$(secret_of LOCAL_ADMIN_EMAIL)"; LOCAL_ADMIN_PASSWORD="$(secret_of LOCAL_ADMIN_PASSWORD)"; export LOCAL_ADMIN_EMAIL LOCAL_ADMIN_PASSWORD
export ROOST_LOCAL_TESTS=true PLAYWRIGHT_BASE_URL="$E2E_PASSWORD_WEB_URL" # for e2e/local-admin.spec.ts
node node_modules/@playwright/test/cli.js test --config playwright.local.config.ts "$@"
