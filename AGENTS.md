# PowerBase — Agent Guide

PowerBase is a private commerce community (one community, four leagues: ESMG, SFLBL, DFWBL, MIBL) built on a fork of Roost. Read these before any work:

1. `docs/DEV_PLAN.md`: phases, who owns what, branch and merge rules.
2. `docs/DESIGN.md`: the only design rules. Tokens only, no hex values in components.
3. `docs/product/17_PowerBase_Plan_BN.md` (Bengali): the product decisions. The full product spec from Dylan's team is `docs/product/01`–`16`.
4. `docs/REWARD_CONTRACT.md`: what the points engine writes and the game screens read.

`docs/README.md` lists every document.

## Working rules

- **Branches:** `main`, `opus` (Claude), `astra` (GPT/Codex). Work only on your own branch. Never push to the `upstream` remote (Roost).
- **Ownership:** touch only files your current phase owns (docs/DEV_PLAN.md §3). Shell and registry files, `src/ui/`, `src/game/` and `package.json` belong to Opus. If you need a change there, ask in your handoff note.
- **Hide, never delete Roost code.** Roost features not used in v1 stay in the repository behind flags (`src/config/features.ts`, docs/DEV_PLAN.md §2). Never delete Roost pages, components, services, tests, routes or tables; change Roost code in place only where a PowerBase feature needs it.
- **New feature code** goes in `src/features/<feature>/` and `server/src/routes/<feature>.ts`.
- **Migrations:** `supabase/migrations/YYYYMMDDHHMMSS_<owner>_<what>.sql`. Never edit a migration already on `main`. Every new table enables RLS with policies in the same file.
- **Types:** regenerate `src/types/database.ts` with `npx supabase gen types typescript --local > src/types/database.ts`; never edit it by hand.
- **Finish a phase** with `docs/handoff/<phase>-<owner>.md` (what changed, migrations, how to test, phone and desktop screenshots, requests, known gaps).
- Before handing off: `npx supabase db reset`, `npm run check`, `npm run build`.
- HONEST is always written in capitals. PowerBase is one word with a capital B.

## Local development

```bash
npx supabase start      # local Supabase in Docker (Studio http://127.0.0.1:54323, Mailpit http://127.0.0.1:54324)
npm run dev:all         # frontend (DEV_PORT, default 5173) and API (PORT, default 3000)
npx supabase db reset   # rebuild the local database from migrations and seed.sql
```

Env files (`.env.local`, `server/.env`) are not committed; copy them from `.env.example` and `server/.env.example` and fill in the values from `npx supabase status`.

## Architecture (from Roost)

- `src/`: React 19 + Vite + TypeScript + Tailwind app, Supabase-backed services, routes and components.
- `server/src/`: trusted Express API for uploads, account operations, email, backups and admin integrations.
- `supabase/migrations/`: the database schema. The first migration is Roost's `schema.sql`; `schema.sql` itself is kept only for reference.
- Authentication and MFA use Supabase Auth; authorization is enforced by PostgreSQL RLS and hardened RPC functions.
- Uploaded objects are private. Browser clients upload through the backend and store an opaque `private:<storage-key>` marker. Never expose storage credentials or build direct private-object URLs in the frontend.

## Security invariants (from Roost, still binding)

- Never trust client-supplied user, admin, role, membership or ownership identifiers; bind them to `auth.uid()` or the verified backend token.
- Use `SECURITY DEFINER` only when necessary, with a fixed `search_path`, and grant execute to the narrowest role.
- Profile creation and deletion belong to the Supabase Auth lifecycle.
- MFA secrets stay in Supabase Auth; enrolled accounts require `aal2`.
- Private group, message and library media must be authorized before the backend returns bytes.
- Feature flags are authorization decisions, not just UI hints: enforce them in the database too.
- Cards use borders for elevation; no `shadow-*` card classes.
