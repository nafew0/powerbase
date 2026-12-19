# P2 — Tidy-up, leagues and data foundation (Astra)

## What changed

- Preserved Roost pages, routes, tests, services and tables. Kept screens respect the payments flag, including badges, settings, search, group access and admin controls. League links now use `/leagues`. Direct messaging stays on.
- Home shows the community feed with league chips and a link to manage memberships. Members can read public league posts, join multiple leagues and post in joined leagues. Platform admins can post in any league. Each post shows its league.
- Added trade and market editors at `/admin/leagues`. Trade lists are regional, ESMG and shared. Markets belong to individual leagues.
- Seeded eight local members, four discussion threads with replies, three conversations, fourteen trade entries and twenty sample markets. Provider and buyer descriptions use bios until P4.
- Regenerated the database types. Moved Roost's application aliases to `src/types/database-aliases.d.ts` so regeneration preserves existing imports. Generate before running the local admin script because its bootstrap function removes itself after use.

## Migrations added

`20261219180606_astra_leagues.sql` creates the four non-premium leagues before the first admin. System leagues have a null creator. The existing admin-only creation policy still requires a signed-in creator for client inserts. The updated `add_creator_as_admin` skips system rows.

General posts move to ESMG before making the league mandatory. A restrictive insert policy checks membership and identity. A trigger prevents changing the league or author on edit. Trades and markets use RLS with session checks and admin-only writes.

The updated `can_access_group` keeps privacy and session checks. The new `site_settings.feature_payments` key defaults to `disabled`. To restore paid access checks, set the row with key `feature_payments` to `enabled` alongside `VITE_FEATURE_PAYMENTS=true` and `FEATURE_PAYMENTS=true`. Group uploads still require membership or platform admin access.

## How to test

1. From `app-astra`, run `scripts/dev/alt-supabase.sh db reset`, then `scripts/dev/create-local-admin.sh --alt`. Only use the 553xx stack. Run `npm run dev:all` and open http://localhost:5175.
2. Use `maya@example.test` and `arif@example.test` in separate browser sessions. All eight local demo accounts use `PowerBaseDemo1!`. Other handles are noah, ella, imani, ben, sara and leo at the same domain.
3. On Home check all four threads. Select DFWBL to see the second shop discussion. Use My leagues to join DFWBL, then write a post there. Check All and DFWBL show it and SFLBL does not. Check Settings, search, profiles and league cards for paid prompts.
4. As Maya open Messages and select Arif. Send with Ctrl+Enter or Cmd+Enter while Arif is on Home. Check his top-bar unread count, open the thread and exchange replies with both windows open. Messages should appear without refreshing.
5. Sign in with the local admin from `server/.env`. Visit `/admin/leagues`, add, rename and remove a temporary trade and market. Change league and verify the area list changes. Open league settings or use Manage leagues to create a league.
6. Check `/explore` gives a 404 with default flags. Temporarily run a separate Vite instance with `VITE_FEATURE_EXPLORE=true npm run dev -- --port 5185`, sign in there and check Explore loads. Stop that instance.
7. Run `docker exec -i supabase_db_powerbase-alt psql -v ON_ERROR_STOP=1 -U postgres -d postgres < supabase/tests/p2_leagues.sql` on a fresh seed with the local admin. The tests roll back. Run `npm run check`, `npm run build` and `npm run build:server`.

## Screenshots

| Screen | 375 px Night | 375 px Day | Desktop Night | Desktop Day |
| --- | --- | --- | --- | --- |
| Home | [Night](P2/maya-dark-375.png) | [Day](P2/maya-light-375.png) | [Night](P2/maya-dark-1440.png) | [Day](P2/maya-light-1440.png) |
| Admin | [Night](P2/admin-dark-375.png) | [Day](P2/admin-light-375.png) | [Night](P2/admin-dark-1440.png) | [Day](P2/admin-light-1440.png) |

## Requests for Opus

- Start the shared admin sidebar collapsed on narrow screens. At 375 px the expanded sidebar leaves too little room. Admin phone screenshots use the collapse button.
- Set up the hub and remote main before publication. Nafew requested a local commit only for now.

## Known gaps

- Final market names await Dylan. The local market list is illustrative.
- The shared reward layer requests `member_streaks` before P5 creates it and receives a 404. Points still use Roost rules until P5.
- Direct chat is on. Approval checks arrive with P3, chat reporting and blocking with P8.

## Verification

Astra reset and local admin creation passed. All 75 Vitest cases and 16 database checks passed, as did type checking, lint and both builds. Chromium checks covered league filtering, a new SFLBL post, both lookup editors, league settings and Explore off/on. Two isolated sessions exchanged live replies inside the message thread. The recipient's top-bar count rose from zero to one. The temporary Explore instance was stopped and the demo database was reset after the write tests.
