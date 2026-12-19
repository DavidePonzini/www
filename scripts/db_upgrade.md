# PostgreSQL major upgrades

Run this **before** rebuilding or recreating the running source database.
Take an independent backup, stop external writers and allow enough free
space for a second copy of the cluster. The application will be offline
during the copy and statistics refresh.

```sh
make db_upgrade TO=19
```

The target reads the source major from the running Compose `db` service.
Add `FROM=18` to require that exact source. The target defaults to the
major supplied by `postgres:latest`. Set `TO` to require a specific major.
A mismatch stops the upgrade before shutdown. Minor updates only need
an image refresh.

This supports the project's standard Debian PostgreSQL images, libc locales
and versioned directories under `/var/lib/postgresql` from 18 onward.
Future image pairs must have compatible libraries and support the same
layout and upgrade flags. Test each pair on a copy first. Custom extensions,
tablespaces and server configuration need separate preparation.
The script copies authentication rules and uses fresh server settings.
Apply application SQL migrations separately.

The helper runs `pg_upgrade --check` then `pg_upgrade --copy`. It refuses
an existing target directory and restarts a previously running `server`
only after database verification and analysis. If it fails after shutdown,
inspect the error and both directories before restarting. A failed check
can leave an initialized but empty destination. Do not start that cluster
as production or run `make prod` while investigating.

To roll back, stop writers and the database. Use a temporary Compose override
with `services.db.image` set to the original PostgreSQL image and start
only `db` with `--no-build` using the same volume. Verify the version and
data before starting the server. The retained source
does not include writes made after migration. Never use `down -v` for rollback.
