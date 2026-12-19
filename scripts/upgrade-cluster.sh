#!/bin/bash
set -euo pipefail
old=/var/lib/postgresql/$1/docker
new=/var/lib/postgresql/$2/docker
[[ $PGDATA == "$new" && $(cat "$old/PG_VERSION") == "$1" ]]
[[ ! -e "$old/postmaster.pid" && ! -e "$new" && ! -L "$new" ]] || {
    echo "Source still running or destination already exists" >&2
    exit 1
}
bin=/usr/lib/postgresql
"$bin/$1/bin/postgres" --version
checksum=--data-checksums
if [[ $3 == off ]]; then checksum=--no-data-checksums; fi
cd "$(mktemp -d)"
initdb -D "$new" -U postgres "$checksum" --locale="$4" --lc-ctype="$5" --encoding="$6"
cp "$old"/{pg_hba,pg_ident}.conf "$new/"
args=(--old-bindir="$bin/$1/bin" --new-bindir="$bin/$2/bin"
      --old-datadir="$old" --new-datadir="$new" --copy --username=postgres)
pg_upgrade "${args[@]}" --check
pg_upgrade "${args[@]}"
