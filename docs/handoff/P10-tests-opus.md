# P10, tests: browser tests of the main flows (opus branch, 23 December 2026)

One command before every release:

```bash
npm run test:e2e:local                    # on the alt stack (553xx)
npm run test:e2e:local -- --stack opus    # on the opus stack (563xx)
```

It resets that database once, builds the app as a release, starts web and API on ports of their own, runs everything and stops what it started. It refuses the default stack (543xx) and anything that is not on this computer. [docs/TESTING.md](../TESTING.md) says what to run when, how to add a test and how to read a failure.

No migration, nothing in `server/`, no new package.

## Coverage

D is desktop (1440 px), P is a phone (375 px). Every test makes its own members and things, so they run at the same time and in any order.

| Flow | Spec in `e2e/flows/` | Size |
| --- | --- | --- |
| QR link, email code, photo, questions, waiting (rules open, five other pages closed), approval, feed by itself, both emails | `join` | D P |
| Invited member: invitation, code, short welcome, "Invited by" | `join` | D P |
| Decline with a reason, on the page and in the email | `join` | D P |
| Sign in with a real code from Mailpit, wrong code, sign out | `join` | D P |
| Post with two photos, viewer, edit, delete | `feed` | D P |
| Reaction, comment, reply, edit, delete between two members, live | `feed` | D P |
| League filter, league page, "1 new post", link to one comment | `feed` | D |
| +5, streak, celebration, and all back after deleting | `rewards` | D P |
| +3 and +5 for the first comment, too short earns nothing, "while you were away" once | `rewards` | D |
| Monday ceremony once, live leaderboard | `rewards` | D P |
| Sound and motion switches stay | `rewards` | D |
| Six checklist steps, each from its link | `checklist` | D P |
| Directory search and filters, Back, save, private note, remove | `directory` | D P |
| Listing and contact methods, link rule, WhatsApp rule | `directory` | D |
| Locked and open full profile | `directory` | D P |
| Badge given and taken by an admin | `directory` | D |
| Request: holder first, 24 hours, alert, note, contact, day 3, close | `requests` | D P |
| Three open requests, admin recommendation | `requests` | D |
| Chat both ways, photo, Sent and Read | `chat` | D P |
| Unread count live, new chat from search, reported message with its neighbours only | `chat` | D |
| Block both ways on feed, profile, chat and post; unblock | `chat` | D P |
| Report, hide, points back, show again, points return, warn, record | `moderation` | D P |
| Remove a member, what they see, closed database, let back in | `moderation` | D P |
| Blocked word added, stops a post, removed | `moderation` | D |
| Alert arrives live and opens its comment | `alerts` | D P |
| Preferences; the reply is emailed | `alerts` | D |
| 19 kinds of alert, made by the real triggers and jobs, each opened | `alerts` | D |
| Classroom, module, lesson with an uploaded video that plays, complete, comment | `classrooms` | D P |
| Private classroom closed, then opened by an admin | `classrooms` | D |
| Event in two time zones, answer, reminder once | `calendar` | D P |
| Change and delete an event, link to a deleted one | `calendar` | D |
| Guide: write, publish, read; how it works | `library` | D P |
| Two admins save the same guide | `library` | D |
| Today: what waits | `admin` | D P |
| Five numbers, points with a reason, points question, first weeks, QR code and counts, league announcement, members kept out | `admin` | D |
| Delete the account in Settings and on `/delete-account`; "Former member" | `account` | D P |
| Every member page opens and nothing sticks out sideways | `release` | D P |
| Every admin page opens; no development page, no hidden Roost page, no password sign-in; first load at most 235 kB | `release` | D |
| axe: 33 screens, 5 dialogs and menus, 22 admin pages, in Night and Day | `accessibility` | D, P in Day without admin |
| Password screens with the flag on | `e2e/password`, `auth`, `branding`, `local-admin` | D |

`e2e/live-demo*.spec.ts` stay in the repository and out of the run: they need Roost's public demo site, its members and its colours.

## Run times

114 tests, four browsers, one reset, everything included. The Mac was shared with other builds and test runs all day (ten cores, load average between 3 and 80), so the time says more about the neighbours than about the suite.

| Run | Load before | Total | Result |
| --- | --- | --- | --- |
| A | 3 | 4 min 43 s | 1 failed: a mistake in a test, since corrected |
| **B, C, D: three in a row on the final version** | 15, 21, 28 | **6 min 50 s, 9 min 14 s, 5 min 10 s** | **113 passed, 1 skipped, each time** |

On a quiet Mac expect about 5 minutes, of which 20 seconds are the reset and the builds. Eight of the nine full runs before B had one or two failures, from seven causes: four were tests that met each other or did not wait for a save, one was a scan during a fade, and two were real bugs in the app (below). At a load above 40 the database itself gives up after 8 seconds, and then tests fail for that reason: use `E2E_WORKERS=2`, or wait.

First load: **226 kB** (gzip) of 235.

## Do the tests fail when a flow breaks?

One line broken for each flow, one build, then every file put back:

| Broken | Caught by |
| --- | --- |
| The waiting page no longer looks for the decision | `join`: the feed never opens |
| Deleting a post does nothing | `rewards`: the points stay |
| Contact buttons left out of a request | `requests`: the buyer sees no phone number |
| New chat messages ignored | `chat`: the answer does not arrive |
| A removed member is not sent away | `moderation`: they see no reason |
| The bell does not listen | `alerts`: no "1 unread" |
| The star saves nothing | `directory`: no private note |
| Delete account does not call the server | `account`: the account is still there |
| `VITE_FEATURE_LIBRARY` off in the release flags | `release`: `/library` does not open |

## Bugs found and fixed

| Was | How to see it before | Now | Found by |
| --- | --- | --- | --- |
| A second reaction chosen quickly after the first was lost | Slow connection: React, then Fire at once | Both are saved, in order | `feed` |
| A deleted comment stayed on open pages; a deleted post stayed on an open league page | Two browsers on one post, delete a comment | Gone at once. Realtime sends only the id of a deleted row, and the filter dropped it | `feed` |
| Words typed while a comment was being saved were thrown away | Slow connection: post a comment and start the next one at once | They stay in the field | `rewards` |
| A click on a member in the directory could be lost | Type in the search box and open a result within 0.3 seconds, while the profile page still loads | The profile opens | `directory` |
| League news stood twice on a league page, and closing one left the other | Publish an announcement for a league, open its page | Once | `admin` |
| A finished lesson said "Mark Complete" after a reload | Complete a lesson, reload | "Completed" | `classrooms` |
| "New event" from a classroom was for the whole community when pressed before the list of groups had loaded | Slow connection: `/calendar?group=…` as an admin | The classroom is chosen | `calendar`, phone |
| Loading blocks in the directory, on the leaderboard and in lesson videos had a name but no role | axe | `role="status"` | `accessibility` |
| Your own row at the bottom of the leaderboard was read out in other words than it shows | axe | Same words | `accessibility` |
| The number on a chosen tab was too pale in Day | axe, First weeks | Full colour | `accessibility` |

## Found, not changed

1. **For the database (astra):** the read rule on `group_members` asks up to three functions for every row. Counting a league with 249 members took 72 ms on the busy test computer. Home and every league page do it. Wrapping the calls in `(SELECT …)`, as P8 did for posts, should fix it.
2. `GET /api/backup/list` answers 500 when no backup storage is set up. The page says it well; the server could answer 503.

## Not covered, and why

- **Starting a stack that is off** (the script's first step) was not tried: other sessions were using both stacks. A run also wipes what the phone app's session keeps in the opus stack.
- **Real phones, Safari and Firefox.** Only Chromium. A phone's keyboard and Safari's video need a hand test in P11.
- **"A request for you"** (`request_routed`) is not opened from its alert. It leads to the same page as `request_open`, which is.
- **Backups:** no backup storage on this computer. The old test is skipped, as in P9.
- **Second step at sign-in:** switched off in `supabase/config.toml`.
- **Phone notifications:** checked in the server tests and in `mobile/`.
- **An announcement or event for the whole community:** it would reach every other test. The league and classroom versions use the same code.
- **The weekly close, day 14 and the streak rules** are in the database tests. The browser shows their results.
- **Look:** no comparison of pictures.
- **Around midnight in New York** a run can fail, because "today" changes.

## Shared files touched

`package.json` (one script; `typecheck` covers `e2e/` too), `.gitignore` (`.e2e/`), `playwright.config.ts` (leaves out the new folder), `scripts/dev/create-local-admin.sh` (`ADMIN_ENV_FILE`), `src/ui/Tabs.tsx`, `src/pages/GroupDetail.tsx`, `src/pages/Calendar.tsx`, `src/components/feed/{PostFeed,CommentSection,CommentForm,reactions}.tsx`, `src/components/groups/learn/{LessonPlayer,LessonVideo}.tsx`, `src/features/directory/DirectoryPage.tsx`, `src/features/leaderboard/LeaderboardPage.tsx`. Nothing in `src/game`.

For P11: `e2e/release.env` is the list of flags to set in hosting.
