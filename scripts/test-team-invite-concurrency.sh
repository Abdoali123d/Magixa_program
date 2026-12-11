#!/usr/bin/env bash
set -euo pipefail

expected_url="postgresql://postgres:postgres@localhost:5432/magixa_test"
if [[ "${MAGIXA_MIGRATION_TEST:-}" != "1" || "${DATABASE_URL:-}" != "$expected_url" ]]; then
  echo "Refusing to run: this test is restricted to the disposable local CI database." >&2
  exit 1
fi

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

reserve_seat() {
  local email="$1"
  local output="$2"
  local error="$3"

  psql "$DATABASE_URL" -X -q -A -t -v ON_ERROR_STOP=1 >"$output" 2>"$error" <<SQL
SET ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
SELECT invitation_id
FROM public.create_team_invitation('$email', 'member');
RESET ROLE;
SQL
}

reserve_seat "race-a@example.test" "$tmp_dir/a.out" "$tmp_dir/a.err" &
pid_a=$!
reserve_seat "race-b@example.test" "$tmp_dir/b.out" "$tmp_dir/b.err" &
pid_b=$!

set +e
wait "$pid_a"; status_a=$?
wait "$pid_b"; status_b=$?
set -e

successes=0
[[ "$status_a" -eq 0 ]] && successes=$((successes + 1))
[[ "$status_b" -eq 0 ]] && successes=$((successes + 1))

rejections=0
grep -q 'team_capacity_reached' "$tmp_dir/a.err" && rejections=$((rejections + 1))
grep -q 'team_capacity_reached' "$tmp_dir/b.err" && rejections=$((rejections + 1))

stored="$(psql "$DATABASE_URL" -X -q -A -t -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM public.invitations WHERE email IN ('race-a@example.test', 'race-b@example.test') AND accepted_at IS NULL;")"

if [[ "$successes" -ne 1 || "$rejections" -ne 1 || "$stored" != "1" ]]; then
  echo "Expected one success, one capacity rejection, and one stored invitation; got successes=$successes rejections=$rejections stored=$stored." >&2
  cat "$tmp_dir/a.err" "$tmp_dir/b.err" >&2
  exit 1
fi

echo "Exactly one concurrent invitation reserved the final team seat."
