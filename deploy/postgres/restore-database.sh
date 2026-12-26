#!/usr/bin/env bash
# Puts a dump back into a database that has its roles and extensions but no data yet
# (infra/README.md "Restore the database"). All or nothing: after an error the database is as before.
# Usage: restore-database.sh <file>   Which database: Postgres's own PG* variables, as the superuser.
set -euo pipefail

pg_restore --single-transaction --exit-on-error --no-password --dbname="$PGDATABASE" "$1"
echo "restored $PGDATABASE from $1"
