# P0 — Foundation (Opus)

## What changed

- **Feature flags:** `src/config/features.ts`. Every PowerBase screen has a flag (`VITE_FEATURE_<NAME>`). Unset flags are on in development and off in production builds. Messages, Calendar and Explore are hidden by default everywhere.
- **Feature folders:** `src/features/` with a placeholder page per screen (`_shared/PhaseStub.tsx`). The map of folders, owners, phases, routes and flags is in `src/features/README.md`.
- **Routes (`src/App.tsx`):** every PowerBase route is registered and ends in `/*`, so phases add sub-pages inside their own folder. "Classrooms" are now `/leagues`; old `/classrooms/...` links redirect. Showcase, Roadmap, Activations and Live Room routes are gone; Messages, Calendar and Explore sit behind their flags.
- **Navigation (`src/components/navigation/items.ts`):** Home, Directory, Requests, Alerts, Me, Leaderboard, Library. Items carry `pbFeature` and `tab` (the five phone tabs for P1). The top bar no longer shows Messages or the Live button.
- **Admin menu (`src/layouts/AdminLayout.tsx`):** Subscriptions, Activations, Showcases and Live Room removed; PowerBase admin pages added behind flags.
- **Server (`server/src/index.ts`):** routers `/api/join`, `/api/invites`, `/api/qr`, `/api/requests`, `/api/moderation` registered (they answer 501 until their phase). Stripe, Activations and Live Room routers are no longer mounted.
- **Reward contract:** `docs/REWARD_CONTRACT.md` (first written as `src/game/CONTRACT.md`) and `src/game/contract.ts`. This is what the P5 points engine must write and what the P6 screens read.
- **Dependencies:** `motion`, `canvas-confetti`, `qrcode` and their types.
- **Local tooling:** `supabase/seed.sql` skeleton (Astra fills it in P2); `scripts/dev/alt-supabase.sh` runs a second Supabase stack on ports 553xx for a parallel worktree (tested: both stacks together use about 4.2 GB in Docker); auth redirect URLs for ports 5174 and 5175.
- **Handoff notes:** `docs/handoff/README.md` with the template.

## Migrations added

- `20261219120000_opus_p0_feature_settings.sql`: sets the Live Room, Activations, Roadmap and Showcase site settings to `disabled`.

## How to test

1. `npx supabase db reset` (or `npx supabase migration up --local` to keep your data), then `npm run dev:all`.
2. Sign in. The sidebar shows Home, Directory, Requests, Alerts, Me, Leaderboard and Library; each placeholder names its phase and owner.
3. `/admin` lists the PowerBase admin pages; each opens its placeholder.
4. `/showcase`, `/roadmap`, `/activations`, `/live`, `/messages`, `/calendar` and `/explore` show "Page not found".
5. `/classrooms/anything` redirects to `/leagues/anything`.
6. `curl localhost:3000/api/join` answers 501; `/api/live-room`, `/api/activations` and `/api/stripe` answer 404.

Checked: `npm run check` (14 files, 68 tests), `vite build`, `server` build, and the steps above in the browser.

## For Astra (P2)

> **Updated 19 December 2026 (Nafew's decision): hide, never delete.** The earlier list of files to delete is withdrawn. Opus has registered Showcase, Roadmap, Live Room, Activations, Stripe/premium, Calendar and Explore again behind flags that are off (`src/config/features.ts`, server `FEATURE_*`), and switched chat on for every member. The current P2 is in `docs/DEV_PLAN.md` §4.

- Delete nothing. Leave the hidden features' pages, components, services, hooks, server routes and tables as they are.
- Premium prompts in kept screens: wrap them in `PB_FEATURES.payments` (off), don't remove them: `GroupCard.tsx` and `GroupDetail.tsx` (premium lock, `/upgrade`), `CreateGroupModal.tsx` (premium option), `MemberCard.tsx` (`ProBadge`), `SideNav`'s locked items if any show.
- Links in kept screens, in files you own during P2: `PostFeed.tsx` (`/explore`: show only when `PB_FEATURES.explore` is on), `GroupHeader.tsx`, `CompactGroupHeader.tsx`, `GroupSettings.tsx`, `GlobalSearch.tsx`, `LeaderboardCard.tsx` and `Leaderboard.tsx` (`/classrooms/...` works through the redirect but should become `/leagues/...`).
- `MemberCard.tsx` and `Profile.tsx` message buttons now work (chat is on): keep them.
- Home's Live banner: `useLiveStatus` no longer polls while `liveRoom` is off, so the 404 is gone; leave the banner code.

## Requests for Astra

None.

## Known gaps

- Branding, colours and the phone tab bar are P1 (Opus). The app still looks like Roost.
- The production build shows only Home and Leaderboard until the release turns the flags on, which is intended.
