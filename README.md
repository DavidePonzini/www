# www

## Authentication

Set `JWT_SECRET_KEY` in `server/.env` to a random secret of at least 32 bytes.
Fresh databases run the SQL files in `db/` automatically. For an existing
database, apply the authentication migration before starting the updated server.

```sh
docker compose exec -T db psql -U postgres -v ON_ERROR_STOP=1 < db/04_auth.sql
```

Users are active by default. Setting `www.users.is_active` to false blocks
login and refresh. Existing access tokens expire within 15 minutes.
The server records sign-in and sign-out events in `www.auth_events`.
