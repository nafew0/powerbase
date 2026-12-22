# PowerBase features

Every PowerBase screen lives in one folder here. Phase 0 registered all of their routes, navigation items, admin menu items and server routers, so a phase only works inside its folders. Routes end in `/*`, so a feature adds its own sub-pages with a nested `<Routes>` inside its page.

Flags are in `src/config/features.ts` (`VITE_FEATURE_<NAME>`). Unset flags are on in development and off in production builds.

| Folder | Owner | Phase | Routes | Flag |
| --- | --- | --- | --- | --- |
| `join/` | Astra | P3 | `/join/*` (public), `/admin/applications/*`, `/admin/invites/*`, `/admin/qr/*` | `join`, `adminApplications`, `adminInvites`, `adminQr` |
| `leagues/` | Astra | P2 | `/admin/leagues/*`; members use `/leagues`, `/leagues/:slug` (Roost group pages) | `leagues`, `adminLeagues` |
| `directory/` | Astra | P4 | `/directory/*` | `directory` |
| `profile-business/` | Astra | P4 | `/admin/badges/*`; business fields extend `/profile/:username` | `adminBadges` |
| `contacts/` | Astra | P4 | `/contacts/*` | `contacts` |
| `points/` | Opus | P5, done | `/admin/points/*`, `/admin/week-one/*`; `PointsReportDialog` for the Me page (P6) | `adminPoints`, `adminWeekOne` |
| `checklist/` | Opus | P5, P6, done | shown inside Me and Home | — |
| `requests/` | Astra | P7, done | `/requests/*`, `/admin/requests/*` | `requests`, `adminRequests` |
| `moderation/` | Astra | P8 | `/admin/reports/*` | `adminReports` |
| `alerts/` | Astra | P8 | `/alerts/*` | `alerts` |
| `me/` | Opus | P6, done | `/me/*`; `GameRail` and `GameStrip` for Home | `me` |
| `leaderboard/` | Opus | P6, done | `/leaderboard`, `/leagues/:slug/leaderboard`; `TopFiveCard` for right rails. Roost's page stays in `src/pages/` | — |
| `classrooms/` | Opus | done | `/classrooms`; `/classrooms/:slug` and its settings use the shared group pages with `kind="classroom"` | `classrooms` |
| `library/` | Opus | P9, done | `/library/*`, `/how-it-works`, `/admin/library/*`; applicants read them under `/join/library/*` and `/join/how-it-works` | `library`, `howItWorks` |
| `admin-powerbase/` | Opus | P9, done | `/admin` (what waits), `/admin/metrics/*` | `adminMetrics` |
| `design-kit/` | Opus | P1 | `/design-kit/*` (development only) | `designKit` |
| `_shared/` | Opus | P0 | `PhaseStub` placeholder | — |

Server routers registered in `server/src/index.ts`: `/api/join` (`routes/join.ts`), `/api/invites` (`routes/invites.ts`), `/api/qr` (`routes/qr.ts`), `/api/requests` (`routes/requests.ts`), `/api/moderation` (`routes/moderation.ts`). They answer 501 until their phase fills them in.

Need a route, navigation item, flag or dependency that is not here? Ask in your handoff note instead of editing the shell files (docs/DEV_PLAN.md §3.1).

Roost features hidden for v1 (Explore, Showcase, Roadmap, Live Room, Activations, Stripe and premium) keep their pages under `src/pages/` and their routers in `server/src/routes/`, registered behind flags that are off. Do not delete them (docs/DEV_PLAN.md §2). Direct chat (`/messages`, Roost's `src/pages/Messages.tsx`) is on for v1, and so is the calendar (`/calendar`, `src/pages/Calendar.tsx`).
