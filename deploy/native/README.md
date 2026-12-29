# PowerBase on a shared Linux server (nginx and systemd, no Docker)

| File | Goes to |
| --- | --- |
| `nginx-powerbase.conf` | `/etc/nginx/conf.d/powerbase.conf` |
| `powerbase-headers.conf` | `/etc/nginx/powerbase-headers.conf` |
| `powerbase-api.service` | `/etc/systemd/system/` |
| `powerbase-update`, `powerbase-secrets` | `/usr/local/bin/` |
| `web.env.example` | `/etc/powerbase/web.env` (root:powerbase, 640), public values |
| `../../server/.env.example` | `/etc/powerbase/server.env` (root:root, 600), secrets |

nginx serves the built site and sends `/api/` to the API on 127.0.0.1:3200, so one domain is enough.

```bash
sudo powerbase-update              # newest main
sudo powerbase-update --rollback   # the release before
sudo powerbase-secrets             # paste the Supabase secret key (hidden)
sudo powerbase-secrets smtp        # paste the email provider's login (hidden)
journalctl -u powerbase-api -n 100
```

Uploads are kept in `/srv/powerbase/files` (`server/src/lib/disk-storage.ts`), readable by the API
only: nginx never serves that folder. It is the only copy, so it belongs in the server's backups.
Uploads are refused when less than `STORAGE_MIN_FREE_GB` (20) is left on the disk.

Database changes come first. This CLI works on the local database unless told otherwise:

```bash
npx supabase db push --remote=hkjnmlwcqljubpjncjup --dry-run
```

Its login does not search the `extensions` schema, so `uuid_generate_v4()` and the pgcrypto functions
are not found. New migrations: write `gen_random_uuid()` or `extensions.<function>()`. The first 35 were
loaded from a copy with `SET search_path = "$user", public, extensions;` at the top of each file.
Never add `--include-seed`: `supabase/seed.sql` holds demo people with a known password.

Sign-in settings: `npx supabase config diff --remote=hkjnmlwcqljubpjncjup`, then `config push`. On the
Free plan the three email templates are refused until custom SMTP is set in the Supabase dashboard.

Other sites run on the same server: `nginx -t` before every reload, and never start Docker there.
