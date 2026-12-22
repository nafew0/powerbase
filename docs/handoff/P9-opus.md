# P9, part 1: Library, admin metrics, polish (opus branch, 23 December 2026)

Part 2 covers the files P8 owned at the same time: feed, chat, post page, profile, settings and alerts. The list for it is below.

## What changed

- **Library** (`/library`): community rules, welcome guide and sales examples, with reading time, a list of parts and the next guide. The rules end with "I have read the rules", which ticks the checklist step for real.
- **Admin, Library** (`/admin/library`): write, order, publish and hide guides. Every saved text is kept and can be brought back. Text that was not saved survives a closed tab. Two admins cannot overwrite each other without being told.
- **Applicants** read the rules and the welcome guide at `/join/library`, and `/join/how-it-works`. The database gives them no other guide.
- **How PowerBase works** (`/how-it-works`) replaces Roost's Guide in the account menu. `/guide` leads there.
- **Admin, Weekly metrics** (`/admin/metrics`): the five numbers of document 17 for eight finished weeks and the running one, each with its goal and a sentence, plus QR codes and invitations.
- **Admin, Today** (`/admin`): what waits for a decision, the five numbers, last week's top five ready to paste into a post, and shortcuts. Roost's dashboard stays in the code.
- **Polish**: see the table.
- **"(edited)" on new posts with photos** is fixed. The composer calls `updatePost(id, {})` after linking photos so lists reload them, and `updatePost()` marked every call as an edit. It now does so only when something changes (`src/services/post.ts`). No P8 file had to change.

## Migrations

| File | What |
| --- | --- |
| `20261227000000_opus_library.sql` | `library_guides`, `library_guide_versions`, who reads what, and the admin functions `create_guide`, `save_guide`, `publish_guide`, `order_guides`; `rules_read_at()` |
| `20261227000100_opus_library_texts.sql` | The first three texts |
| `20261227000200_opus_metrics.sql` | `member_visits`, `admin_minutes`, `log_admin_minute()`, `admin_metrics()`, `admin_sources()`, `admin_waiting()` |

A guide is HTML from a short list of tags without attributes. The table itself refuses anything else, so the editor is not the guard. `library_guides.while_waiting` can only be set in a migration.

## Two new measures

| Number | Measure | Not in it |
| --- | --- | --- |
| Back in the second week | One row per member and New York day with the app open (`member_visits`). A trigger on `profiles.last_seen_at` writes it, so the phone app counts without a change | What they looked at |
| Admin time | Minutes with an admin page on screen and in use, per admin and day (`admin_minutes`). The page shows only the total | Chats, calls, emails, the phone app |

Nobody can read these rows through the API. Mention both in the privacy policy (P11).

## To confirm with Dylan or Lexi

1. **All three texts.** They are adapted from the hub, in our words. Dylan writes his own copy, so he may want to replace them. He can do that himself in Admin, Library.
2. **Rule 6, "Sell more than you're not selling",** is left out, because document 10 says he has not confirmed it.
3. **"Reasons We Market"** is not in the app. When he approves it: New guide, paste, Publish.
4. **Sales examples** use only the two sales stages he dictated (greeting and fact-finding). "How liquid are you?" became "How much money do you have ready for this?". The sample posts follow the structure in document 10; the words are ours.
5. **"Links to a website are for badge holders and admins"** is in the rules (document 17). Profiles enforce it. **Posts do not**: any member can still put a link in a post.
6. **Report** is in the rules, and works once P8 is merged.
7. **Approved members** leaves out admins, moderators and removed people. The second-week number keeps removed people in, because they did not come back.

## For P8 and the merge

- **Reports on Today:** add one key to `admin_waiting()` with `CREATE OR REPLACE`: `'reports', jsonb_build_object('count', …, 'oldest', …)`. The line appears by itself.
- **Dialogs:** `askFirst()` and `tell()` from `@/ui` replace `confirm()` and `alert()` (DESIGN.md §6).
- **Day theme:** `text-muted` is darker, and `text-success`, `text-warning` and `text-danger` use deeper steps on Day.

## Screens looked at

Each at 375 px and on desktop; Night and Day are spread over the two sizes for most pages, and axe checked the contrast in both.

| Screen | Changed |
| --- | --- |
| Join, waiting, declined | Round photo picker with clear errors; focus moves to each question; reading list while waiting; softer Day backdrop |
| Sign in, suspended | Tokens instead of Roost colours; "You cannot open PowerBase right now" without the red banner |
| Home | Announcement in our colours. The feed is part 2 |
| Leagues | New cards, tabs, loading and empty states |
| One league | **A phone showed no name, no Leave and no leaderboard link**; now one header on every size. "Files" and "Videos" instead of Assets and Recordings. League announcements were never shown; now they are |
| League and classroom settings, members | Tokens, labels, our dialogs |
| Classrooms, module, lesson | Tokens, our dialogs |
| Calendar | Days of other months readable |
| Directory, contacts, requests | Our dialogs; closed requests no longer faded below readable |
| Top search | Arrow keys, larger targets, a useful empty answer |
| Top bar | Counts beside the icons instead of on top of them, gold instead of red |
| Leaderboard, Me | Looked at, nothing to change |
| Admin menu | Labels, names for screen readers, contrast on Day |
| Applications, invites, QR codes | Loading and empty states, clearer words, our dialogs |
| Members (was Users) | **People waiting for approval were shown as "Active"**; phone layout; the menu was cut off by the table and is now a dialog; a role change asks first |
| Posts and comments, categories, backups | Phone layout, labels, words, our dialogs. Backups says when the list did not load |
| Announcements | **Start and end times were saved as UTC**, hours away from what the admin chose; now their own time |
| Site settings | Phone layout. Roost's brand colour picker is hidden (`BRAND_COLOR`), because it changed nothing |
| Leagues and areas, badges, points, first weeks, requests (admin) | Our dialogs, one name |
| Not found | Heading size and words |

Red "Admin" badges are now a quiet gold outline everywhere, also in the feed. The old rank badge follows the weekly badge colours.

## Part 2, after P8

- **A post's own page hides its comments** until you press the bubble, so "Say hello on the welcome post" leads to a page without a field to write in. Open them there.
- The post menu button has no name for screen readers (axe, critical).
- "Welcome post" and the pin are Roost amber, 3.05:1 on Day (axe, serious). `text-warning` fixes it.
- Avatars in the feed are white letters on a gold gradient; use `Avatar` or `MemberAvatar`.
- The composer dialog, comment form, chat and settings dialogs still use Roost's white panels, shadows and buttons.
- Native dialogs: `PostFeed`, `PostCard`, `CommentItem`, `RichTextEditor` (link address), `Profile`, `Settings` (delete account).
- "Create Post", "Edit Post", "Pinned Posts": capitals as in DESIGN.md §9.
- Chat restyle (DEV_PLAN §2).

## Checks

- Database: all 15 suites pass; new are `p9_library` (61) and `p9_metrics` (39).
- 173 unit tests, type check, lint, both builds.
- axe on 35 member and admin pages in Night and Day at 1440 and at 375 px, and on four applicant pages at 375 px in Day. No serious or critical finding outside the feed. Open dialogs were not scanned.
- In a browser: Dylan's guide flow (write, unsaved text, publish, conflict, earlier version, order, hide); an applicant reads the rules, gets no other guide through the screens or the API, is approved, and finishes all six steps, on a phone in Night and on desktop in Day. The tier 4 badge plays.
- First load, counted as in P6 (entry and shared vendor files): **229 kB**, was 255. The calendar (57 kB) and the emoji picker (75 kB) also loaded on Home, unnoticed; everything Home loads went from 483 to 321 kB.

## How to test

Reset, create the admin, `scripts/dev/db-test.sh --alt`. Then `/admin` as the admin, `/library` as Maya, `/join` as Jules, Amina or Rory. The metrics screenshots have extra history that is not in the seed.

| | |
| --- | --- |
| [Today](P9/today-1440-light.png) | [Weekly metrics](P9/metrics-1440-dark.png), [phone](P9/metrics-375-light.png) |
| [Guides](P9/guides-1440-light.png) | [Editor](P9/editor-1440-light.png) |
| [Guide](P9/guide-1440-dark.png) | [Rules for an applicant](P9/rules-375-light.png) |
| [Waiting](P9/waiting-375-light.png), [photo](P9/photo-375-light.png) | [How PowerBase works](P9/how-375-light.png) |
| [League on a phone](P9/league-375-light.png) | [Six steps done](P9/checklist-complete-375-dark.png) |

## Shared files touched

`src/App.tsx`, `src/layouts/AdminLayout.tsx` (now loaded on its own), `AuthLayout.tsx`, `TopNav.tsx`, `ProtectedRoute.tsx`, `src/index.css`, `vite.config.ts` (vendor files), `src/ui` (`DialogHost`, `dialogs`; `Modal` keeps the focus inside), `src/game/PointsPill.tsx` (name only), `supabase/seed.sql` (own section at the end), `e2e/local-admin.spec.ts` (new headings, not run), `src/types/database.ts`.

## Known gaps

- **P11:** set `VITE_FEATURE_LIBRARY`, `VITE_FEATURE_HOW_IT_WORKS` and `VITE_FEATURE_ADMIN_METRICS` to true.
- Document 17 also lets admins edit the words of the six checklist steps. Those are still in the code (`src/features/checklist/steps.ts`), and so are the texts of "How PowerBase works".
- Guides have no pictures, and a guide cannot be deleted, only hidden.
- The phone app has no Library yet (M6).
- Backups cannot be tried here: no backup storage is set up on this machine.
