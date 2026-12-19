# PowerBase Development Plan

Updated 19 December 2026. Product decisions come from `docs/product/17_PowerBase_Plan_BN.md` (full spec: `docs/product/01`–`16`); design rules from `docs/DESIGN.md`; the base code is a fork of Roost (`upstream` remote, never pushed to).

## 1. Team and branches

| Who | Branch | Share | Owns |
| --- | --- | --- | --- |
| **Astra** (GPT, Codex) | `astra` | About 60% of the web | Most features: joining, leagues, profiles, directory, points engine, requests, moderation, cleanup |
| **Opus** (Claude) | `opus` | About 40% of the web, 100% of iOS | Foundation, design system, branding, game layer, shell, dashboards, reviews and merges, launch, the iOS app |
| **Nafew** | `main` | | Decides, tests, approves merges, provides accounts and keys |

- **Hub repository:** https://github.com/nafew0/powerbase (remote `origin`). Roost stays as `upstream`, which is never pushed to.
- Only three branches: `main`, `opus`, `astra`. No `dev` branch. Each developer pushes only their own branch; only Opus pushes `main`, after review.
- Astra's work reaches `main` only through Opus's review (section 5).
- Opus's own work reaches `main` after Nafew's OK. Astra may give Opus's branch a second look when asked.
- After anything merges into `main`, both branches merge `main` back in before starting new work: `git merge main`. Never rebase a branch someone else has reviewed.

## 2. What happens to Roost's existing features

| Roost feature | Decision | Who |
| --- | --- | --- |
| Feed, posts, comments, reactions, mentions | **Keep**, add leagues and reporting | Astra |
| Groups ("Classrooms") | **Repurpose** as the four **leagues**; only admins create them | Astra |
| Classroom "learn" mode (modules, lessons) | **Repurpose** as the **Library** (HONEST guides) | Opus |
| Members page | **Repurpose** as the **Directory** | Astra |
| Profiles | **Extend** with business fields and the basic/full split | Astra |
| Leaderboard and points | **Rebuild** with Dylan's rules (engine: Astra; screens: Opus) | Both, by phase |
| Notifications (in-app and email) | **Keep and extend** | Astra |
| Announcements, admin users, content, categories, backups, site settings, bans, 2FA, account deletion | **Keep** | |
| Search | **Keep**, point it at members, posts and requests | Astra |
| Follows | **Keep**, low priority | |
| Messages (direct chat) | **Hide** for v1 (feature flag); revisit in v2 | Opus hides |
| Calendar and events | **Hide** for v1; announcements cover events | Opus hides |
| Explore | **Hide**; Home covers it | Opus hides |
| Guide page | **Replace** with "How PowerBase works" | Opus |
| Showcase, Live Room, Roadmap and Issues, Activations, Stripe, subscriptions, premium, Upgrade | **Remove** (code, routes, tables). Activations stores WordPress passwords in plain text and must go. | Opus unhooks, Astra deletes |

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
| `ios/` | Opus | |
| Existing Roost files under `src/components`, `src/pages`, `src/services` | The owner listed for the current phase in section 4 | One owner at a time; ownership passes only at a merge |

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
| `PowerBase/app-opus` (git worktree) | `opus` | 5174 | 3001 | shares the default stack |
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
| P4 Profiles, directory, contacts | Astra | P3 | L | P1 end, iOS i0 |
| P5 Points engine and checklist | Astra | P4 | L | P6 start (against the contract) |
| P6 Game screens | Opus | P1, P5 contract (merged P5 to finish) | L | P5, P7 |
| P7 Service requests | Astra | P4, P5 | L | P6, iOS |
| P8 Moderation, notifications | Astra | P7 | M | iOS |
| P9 Library, admin metrics, polish | Opus | P8 | M | P10 |
| P10 Tests and security | Astra | P8 | M | P9 |
| P11 Launch | Opus and Nafew | P9, P10 | S | iOS |

**Rough calendar:** Astra's line (P2 → P3 → P4 → P5 → P7 → P8 → P10) is the critical path, about 9–10 weeks before launch with review time. Opus fills the gaps with reviews and the iOS app. Agents can move faster than these sizes; review and Nafew's testing set the real pace.

### P0 Foundation (Opus, S) — done 19 December 2026, see `docs/handoff/P0-opus.md`

1. Commit the local setup to `main`; create `opus` and `astra`; block pushes to the Roost `upstream`.
2. Write `AGENTS.md` (rules for every agent), point `CLAUDE.md` to it, add `DESIGN.md` and this plan.
3. Create `src/features/` with one folder per feature (`join`, `leagues`, `directory`, `profile-business`, `contacts`, `points`, `checklist`, `requests`, `moderation`, `library`, `me`, `leaderboard`, `admin-powerbase`), each with a stub page.
4. Register every new route, nav item and admin page now, behind feature flags in `src/config/app.ts`, so later phases only fill in folders.
5. Register server router stubs (`server/src/routes/join.ts`, `invites.ts`, `qr.ts`, `requests.ts`, `moderation.ts`) in `server/src/index.ts`.
6. Unhook the features to hide or remove (section 2) from routes, navigation and the admin menu; turn them off in `site_settings` with a migration.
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

### P2 Cleanup, leagues and data foundation (Astra, M)

1. Delete the removed features completely: pages, components, services, tests, server routes, Stripe code, premium checks, and their tables in a migration (`_astra_remove_unused.sql`).
2. Leagues: seed ESMG, SFLBL, DFWBL and MIBL as groups; only admins create groups; a member can join several; every post belongs to one league; the feed can filter by league (`league` logic and a plain filter control from `src/ui/`).
3. Lookup tables, admin-editable: `trades` (8 regional trades, 5 ESMG expert subjects, "Other") and `markets` (areas per league).
4. `seed.sql` with demo members, posts in every league, trades and markets.

**Done when:** the removed features leave no code or tables behind; `npx supabase db reset` builds a clean database with demo data; posts carry a league.

### P3 Joining, approval, invites and QR (Astra, L)

1. Sign in with an email code (Supabase one-time code). Remove password sign-up and sign-in screens.
2. Application flow (screen plan in DESIGN.md §8): find, offer or both; leagues; trade and primary area if offering; the value question (1–2 sentences); how you heard about us; source code from the QR link.
3. `member_status` (pending, approved, declined) enforced in the database: pending members can read rules and the library only.
4. Admin approval queue with approve and decline; email and in-app notice on the decision.
5. Email invites from admins (server route using the Supabase invite API): invited people skip the queue, get the "Invited by Dylan" mark, an unlocked full profile and the week-one exemption. Invites expire after 14 days and can be resent.
6. QR sources: admin creates a labelled source and downloads its QR code (PNG and SVG); the join count per source is stored.

**Done when:** a stranger can apply from a QR link on a phone, an admin approves on desktop, and the member lands in the feed; an invited email goes straight in.

### P4 Business profiles, directory and saved contacts (Astra, L)

1. Profile fields: offer or seek, trade, primary area, up to 5 more areas, one-line offer, contact methods (phone, email, WhatsApp, Messenger; members only), bio, up to 5 photos, social links, website (badge holders and admins only).
2. Basic listing on approval; full profile at 7 days and 75 points (invitees at once). Enforce this in the database, not only in the screen.
3. Badges data: `trade_badges` (one holder per trade per league, set by admins), `verified` (admins only), `invited`.
4. Directory (replaces Members): search by name, trade, area and league; ordering: badge holders, verified and invited, full profiles, basic listings.
5. Saved contacts with a private note.

**Done when:** Maya can find Arif by "videographer" and "Miami", save him with a note, and nobody but Maya sees the note; a member cannot unlock the full profile early by any route.

### P5 Points engine and checklist (Astra, L)

1. Replace Roost's point triggers with Dylan's rules: comment 3 (20 characters or more, not on your own post), post 5 plus the streak bonus, first comment +5 once, reactions 0; daily caps of 10 comments and 3 posts; deleting or removing content takes its points back.
2. Streaks by Eastern Time day; admin streak restore.
3. Weekly (Monday 00:00 ET) and all-time leaderboards; a weekly job (pg_cron) awards Gold, Silver and Bronze into `achievements`.
4. Every reward in the P0 contract is emitted (`point_activities` rows and `achievements` rows).
5. Welcome checklist: 6 steps ticked automatically by real actions.
6. Week-one check on day 7 (0 / 1–25 / 26–49 / 50+), recheck on day 14, the admin review list, and the "points look wrong" report.

**Done when:** database tests (pgTAP) cover every rule and cap; a scripted week of activity produces the expected points, streaks, ranks and badges.

### P6 Game screens (Opus, L)

1. Me page: big points number, this week, streak, rank, week-one ring, checklist, full-profile progress, point history, sound toggle.
2. Leaderboard: this week and all time, podium, live re-ordering, rank arrows.
3. Wire all five reward tiers to real events through `useRewards()`; the Monday ceremony.
4. Home right rail: top five this week, your streak, your checklist.

Starts on mock data from the contract while P5 is in progress; finishes after P5 merges.

**Done when:** every event in the contract triggers its tier on desktop and phone, with sound, and with reduced motion on.

### P7 Service requests (Astra, L)

1. `service_requests`, `request_interests`, `request_recommendations`; a buyer has at most 3 open requests.
2. Routing: the badge holder for the trade in that league has 24 hours alone (pg_cron opens it after that); then every member with that trade whose primary or other areas include the request's area; no badge holder means open at once.
3. Providers tap "Interested" with a short note; the buyer sees interested providers' profiles and contact buttons; the buyer's own contact details are never exposed (row level security).
4. Admin recommendation, shown with the admin's name.
5. Follow-ups on days 3 and 7 ("Did you connect?"), closing on day 14; answers stored for the metrics.
6. Requests tab: New, Mine, For me, with the countdown ring.

**Done when:** the Maya-and-Arif story works end to end, including the 24-hour hand-off, on a phone.

### P8 Moderation and notifications (Astra, M)

1. Report a post, comment or member; block a member; admin reports queue; hide content; warnings and removals log with reasons.
2. Notification types: application decision, invite, request routed, interest received, recommendation, follow-up, week-one messages, announcement; email for the important ones; preferences, including the 8 pm ET streak reminder (opt-out).
3. Data views for the admin metrics (members approved, requests with an interested provider within 48 hours, connections confirmed, week-two return, admin time proxy).

**Done when:** a reported post can be hidden by an admin and the reason is logged; each notification type reaches the right person.

### P9 Library, admin metrics and polish (Opus, M)

1. Library from the learn-mode code: rules, welcome guide, sales examples; Reasons We Market when Dylan approves.
2. "How PowerBase works" page.
3. Admin dashboard: the five weekly numbers and QR source counts.
4. Polish pass over every Astra screen (Opus owns those files during this phase; Astra works only on tests in P10).

### P10 Tests and security (Astra, M)

Playwright end-to-end tests for each main flow; pgTAP tests for every security policy on new tables; a check that a member's private data (notes, buyer contact, pending applications) cannot be read by anyone else. Opus reviews the security findings.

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

## 6. iOS app (Opus, 100%)

**Stack:** native SwiftUI app for iOS 17+, using `supabase-swift` against the same Supabase backend. Every rule already lives in the database, so the app is a client and adds no new business logic. Code lives in `ios/` in this repository. It needs Xcode, the iOS Simulator (available here) and, for TestFlight, an Apple Developer account.

| Phase | Builds | Needs (merged on `main`) |
| --- | --- | --- |
| i0 Setup | Xcode project, design tokens and fonts from DESIGN.md, sound and haptics engine, email-code sign-in, the application flow and waiting screen | P1, P3 |
| i1 Feed | Home feed, league filter, post, comment, react, images | P2 |
| i2 Directory | Directory, profiles (basic and full), saved contacts | P4 |
| i3 Game | Me page, leaderboard, all reward tiers with haptics, Monday ceremony | P5, P6 |
| i4 Requests | New, Mine, For me, countdown, interest, follow-ups | P7 |
| i5 Safety and push | Report and block (required by Apple for apps with posts), account deletion, push notifications (APNs, needs a `device_tokens` table and a sender, owned by Opus) | P8 |
| i6 Release | TestFlight with Dylan and Lexi, App Store submission | P11 (web live first) |

iOS work fills Opus's time while Astra builds P4 to P10. The web launch comes first; the iOS release follows it.

## 7. Suggested order for Nafew

1. Approve this plan and DESIGN.md.
2. Opus: P0. Then start Opus on P1 and Astra on P2 at the same time.
3. Astra continues P3 → P4 → P5 → P7 → P8 → P10, one handoff and review at a time.
4. Opus: P1 → reviews → i0 → P6 (when P5's contract is ready) → i1/i2 → P9 → i3–i5 → P11 → i6.
5. Wait points: P6 cannot finish before P5 merges; P7 waits for P4 and P5; P9 waits for P8.

## 8. Open items for Nafew

- Hosting choice for the API server at launch (P11).
- Privacy policy and terms text (P11).
- Apple Developer account before i6.
