#!/usr/bin/env bash
# Copies one database into a file (docs/database/operations.md "Backups, restore, RDS"). The file
# only gets its name once it is complete: whatever goes wrong, a bad dump never looks like a good one.
# Usage: dump-database.sh <file>   Which database, and as whom: Postgres's own PG* variables.
set -euo pipefail

file=$1
partial=$file.partial
trap 'rm -f "$partial"' EXIT

# k3s lets a new pod reach Postgres about a second after it starts.
for _ in $(seq 30); do
  pg_isready --quiet && break
  sleep 1
done

# Finished jobs and rate limits aren't worth keeping: their tables come back empty.
pg_dump --format=custom --no-password --file="$partial" \
  --exclude-table-data='pgboss.archive' \
  --exclude-table-data='rate_limit.*' \
  --exclude-table-data='*.rate_limit*'

# Reads it all back, as a restore would: the table of contents alone doesn't show a cut file.
pg_restore --file=/dev/null "$partial"

mv "$partial" "$file"
echo "dumped $PGDATABASE: $(stat --format=%s "$file") bytes"
