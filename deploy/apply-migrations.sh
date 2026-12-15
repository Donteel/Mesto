#!/usr/bin/env bash
# Apply new SQL migrations to the production database, in order, each in one
# transaction together with its record in mesto_deploy.applied_migrations.
#
# Production migrations used to be applied by hand. The first run records every
# migration up to BASELINE as already applied and applies only newer ones.
#
# Usage:  DB_URL=postgresql://... bash deploy/apply-migrations.sh plan
#         DB_URL=postgresql://... bash deploy/apply-migrations.sh apply
# "plan" prints pending migrations (one file name per line) and changes nothing.
set -euo pipefail

MODE=${1:-plan}
DIR=${MIGRATIONS_DIR:-supabase/migrations}
# Last migration applied by hand before this script existed (release 2026-12-14).
BASELINE=${BASELINE:-20261214000100}
[[ $MODE == plan || $MODE == apply ]] || { echo "Usage: $0 plan|apply" >&2; exit 2; }
[[ -n ${DB_URL:-} ]] || { echo "DB_URL is empty: add the SUPABASE_DB_URL secret." >&2; exit 2; }

q() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -At "$@"; }

tracked=$(q -c "select to_regclass('mesto_deploy.applied_migrations') is not null")
if [[ $tracked == t ]]; then
  mapfile -t done < <(q -c "select version from mesto_deploy.applied_migrations")
else
  done=()
fi

pending=()
for file in "$DIR"/*.sql; do
  name=$(basename "$file")
  version=${name%%_*}
  [[ $version =~ ^[0-9]{14}$ ]] || { echo "Bad migration name: $name" >&2; exit 1; }
  if [[ $tracked == t ]]; then
    printf '%s\n' "${done[@]}" | grep -qx "$version" && continue
  else
    [[ $version > $BASELINE ]] || continue
  fi
  pending+=("$name")
done

if [[ $MODE == plan ]]; then
  ((${#pending[@]})) && printf '%s\n' "${pending[@]}"
  exit 0
fi

if [[ $tracked != t ]]; then
  echo "Creating mesto_deploy.applied_migrations, baseline $BASELINE"
  seed=""
  for file in "$DIR"/*.sql; do
    name=$(basename "$file"); version=${name%%_*}
    [[ $version > $BASELINE ]] && continue
    seed+="('$version', '$name'),"
  done
  q -1 <<SQL
create schema if not exists mesto_deploy;
revoke all on schema mesto_deploy from public;
create table if not exists mesto_deploy.applied_migrations (
  version text primary key,
  name text not null,
  applied_at timestamptz not null default now()
);
revoke all on mesto_deploy.applied_migrations from public;
insert into mesto_deploy.applied_migrations (version, name)
values ${seed%,}
on conflict do nothing;
SQL
fi

for name in "${pending[@]}"; do
  version=${name%%_*}
  echo "Applying $name"
  q -1 -f "$DIR/$name" \
    -c "insert into mesto_deploy.applied_migrations (version, name) values ('$version', '$name')"
done
echo "Applied ${#pending[@]} migration(s)."
