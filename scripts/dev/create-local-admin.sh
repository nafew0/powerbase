#!/usr/bin/env bash
# Create the local superadmin for development and save its login in
# server/.env (LOCAL_ADMIN_EMAIL, LOCAL_ADMIN_PASSWORD). Local only: it talks to
# the Supabase stack on this machine and refuses anything else.
#
# Run after `npx supabase db reset` (the reset removes every user):
#   scripts/dev/create-local-admin.sh          # default stack (ports 543xx)
#   scripts/dev/create-local-admin.sh --alt    # second stack (ports 553xx)
#   ALT_NAME=opus scripts/dev/create-local-admin.sh --alt    # opus stack (563xx)
#
# Optional: ADMIN_EMAIL (default admin@powerbase.local), ADMIN_ENV_FILE (default
# server/.env; the browser tests use their own file when server/.env belongs to another stack).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
EMAIL="${ADMIN_EMAIL:-admin@powerbase.local}"

if [[ "${1:-}" == "--alt" ]]; then
    STATUS="$(scripts/dev/alt-supabase.sh status -o env 2>/dev/null)"
    DB_CONTAINER="supabase_db_powerbase-${ALT_NAME:-alt}"
else
    STATUS="$(npx supabase status -o env 2>/dev/null)"
    DB_CONTAINER="supabase_db_powerbase"
fi

value() { printf '%s\n' "$STATUS" | sed -n "s/^$1=\"\(.*\)\"$/\1/p" | head -1; }
API_URL="$(value API_URL)"
SECRET_KEY="$(value SECRET_KEY)"
[[ -z "$SECRET_KEY" ]] && SECRET_KEY="$(value SERVICE_ROLE_KEY)"

if [[ -z "$API_URL" || -z "$SECRET_KEY" ]]; then
    echo "Supabase is not running. Start it first (npx supabase start, or scripts/dev/alt-supabase.sh start)." >&2
    exit 1
fi
case "$API_URL" in
    http://127.0.0.1:*|http://localhost:*) ;;
    *) echo "Refusing: $API_URL is not a local Supabase stack." >&2; exit 1 ;;
esac

PASSWORD="$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-20)Aa1"

STATUS_CODE="$(curl -s -o /dev/null -w '%{http_code}' -X POST "$API_URL/auth/v1/admin/users" \
    -H "apikey: $SECRET_KEY" -H "Authorization: Bearer $SECRET_KEY" -H "Content-Type: application/json" \
    -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"email_confirm\":true,\"user_metadata\":{\"username\":\"powerbase_admin\",\"display_name\":\"PowerBase Admin\"}}")"

if [[ "$STATUS_CODE" != "200" ]]; then
    echo "Could not create $EMAIL (HTTP $STATUS_CODE). If it already exists, run npx supabase db reset first." >&2
    exit 1
fi

docker exec -i "$DB_CONTAINER" psql -U postgres -d postgres -tA \
    -c "SELECT setup_first_admin('$EMAIL');" >/dev/null

# Save the login in server/.env (replacing an older one)
ENV_FILE="${ADMIN_ENV_FILE:-server/.env}"
touch "$ENV_FILE"
grep -v -E '^(LOCAL_ADMIN_EMAIL|LOCAL_ADMIN_PASSWORD)=|^# Local-only superadmin' "$ENV_FILE" > "$ENV_FILE.tmp" || true
mv "$ENV_FILE.tmp" "$ENV_FILE"
{
    echo "# Local-only superadmin (scripts/dev/create-local-admin.sh)"
    echo "LOCAL_ADMIN_EMAIL=$EMAIL"
    echo "LOCAL_ADMIN_PASSWORD=$PASSWORD"
} >> "$ENV_FILE"

echo "Superadmin $EMAIL created. The password is in $ENV_FILE (LOCAL_ADMIN_PASSWORD)."
