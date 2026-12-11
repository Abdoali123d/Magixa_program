#!/usr/bin/env bash
set -euo pipefail

if [[ "${MAGIXA_MIGRATION_TEST:-}" != "1" ]]; then
  echo "Refusing to run: set MAGIXA_MIGRATION_TEST=1 for the disposable CI database only." >&2
  exit 1
fi

expected_url="postgresql://postgres:postgres@localhost:5432/magixa_test"
if [[ "${DATABASE_URL:-}" != "$expected_url" ]]; then
  echo "Refusing to run: DATABASE_URL must point to the disposable localhost magixa_test database." >&2
  exit 1
fi

command -v psql >/dev/null 2>&1 || {
  echo "psql client is required." >&2
  exit 1
}

echo "Preparing isolated Supabase-compatible PostgreSQL roles and auth schema..."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO anon, authenticated, service_role;

CREATE SCHEMA auth;
CREATE TABLE auth.users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL
);
CREATE FUNCTION auth.uid()
RETURNS UUID
LANGUAGE SQL
STABLE
AS $function$
  SELECT NULLIF(pg_catalog.current_setting('request.jwt.claim.sub', true), '')::UUID;
$function$;

GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT SELECT ON auth.users TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
SQL

shopt -s nullglob
migrations=(supabase/migrations/*.sql)
if [[ "${#migrations[@]}" -ne 16 ]]; then
  echo "Expected exactly 16 timestamped migrations; found ${#migrations[@]}." >&2
  printf '%s\n' "${migrations[@]}" >&2
  exit 1
fi

previous_version=""
for migration in "${migrations[@]}"; do
  filename="$(basename "$migration")"
  version="${filename%%_*}"
  if [[ ! "$version" =~ ^[0-9]{14}$ ]]; then
    echo "Invalid Supabase migration filename: $filename" >&2
    exit 1
  fi
  if [[ -n "$previous_version" && "$version" < "$previous_version" ]]; then
    echo "Migrations are not sorted by timestamp." >&2
    exit 1
  fi
  previous_version="$version"
  echo "Applying $filename"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$migration"
done

echo "Running tenant isolation, function grant, approval, and automation smoke tests..."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/migration-smoke.sql
bash scripts/test-team-invite-concurrency.sh

echo "All 16 migrations applied and the database smoke tests passed, including tenant access, confidential knowledge, and concurrent team-seat reservation."
