#!/usr/bin/env bash
# Run every pgTAP suite in supabase/tests at the same time against a local stack
# that was just reset and has its admin (create-local-admin.sh). Each suite rolls
# back. Exits 1 if any assertion fails, a suite stops early, or its plan is wrong.
#
#   scripts/dev/db-test.sh                 # default stack
#   scripts/dev/db-test.sh --alt           # 553xx, or ALT_NAME=opus for 563xx
#   scripts/dev/db-test.sh --alt p5_points # only suites whose name contains the word
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB=supabase_db_powerbase
if [[ "${1:-}" == "--alt" ]]; then DB="supabase_db_powerbase-${ALT_NAME:-alt}"; shift; fi
OUT="$(mktemp -d)"
for suite in "$ROOT"/supabase/tests/*"${1:-}"*.sql; do
    name="$(basename "$suite" .sql)"
    (docker exec -i "$DB" psql -v ON_ERROR_STOP=1 -U postgres -d postgres -qAt < "$suite" > "$OUT/$name.log" 2>&1
     echo $? > "$OUT/$name.code") &
done
wait
failed=0
for code in "$OUT"/*.code; do
    log="${code%.code}.log"; name="$(basename "$log" .log)"
    good=$(grep -c '^ok' "$log"); [[ "$good" == 0 ]] && good=$(sed -nE 's/.*: ([0-9]+) checks passed.*/\1/p' "$log" | head -1); good=${good:-0}; bad=$(grep -c '^not ok' "$log")
    if [[ "$(cat "$code")" != 0 || "$bad" != 0 || "$good" == 0 ]] || grep -q 'Looks like you' "$log"; then
        failed=1; echo "FAIL $name: $good passed, $bad failed"; grep -E '^not ok|^#|ERROR|DETAIL|CONTEXT' "$log" | head -40
    else echo "pass $name: $good"; fi
done
exit $failed
