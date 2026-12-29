# Postgres 18 + PostGIS 3.7 for arm64 and amd64 (docs/database/operations.md "Memory and config").
# Our own image because postgis/postgis ships amd64 only (decided 22 Dec 2026). The official
# postgres image already has the apt.postgresql.org repository, which builds PostGIS for arm64.
# The same image runs in Docker Compose, in the Testcontainers tests and in the cluster.
FROM postgres:18.7-trixie@sha256:5bf055c7e002b432aea71501b03b09c53097f68e4456a87529efb48637fae579

# Debian's security fixes land before a new base image does. Postgres itself stays at the version
# above: a new one is a reviewed change of the FROM line. If "create extension postgis" fails with an
# "undefined symbol", PostGIS was built for a newer Postgres 18: raise the FROM line.
# gosu only lets the entrypoint drop from root to postgres; we start as postgres, so it goes
# (a Go binary that Trivy flags for its old Go standard library).
# curl and the certificates it trusts send the nightly dump to S3.
RUN apt-get update \
  && apt-mark hold postgresql-18 postgresql-client-18 \
  && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends 'postgresql-18-postgis-3=3.7.*' ca-certificates curl \
  && rm -rf /var/lib/apt/lists/* /usr/local/bin/gosu

COPY postgresql.conf /etc/postgresql/postgresql.conf

# The nightly backup, and the way back (docs/database/operations.md "Backups, restore, RDS").
COPY dump-database.sh upload-backup.sh restore-database.sh /usr/local/bin/

# The image's postgres user, by number (Kubernetes' runAsNonRoot can only check a number).
USER 999:999

CMD ["postgres", "-c", "config_file=/etc/postgresql/postgresql.conf"]
