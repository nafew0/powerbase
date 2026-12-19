#!/usr/bin/env bash
# Run a second, independent local Supabase stack for a parallel worktree
# (for example PowerBase/app-astra), without changing the committed
# supabase/config.toml. docs/DEV_PLAN.md §3.4.
#
# The alternate stack uses project id "powerbase-alt" and moves every port
# from 543xx to 553xx (API http://127.0.0.1:55321, database 55322,
# Studio 55323, Mailpit 55324, SMTP 55325). It reads the same migrations
# and seed.sql as the default stack.
#
# Usage (from the repository root):
#   scripts/dev/alt-supabase.sh start     # start the alternate stack
#   scripts/dev/alt-supabase.sh status    # URLs and keys for .env.local and server/.env
#   scripts/dev/alt-supabase.sh db reset  # rebuild it from migrations and seed.sql
#   scripts/dev/alt-supabase.sh stop
#
# ALT_FRONTEND_PORT (default 5175) sets the auth site URL for that worktree.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ALT="$ROOT/.supabase-alt"
FRONTEND_PORT="${ALT_FRONTEND_PORT:-5175}"

mkdir -p "$ALT/supabase"

# Regenerate the alternate config from the committed one on every run, so it
# always follows changes on the branch.
sed -E \
    -e 's/^project_id = "[^"]+"/project_id = "powerbase-alt"/' \
    -e 's/^([a-z_]*port) = 543([0-9]{2})$/\1 = 553\2/' \
    -e 's/^inspector_port = 8083$/inspector_port = 8183/' \
    -e "s#^site_url = .*#site_url = \"http://localhost:${FRONTEND_PORT}\"#" \
    "$ROOT/supabase/config.toml" > "$ALT/supabase/config.toml"

ln -sfn "$ROOT/supabase/migrations" "$ALT/supabase/migrations"
ln -sfn "$ROOT/supabase/seed.sql" "$ALT/supabase/seed.sql"
# Auth email templates (config.toml content_path entries), from P3
# The CLI rejects templates symlinked outside the alternate project root.
if [[ -L "$ALT/supabase/templates" ]]; then unlink "$ALT/supabase/templates"; fi
mkdir -p "$ALT/supabase/templates"
cp "$ROOT"/supabase/templates/*.html "$ALT/supabase/templates/"

cd "$ROOT"
exec npx supabase --workdir "$ALT" "$@"
