# PowerBase Development Plan

Updated 19 December 2026. Product decisions come from `docs/product/17_PowerBase_Plan_BN.md` (full spec: `docs/product/01`–`16`); design rules from `docs/DESIGN.md`; the base code is a fork of Roost (`upstream` remote, never pushed to).

## 1. Team and branches

| Who | Branch | Share | Owns |
| --- | --- | --- | --- |
| **Astra** (GPT, Codex) | `astra` | About 60% of the web | Most features: joining, leagues, profiles, directory, points engine, requests, moderation, cleanup |
| **Opus** (Claude) | `opus` | About 40% of the web, 100% of the mobile app | Foundation, design system, branding, game layer, shell, dashboards, reviews and merges, launch, the mobile app |
| **Nafew** | `main` | | Decides, tests, approves merges, provides accounts and keys |

- **Hub repository:** https://github.com/nafew0/powerbase (remote `origin`). Roost stays as `upstream`, which is never pushed to.
- Only three branches: `main`, `opus`, `astra`. No `dev` branch. Each developer pushes only their own branch; only Opus pushes `main`, after review.
- Astra's work reaches `main` only through Opus's review (section 5).
- Opus's own work reaches `main` after Nafew's OK. Astra may give Opus's branch a second look when asked.
- After anything merges into `main`, both branches merge `main` back in before starting new work: `git merge main`. Never rebase a branch someone else has reviewed.

### Since 23 December 2026: Claude builds both branches

Nafew's decision: Claude now builds Astra's phases too. The two branches stay, with one Claude agent on each, and P4 to P9 are built in rounds of two:

| Round | `astra` branch | `opus` branch |
| --- | --- | --- |
| 1 | P4 Profiles, directory, contacts | P5 Points engine and checklist |
| 2 | P7 Service requests | P6 Game screens |
| 3 | P8 Moderation and notifications | P9 Library, admin metrics, polish |

Each round is built, tested and committed on its branch, then reviewed, merged into `main` and tested together before the next one starts. The ownership rules in section 3 follow the phase, not the old name: "Astra" means the `astra` branch. Migrations keep the branch name in their file name.

Database stacks: `app` uses the default one (543xx), `app-astra` uses `scripts/dev/alt-supabase.sh` (553xx), and `app-opus` uses `ALT_NAME=opus scripts/dev/alt-supabase.sh` (563xx).

Phases meet through three database hooks (`20261223200000_opus_shared_hooks.sql`): `member_points(user)`, `award_achievement(user, key, period_start, metadata)` and `complete_checklist_step(user, step)`, plus `profiles.approved_at`, the start of a member's first seven days.

## 2. What happens to Roost's existing features

**Rule (Nafew, 19 December 2026): hide, never delete.** Nothing from Roost is deleted: no pages, components, services, tests, server routes or tables. Features PowerBase does not use in v1 are hidden behind flags in `src/config/features.ts` (and `FEATURE_*` variables on the server) and come back by turning the flag on. Rewrite or overwrite Roost code only where a PowerBase feature needs that screen or rule to behave differently, and then change it in place (or override a database function in a new migration) rather than removing it.

| Roost feature | Decision | Who |
| --- | --- | --- |
| Feed, posts, comments, reactions, mentions | **Keep**, add leagues and reporting | Astra |
| Groups | **Two kinds** (`groups.kind`): the four **leagues**, and **classrooms**. Only admins create either | Astra (leagues), Opus (classrooms) |
| Classrooms with modules, lessons, files and progress | **Keep, on for v1** (Nafew, 22 December 2026), at `/classrooms` next to the leagues. Extended with uploaded videos, text lessons and pictures. See `docs/handoff/classrooms-opus.md` | Opus, done |
| Members page | **Repurpose** as the **Directory** | Astra |
| Profiles | **Extend** with business fields and the basic/full split | Astra |
| Leaderboard and points | **Rebuild** with Dylan's rules (engine: Astra; screens: Opus) | Both, by phase |
| Notifications (in-app and email) | **Keep and extend** | Astra |
| Announcements, admin users, content, categories, backups, site settings, bans, 2FA, account deletion | **Keep** | |
| Search | **Keep**, point it at members, posts and requests | Astra |
| Follows | **Keep**, low priority | |
| Messages (direct chat) | **Keep, on for v1** (decided 19 December 2026), open to every approved member with no premium check. Approved members only (P3), "Message" button on profiles (P4), report and block in chat (P8), restyle (P9) | Opus switched on; Astra P3, P4, P8; Opus P9 |
| Calendar and events | **Keep, on for v1** (Nafew, 23 December 2026), at `/calendar`. Community, league and classroom events with Going / Maybe / Can't go. Only PowerBase admins and a group's own admins and moderators add events. See `docs/handoff/calendar-opus.md` | Opus, done |
| Explore | **Hide** (flag `explore`); Home covers it | Opus hid |
| Guide page | **Replace** with "How PowerBase works"; the Roost page stays in the code | Opus |
| Showcase, Live Room, Roadmap and Issues, Activations | **Hide** (flags `showcase`, `liveRoom`, `roadmap`, `activations`; site settings `disabled`; server `FEATURE_LIVE_ROOM`, `FEATURE_ACTIVATIONS`). Code, routes and tables stay. Activations stores WordPress passwords in plain text: fix that before it is ever turned on | Opus hid |
| Stripe, subscriptions, premium membership, Upgrade page | **Hide** (flag `payments`, server `FEATURE_PAYMENTS`). While payments are off there are no paid tiers: pages Roost kept for premium members are open to every member, and no screen shows premium or upgrade prompts (P2) | Opus hid; Astra P2 for prompts in kept screens |

## 3. Rules that keep the two branches from colliding

### 3.1 Where code goes

| Area | Owner | Notes |
| --- | --- | --- |
| `src/features/<feature>/` (pages, components, services, hooks, types) | The phase owner | All new feature code lives here |
| `src/ui/`, `src/game/` | Opus | Design kit and reward layer. Astra uses, never edits |
| Shell "registry" files: `src/App.tsx`, `src/components/navigation/*`, `src/layouts/*`, `tailwind.config.js`, `src/index.css`, `index.html`, `public/`, `src/config/app.ts` | Opus | Phase 0 registers every route, nav item and server router in advance, so Astra never needs to touch these |
| `package.json`, `package-lock.json` (both root and `server/`) | Opus | Phase 0 adds the dependencies we know about. Astra asks for others in the handoff note |
| `server/src/index.ts` (router registration) | Opus | Stubs registered in Phase 0 |
| `server/src/routes/<feature>.ts`, `server/src/services/<feature>.ts` | The phase owner | |
| `server/src/services/email.ts` | Astra | Uses the look from `email-theme.ts` (Opus) |
| `supabase/migrations/` | Per file (3.2) | |
| `supabase/seed.sql` | Astra | Demo data for local work |
| `src/types/database.ts` | Generated | Never edit by hand (3.3) |
| `docs/` (plans, design, contract, product spec), `AGENTS.md`, `CLAUDE.md` | Opus | Astra proposes changes in the handoff note |
| `mobile/` | Opus | The Expo app, with its own `package.json` (docs/MOBILE_PLAN.md) |
| Existing Roost files under `src/components`, `src/pages`, `src/services` | The owner listed for the current phase in section 4 | One owner at a time; ownership passes only at a merge. Change them in place when a phase needs it; never delete them (section 2) |
| Roost files of hidden features (Showcase, Live Room, Roadmap, Activations, Stripe, Explore) | Nobody in v1 | Left as they are. Keep them compiling and their tests passing; fix only what a shared change breaks |

If Astra is truly blocked on a registry file, it may make the one-line change and flag it in the handoff note; Opus resolves it at merge.

### 3.2 Database migrations

- File name: `YYYYMMDDHHMMSS_<owner>_<what>.sql`, for example `20261222093000_astra_leagues.sql`.
- Never edit a migration that is already on `main`. Fix forward with a new file.
- Each table, view and function has one owning branch (named in the phase). Don't change another branch's objects; request it.
- Use the current time for the timestamp. Two branches can interleave timestamps; that is fine because local databases are rebuilt after merges (`npx supabase db reset`).
- Every new table enables row level security and has policies in the same file.

### 3.3 Generated types

`src/types/database.ts` is regenerated, never merged by hand:

```bash
npx supabase gen types typescript --local > src/types/database.ts
```

Each branch regenerates after its own migrations. On a merge conflict in this file, take either side, run `npx supabase db reset`, regenerate, and commit.

### 3.4 Working at the same time on one Mac

Each developer works in its own folder:

| Folder | Branch | Frontend | API | Supabase |
| --- | --- | --- | --- | --- |
| `PowerBase/app` | `main` (Nafew's checks and merges) | 5173 | 3000 | default ports (54321…) |
| `PowerBase/app-opus` (git worktree) | `opus` | 5174 | 3001 | its own stack on ports 56321… (`ALT_NAME=opus scripts/dev/alt-supabase.sh`) |
| `PowerBase/app-astra` (git worktree or Codex's own clone) | `astra` | 5175 | 3002 | its own stack on ports 55321… (`scripts/dev/alt-supabase.sh`, Phase 0) |

Ports are set with `DEV_PORT` in `.env.local` and `PORT` in `server/.env`. `scripts/dev/create-local-admin.sh` (add `--alt` for the second stack) creates the local superadmin and writes its login into `server/.env`; run it after every `db reset`. If Astra runs in Codex's cloud instead of on this Mac, it works from a clone of the hub repository with its own local Supabase there.

## 4. Web phases

Each phase lists its owner, what it depends on, its size, and how we know it is done. Sizes: S = 2–3 days, M = about a week, L = 1.5–2 weeks of agent work, before review.

```mermaid
flowchart LR
  P0["P0 Foundation\nOpus"] --> P1["P1 Brand + design kit + shell\nOpus"]
  P0 --> P2["P2 Cleanup + leagues + data\nAstra"]
  P2 --> P3["P3 Join, approval, invites, QR\nAstra"]
  P3 --> P4["P4 Profiles, directory, contacts\nAstra"]
  P4 --> P5["P5 Points engine + checklist\nAstra"]
  P1 --> P6["P6 Game screens\nOpus"]
  P5 --> P6
  P4 --> P7["P7 Service requests\nAstra"]
  P5 --> P7
  P7 --> P8["P8 Moderation + notifications\nAstra"]
  P1 --> P9["P9 Library, admin metrics,\npolish pass — Opus"]
  P8 --> P9
  P8 --> P10["P10 Tests + security\nAstra"]
  P9 --> P11["P11 Launch\nOpus + Nafew"]
  P10 --> P11
```

| Phase | Owner | Needs | Size | Can run alongside |
| --- | --- | --- | --- | --- |
| P0 Foundation | Opus | — | S | — |
| P1 Brand, design kit, shell | Opus | P0 | L | P2, P3 |
| P2 Cleanup, leagues, data | Astra | P0 | M | P1 |
| P3 Join, approval, invites, QR | Astra | P2 | L | P1 |
| P4 Profiles, directory, contacts | Astra | P3 | L | P1 end, mobile M0–M4 |
| P5 Points engine and checklist | Astra | P4 | L | P6 start (against the contract) |
| P6 Game screens | Opus | P1, P5 contract (merged P5 to finish) | L | P5, P7 |
| P7 Service requests | Astra | P4, P5 | L | P6, mobile |
| P8 Moderation, notifications | Astra | P7 | M | mobile |
| P9 Library, admin metrics, polish | Opus | P8 | M | P10 |
| P10 Tests and security | Astra | P8 | M | P9 |
| P11 Launch | Opus and Nafew | P9, P10 | S | mobile |

**Rough calendar:** Astra's line (P2 → P3 → P4 → P5 → P7 → P8 → P10) is the critical path, about 9–10 weeks before launch with review time. Opus fills the gaps with reviews and the mobile app. Agents can move faster than these sizes; review and Nafew's testing set the real pace.

### P0 Foundation (Opus, S) — done 19 December 2026, see `docs/handoff/P0-opus.md`

1. Commit the local setup to `main`; create `opus` and `astra`; block pushes to the Roost `upstream`.
2. Write `AGENTS.md` (rules for every agent), point `CLAUDE.md` to it, add `DESIGN.md` and this plan.
3. Create `src/features/` with one folder per feature (`join`, `leagues`, `directory`, `profile-business`, `contacts`, `points`, `checklist`, `requests`, `moderation`, `library`, `me`, `leaderboard`, `admin-powerbase`), each with a stub page.
4. Register every new route, nav item and admin page now, behind feature flags in `src/config/app.ts`, so later phases only fill in folders.
5. Register server router stubs (`server/src/routes/join.ts`, `invites.ts`, `qr.ts`, `requests.ts`, `moderation.ts`) in `server/src/index.ts`.
6. Unhook the features to hide (section 2) from routes, navigation and the admin menu; turn them off in `site_settings` with a migration. (Updated 19 December 2026: they are registered again behind flags that are off, so no code is lost, and chat is on.)
7. Add known dependencies once: `motion`, `canvas-confetti`, `qrcode`, `@types/canvas-confetti`, `@types/qrcode`.
8. Add `supabase/seed.sql` (empty skeleton) and `scripts/dev/alt-supabase.sh` for the second local stack.
9. Write the **reward contract** (`docs/REWARD_CONTRACT.md`): the `point_activities` action types and the `achievements` keys the engine must emit, which the screens listen to.

**Done when:** the app runs with only the kept features visible, all stub routes open, both branches exist, and `npm run check` passes.

### P1 Brand, design kit and shell (Opus, L) — done 19 December 2026; logo and design system approved by Dylan; see `docs/handoff/P1-opus.md`

1. HONEST tokens in `tailwind.config.js` and `src/index.css` for Night (default) and Day; fonts; restyle Roost's shared classes (`.btn`, `.card`, `.input`, `.badge`) so older screens pick up the look at once.
2. `src/ui/` components and `src/game/` reward layer: confetti, coin burst, points toast, celebration overlay, badge reveal, podium reveal, Web Audio sounds, the sound toggle, reduced-motion handling, and the `useRewards()` hook that listens to Realtime.
3. Shell: top bar with the points pill and streak flame, the phone bottom tab bar, desktop side navigation, the auth layout with the nebula backdrop.
4. Branding: PowerBase logo and favicon drafts for Dylan's approval, then the full icon set, `site.webmanifest`, social image, `index.html` title and meta tags, `site_settings` values, and `server/src/services/email-theme.ts`. Remove Roost logos and demo images.
5. `/design-kit` page that shows every component and fires every celebration.

**Done when:** every remaining Roost screen shows the HONEST look in Night and Day; the design kit page works on a phone; the logo and icon are approved by Dylan.

### Classrooms (Opus) — done 22 December 2026, see `docs/handoff/classrooms-opus.md`

Roost's classrooms are back as their own section. Rules for later phases:

- A query for leagues must filter `groups.kind = 'league'` (`getGroups({ kind: 'league' })`). Without it, classrooms appear in league lists.
- Link to a group with `groupPath()` from `src/lib/groupKind.ts`, never a fixed `/leagues/` path.
- Posts in a classroom stay in its Discussion tab and out of the community feed. P5 needs nothing extra: classroom posts and lesson comments follow the same point rules and caps, and completing a lesson earns no points unless Dylan asks for it.
- P8 reporting covers classroom posts and lesson comments too.

### Calendar (Opus) — done 23 December 2026, see `docs/handoff/calendar-opus.md`

- Answering an event earns no points. P5 keeps `trigger_event_attendance_points()` silent.
- P8 adds the missing messages: a new event in my league or classroom, and `event_reminder` before an event I answered Going or Maybe to (the type exists, nothing sends it yet).

### P2 Tidy-up, leagues and data foundation (Astra, M)

Rewritten 19 December 2026: hide, never delete (section 2). Opus has already registered every hidden Roost feature behind a flag that is off and switched chat on, so P2 deletes nothing.

1. **Tidy the kept screens, don't delete.** With `PB_FEATURES.payments` off, no kept screen may show premium, "Pro", upgrade or subscription prompts. Wrap them in the flag; leave the code. Known places: the premium-league option in `src/components/groups/CreateGroupModal.tsx`, the premium lock and `/upgrade` link in `src/components/groups/GroupCard.tsx`, and `ProBadge` in `src/components/members/MemberCard.tsx`. Search for others (`isPremium`, `ProBadge`, `Crown`, `/upgrade`). Also rename leftover "classroom" wording and `/classrooms/` links in kept screens to leagues (`/leagues/`).
2. **No drops in the database.** Do not drop or empty any Roost table, function or policy. If a Roost rule must behave differently, override it in a new migration (`CREATE OR REPLACE`) and say so in the handoff note.
3. **Leagues:** seed ESMG, SFLBL, DFWBL and MIBL as groups (not premium); only admins create groups; a member can join several; every post belongs to one league; the feed can filter by league (`league` logic and a plain filter control from `src/ui/`).
4. **Lookup tables, admin-editable:** `trades` (8 regional trades, 5 ESMG expert subjects, "Other") and `markets` (areas per league).
5. **`seed.sql`:** demo members, posts in every league, trades, markets, and two or three short demo chats between members so the Messages screen is not empty.
6. **Chat check:** two demo members can message each other in real time; the unread count in the top bar updates. Report anything broken in the handoff note (fixing chat's look is Opus's P9).

**Done when:** no Roost file or table was deleted, and each hidden feature still comes back when its flag is turned on (spot-check one, then turn it off again); no premium or upgrade prompt shows anywhere while payments are off; `npx supabase db reset` builds a clean database with demo data; posts carry a league; chat works between two demo members; `npm run check` passes, hidden features' tests included.

### P3 Joining, approval, invites and QR (Astra, L)

1. Sign in with an email code (Supabase one-time code). Hide the password sign-up and sign-in screens behind `PB_FEATURES.passwordAuth` (added by Opus: on in development, off in production); do not delete them. Email templates for the code go in `supabase/templates/` with `[auth.email.template.*]` entries in `supabase/config.toml` (Astra may edit the auth sections of that file in P3).
2. Application flow (screen plan in DESIGN.md §8): find, offer or both; leagues; trade and primary area if offering; the value question (1–2 sentences); how you heard about us; source code from the QR link.
3. `member_status` (pending, approved, declined) enforced in the database: pending members can read rules and the library only. Chat is for approved members only: tighten the `messages` policies in a new migration so pending, declined, banned or removed accounts can neither send nor read.
4. Admin approval queue with approve and decline; email and in-app notice on the decision.
5. Email invites from admins (server route using the Supabase invite API): invited people skip the queue, get the "Invited by Dylan" mark, an unlocked full profile and the week-one exemption. Invites expire after 14 days and can be resent.
6. QR sources: admin creates a labelled source and downloads its QR code (PNG and SVG); the join count per source is stored.

**Done when:** a stranger can apply from a QR link on a phone, an admin approves on desktop, and the member lands in the feed; an invited email goes straight in.

### P4 Business profiles, directory and saved contacts (Astra, L) — done 23 December 2026, see `docs/handoff/P4-astra.md`

1. Profile fields: offer or seek, trade, primary area, up to 5 more areas, one-line offer, contact methods (phone, email, WhatsApp, Messenger; members only), bio, up to 5 photos, social links, website (badge holders and admins only).
2. Basic listing on approval; full profile at 7 days and 75 points (invitees at once). Enforce this in the database, not only in the screen.
3. Badges data: `trade_badges` (one holder per trade per league, set by admins), `verified` (admins only), `invited`.
4. Directory (replaces Members): search by name, trade, area and league; ordering: badge holders, verified and invited, full profiles, basic listings.
5. Saved contacts with a private note.
6. A "Message" button on profiles and directory cards that opens chat with that member (`/messages/<userId>`), next to the contact methods.

**Done when:** Maya can find Arif by "videographer" and "Miami", save him with a note, and nobody but Maya sees the note; a member cannot unlock the full profile early by any route.

### P5 Points engine and checklist (built on `opus`) — done 23 December 2026, see `docs/handoff/P5-opus.md`

1. Replace Roost's point triggers with Dylan's rules: comment 3 (20 characters or more, not on your own post), post 5 plus the streak bonus, first comment +5 once, reactions 0; daily caps of 10 comments and 3 posts; deleting or removing content takes its points back.
2. Streaks by Eastern Time day; admin streak restore.
3. Weekly (Monday 00:00 ET) and all-time leaderboards; a weekly job (pg_cron) awards Gold, Silver and Bronze into `achievements`.
4. Every reward in the P0 contract is emitted (`point_activities` rows and `achievements` rows).
5. Welcome checklist: 6 steps ticked automatically by real actions.
6. Week-one check on day 7 (0 / 1–25 / 26–49 / 50+), recheck on day 14, the admin review list, and the "points look wrong" report.

**Done when:** database tests (pgTAP) cover every rule and cap; a scripted week of activity produces the expected points, streaks, ranks and badges.

### P6 Game screens (Opus, L) — done 23 December 2026, see `docs/handoff/P6-opus.md`

1. Me page: big points number, this week, streak, rank, week-one ring, checklist, full-profile progress, point history, sound toggle.
2. Leaderboard: this week and all time, podium, live re-ordering, rank arrows.
3. Wire all five reward tiers to real events through `useRewards()`; the Monday ceremony.
4. Home right rail: top five this week, your streak, your checklist.

Starts on mock data from the contract while P5 is in progress; finishes after P5 merges.

**Done when:** every event in the contract triggers its tier on desktop and phone, with sound, and with reduced motion on.

### P7 Service requests (Astra, L) — done 23 December 2026, see `docs/handoff/P7-astra.md`

1. `service_requests`, `request_interests`, `request_recommendations`; a buyer has at most 3 open requests.
2. Routing: the badge holder for the trade in that league has 24 hours alone (pg_cron opens it after that); then every member with that trade whose primary or other areas include the request's area; no badge holder means open at once.
3. Providers tap "Interested" with a short note; the buyer sees interested providers' profiles, contact buttons and a "Message" button; the buyer's own contact details are never exposed (row level security). Providers cannot start a chat with the buyer from the request; the buyer messages first.
4. Admin recommendation, shown with the admin's name.
5. Follow-ups on days 3 and 7 ("Did you connect?"), closing on day 14; answers stored for the metrics.
6. Requests tab: New, Mine, For me, with the countdown ring.

**Done when:** the Maya-and-Arif story works end to end, including the 24-hour hand-off, on a phone.

### P8 Moderation and notifications (Astra, M) — done 23 December 2026, see `docs/handoff/P8-astra.md`

1. Report a post, comment, chat message or member; block a member (blocked members cannot message each other or see each other's posts, comments and profiles); admin reports queue; hide content; warnings and removals log with reasons.
2. Notification types: new chat message (Roost's, kept), application decision, invite, request routed, interest received, recommendation, follow-up, week-one messages, announcement; email for the important ones; preferences, including the 8 pm ET streak reminder (opt-out).
3. Data views for the admin metrics (members approved, requests with an interested provider within 48 hours, connections confirmed, week-two return, admin time proxy).

4. Needed by the app stores (docs/MOBILE_PLAN.md §6, B7 to B9):
   - **Account deletion** keeps the member's old posts and comments under "Former member" (deleting an account today deletes them), removes their stored files, and has a public web page where anyone can request it.
   - **A blocked-words filter** on posts, comments and messages, with a list admins can edit.

**Done when:** a reported post can be hidden by an admin and the reason is logged; each notification type reaches the right person; a blocked member is hidden everywhere; deleting an account leaves its posts under "Former member".

### P9 Library, admin metrics and polish (Opus, M) — done 23 December 2026, see `docs/handoff/P9-opus.md`

1. Library: rules, welcome guide, sales examples; Reasons We Market when Dylan approves. Classrooms are their own section (done), so the Library is for short guides to read.
2. "How PowerBase works" page.
3. Admin dashboard: the five weekly numbers and QR source counts.
4. Polish pass over every Astra screen and the chat screens (Opus owns those files during this phase; Astra works only on tests in P10). Hidden Roost screens are not restyled.

### P10 Tests and security — done 23 December 2026; see `docs/handoff/P10-security-astra.md`, `docs/handoff/P10-tests-opus.md` and `docs/TESTING.md`

Playwright end-to-end tests for each main flow; pgTAP tests for every security policy on new tables; a check that a member's private data (notes, buyer contact, pending applications, other people's chats) cannot be read by anyone else. Opus reviews the security findings.

### P11 Launch (Opus and Nafew, S)

Supabase Cloud project and migration push; production email (SMTP provider) and auth email templates; storage bucket; frontend and API hosting (decided with Nafew); domain; privacy policy and terms (text from Nafew and Dylan); backups; error monitoring; a week of internal testing with Dylan and Lexi; then Dylan's first invite wave.

## 5. Review and merge (Opus reviews Astra)

Astra finishes a phase with a **handoff note** at `docs/handoff/<phase>-astra.md`: what changed, migrations added, how to test, screenshots (phone and desktop), anything requested from Opus, known gaps. Astra commits it on `astra`, pushes `astra` to `origin`, and opens a pull request from `astra` into `main` titled `P<n>: <phase name>`, with the handoff note as its description.

Opus then, in the `PowerBase/app` folder on `main`:

1. `git fetch origin` and `git merge --no-commit --no-ff origin/astra`, then `npx supabase db reset` and regenerate types.
2. Runs `npm run check`, the feature's tests, and `npm run build`.
3. Reads every migration and security policy; checks that no other owner's files were touched.
4. Tries the flows in the browser at 375 px and desktop, in Night and Day.
5. Checks the screens against DESIGN.md.
6. Either commits the merge, pushes `main` (which closes the pull request) and tells Nafew, or aborts and writes `docs/handoff/<phase>-review.md` with numbered fixes, also posted as a review comment on the pull request. Astra fixes on `astra`, pushes, and asks again.
7. After every merge, both branches take `main` back: `git fetch origin && git merge origin/main`.

A phase is never half-merged.

## 6. Mobile app, iOS and Android (Opus, 100%)

**Decided by Nafew on 23 December 2026:** one Expo (React Native) app for iPhone and Android, in `mobile/`. This replaces the earlier iOS-only SwiftUI app. The full plan is **[MOBILE_PLAN.md](MOBILE_PLAN.md)**: scope, screens, technology, backend work, phases M0 to M9, testing and store release.

| Mobile phase | Needs on `main` |
| --- | --- |
| M0 Setup, M1 Sign-in and join, M2 Feed, M3 Chat and push, M4 Classrooms and calendar | Nothing more; can start now |
| M5 Directory and profiles | P4 |
| M6 Game | P5, P6 |
| M7 Requests | P7 |
| M8 Safety and polish | P8 |
| M9 Beta and stores | P11 (web live first) |

The web comes first when web reviews and app work compete for time.

## 7. Suggested order for Nafew

1. Approve this plan and DESIGN.md.
2. Opus: P0. Then start Opus on P1 and Astra on P2 at the same time.
3. Astra continues P3 → P4 → P5 → P7 → P8 → P10, one handoff and review at a time.
4. Opus: P1 → reviews → M0–M4 → P6 (when P5's contract is ready) → M5–M7 → P9 → M8 → P11 → M9. Reviews of Astra's phases come first.
5. Wait points: P6 cannot finish before P5 merges; P7 waits for P4 and P5; P9 waits for P8.

## 8. Open items for Nafew

- Hosting choice for the API server at launch (P11).
- Privacy policy and terms text (P11).
- Apple and Google developer accounts: start now (docs/MOBILE_PLAN.md §9.1). Push on a real iPhone needs the Apple one by M3.
