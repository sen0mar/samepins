#!/usr/bin/env bash
# Shows what a volume holds, without changing it: it is mounted read-only, and a Postgres database
# is started from a copy in memory. Prints table names and row counts, never the rows.
# Run: .claude/skills/docker-cleanup/look.sh <volume> [superuser]
set -euo pipefail

VOLUME=${1:?usage: look.sh <volume> [superuser]}
SUPERUSER=${2:-postgres}

# docker run would create a missing volume.
docker volume inspect "$VOLUME" >/dev/null

in_volume() {
  docker run --rm --network none --user 0 --entrypoint sh -v "$VOLUME:/src:ro" "$@"
}

# By id: an image pulled by digest has no usable tag.
POSTGRES_IMAGES=$(docker image ls --format '{{.Repository}} {{.ID}}' | awk '$1 ~ /(^|\/)postgres$/ { print $2 }')
ANY_IMAGE=${POSTGRES_IMAGES%%$'\n'*}
[ -n "$ANY_IMAGE" ] || { echo "No postgres image here to look with. Build ours: docker compose build" >&2; exit 1; }

in_volume "$ANY_IMAGE" -c '
  echo "size $(du -sh /src | cut -f1), $(find /src -type f | wc -l) files"
  ls -A /src | head -20
  [ ! -d /src/log/pods ] || { echo "-- Kubernetes pods (namespace_name)"; ls /src/log/pods; }
  [ ! -d /src/hostpath-provisioner ] || { echo "-- Kubernetes data"; find /src/hostpath-provisioner -mindepth 1 -maxdepth 3; }'

# <data folder> <version> <size in MB>, or nothing when it isn't a Postgres volume.
FOUND=$(in_volume "$ANY_IMAGE" -c '
  file=$(find /src -maxdepth 4 -name PG_VERSION ! -path "*/base/*" | head -1)
  [ -z "$file" ] || echo "$(dirname "$file") $(cat "$file") $(du -sm "$(dirname "$file")" | cut -f1)"')
[ -n "$FOUND" ] || exit 0
read -r FOLDER VERSION MEGABYTES <<<"$FOUND"

echo "-- Postgres $VERSION"
[ "$MEGABYTES" -le 500 ] || { echo "Too big to copy into memory ($MEGABYTES MB): treat it as real data."; exit 0; }

# The program must be the same major version as the data.
IMAGE=
for candidate in $POSTGRES_IMAGES; do
  major=$(docker image inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$candidate" | sed -n 's/^PG_MAJOR=//p')
  [ "$major" != "$VERSION" ] || { IMAGE=$candidate; break; }
done
[ -n "$IMAGE" ] || { echo "No postgres:$VERSION image here to open it with: treat it as real data."; exit 0; }

in_volume --tmpfs /copy:size=700m -e FOLDER="$FOLDER" -e SUPERUSER="$SUPERUSER" "$IMAGE" -c '
  cp -a "$FOLDER" /copy/pg && rm -f /copy/pg/postmaster.pid
  chown -R postgres /copy/pg && chmod 700 /copy/pg
  echo "local all all trust" >/copy/hba && chmod 644 /copy/hba

  start="$(command -v pg_ctl || ls /usr/lib/postgresql/*/bin/pg_ctl) -D /copy/pg -w -t 40 -l /tmp/log"
  options="-c hba_file=/copy/hba -c listen_addresses= -c unix_socket_directories=/tmp"
  su postgres -c "$start -o \"$options\" start" >/dev/null || { tail -5 /tmp/log; echo "It would not start: treat it as real data."; exit 0; }

  sql() { psql -h /tmp -U "$SUPERUSER" -d "$1" -Atc "$2"; }
  sql template1 "select 1" >/dev/null || { echo "Try again with its superuser as second argument."; exit 0; }

  for db in $(sql template1 "select datname from pg_database where not datistemplate"); do
    echo "database $db"
    for table in $(sql "$db" "select format(\$\$%I.%I\$\$, schemaname, tablename) from pg_tables where schemaname not in (\$\$pg_catalog\$\$, \$\$information_schema\$\$) order by 1"); do
      echo "  $table: $(sql "$db" "select count(*) from $table") rows"
    done
  done'
