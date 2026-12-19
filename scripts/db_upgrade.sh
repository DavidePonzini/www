#!/bin/bash
set -euo pipefail
fail() { echo "$*" >&2; exit 1; }
[[ -z ${TO:-} || $TO =~ ^[1-9][0-9]+$ ]] || fail "TO must be a PostgreSQL major version."
compose=(docker compose)
id=$("${compose[@]}" ps -q db)
[[ -n $id ]] || fail "Start the existing source database first."
query() { "${compose[@]}" exec -T db psql -XAt -U postgres -d postgres -v ON_ERROR_STOP=1 -c "$1"; }
settings=$(query "SELECT current_setting('server_version_num')::int / 10000,
    current_setting('data_directory'), current_setting('data_checksums'),
    datcollate, datctype, pg_encoding_to_char(encoding), datlocprovider
    FROM pg_database WHERE datname='template0'")
IFS='|' read -r old path checksums collate ctype encoding provider <<< "$settings"
[[ $old =~ ^[1-9][0-9]+$ && ${FROM:-$old} == "$old" ]] || fail "Source major is $old. Check FROM."
docker pull postgres:latest
target=$(docker run --rm --entrypoint printenv postgres:latest PG_MAJOR)
[[ $target =~ ^[1-9][0-9]+$ && ${TO:-$target} == "$target" ]] ||
    fail "postgres:latest supplies PostgreSQL $target. Check TO."
(( old >= 18 && old < target )) || fail "Expected an upgrade from 18 or later. Found $old -> $target."
[[ $path == "/var/lib/postgresql/$old/docker" && $provider == c ]] ||
    fail "Expected the standard Docker data directory and libc locale provider."
"${compose[@]}" exec -T db test ! -e "/var/lib/postgresql/$target/docker" ||
    fail "Destination already exists. Refusing to overwrite it."
image=www-pg-upgrade:$old-$target
docker build --build-arg OLD="$old" --build-arg NEW="$target" -t "$image" -f scripts/Dockerfile.upgrade scripts
"${compose[@]}" build db
built=$("${compose[@]}" run --rm --no-deps -T --entrypoint printenv db PG_MAJOR)
[[ $built == "$target" ]] || fail "Built database image does not match PostgreSQL $target."
running=$("${compose[@]}" ps --services --status running)
restart=false
if grep -qx server <<< "$running"; then
    restart=true
    "${compose[@]}" stop server
fi
echo "Upgrading PostgreSQL $old to $target. On failure check the cluster before restarting the application."
"${compose[@]}" stop -t 120 db
docker run --rm --volumes-from "$id" "$image" "$old" "$target" "$checksums" "$collate" "$ctype" "$encoding"
"${compose[@]}" up -d --no-deps --force-recreate --no-build db
for attempt in {1..60}; do
    if "${compose[@]}" exec -T db pg_isready -U postgres -q; then break; fi
    sleep 1
done
"${compose[@]}" exec -T db test -f "$path/PG_VERSION" || fail "Original cluster missing from target volume."
[[ $(query "SELECT current_setting('server_version_num')::int / 10000") == "$target" ]] ||
    fail "Target verification failed."
"${compose[@]}" exec -T db vacuumdb -U postgres --all --analyze-in-stages
if $restart; then "${compose[@]}" start server; fi
echo "PostgreSQL $target ready. The $old data directory was retained."
