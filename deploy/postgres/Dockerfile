# Postgres 18 + PostGIS 3.7 for arm64 and amd64 (docs/database/operations.md "Memory and config").
# Our own image because postgis/postgis ships amd64 only (decided 22 Dec 2026). The official
# postgres image already has the apt.postgresql.org repository, which builds PostGIS for arm64.
# The same image runs in Docker Compose, in the Testcontainers tests and in the cluster.
FROM postgres:19.0-trixie@sha256:f8f9045d6c44914ba11f543c384de341695e210d2af440c6b82a409de20a80c6

RUN apt-get update \
  && apt-get install -y --no-install-recommends 'postgresql-18-postgis-3=3.7.*' \
  && rm -rf /var/lib/apt/lists/*

COPY postgresql.conf /etc/postgresql/postgresql.conf

CMD ["postgres", "-c", "config_file=/etc/postgresql/postgresql.conf"]
