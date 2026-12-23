# P9: Library, admin metrics, polish (opus branch, 23 December 2026)

Part 1 is the Library, the admin pages and most screens. [Part 2](#part-2-feed-chat-post-page-profile-settings-alerts) covers the files P8 owned at the same time.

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

# Part 2: feed, chat, post page, profile, settings, alerts

No migration. Everything here reads and writes what P8 left in the database.

## What changed

- **Post page** (`/post/:id`): the comments and the field are open, so "Say hello on the welcome post" can be done from its link. `?comment=<id>` brings one comment into view and marks it; alerts, reports and the admin's comment list use it. A deleted or hidden comment is said in words.
- **Feed**: new cards, one row of actions, and pinned posts as one line each above the feed. Photos open in one viewer with arrow keys and swipe. Every post can be opened from its time and title, also on a profile.
- **Composer**: its own link field, photo previews (they were empty for private files), and a question before typed text is lost. A photo taken out of a post is deleted on Save, not at once.
- **Chat**: days, messages that stand together, Sending / Sent / Read, photos of a fixed size, a phone layout that keeps the field above the keyboard, a "1 new message" button instead of jumping, drafts per chat, and an address per chat. New chats start from the saved contacts. With a keyboard, Enter sends and Shift+Enter starts a new line; Ctrl+Enter still works.
- **Profile**: header, five numbers in one row, tabs. Points are listed only for the member and the admins, because nobody else may read them; before, others saw an empty tab.
- **Settings**: photo, name, cover, sign-in and their dialogs. Alerts and blocked members kept their P8 screens.
- **Alerts and Banned page**: looked at, nothing to restyle. Only the links changed. The Banned page is untouched, because its ban code is being edited on another branch.
- **Native dialogs**: none left in screens that are on in v1. They remain in Roost's hidden Showcase, Roadmap, Live Room, Activations and Subscriptions.

## Fixed on the way

Some of these were found by reading the code, and seen working only afterwards.

| Was | Now |
| --- | --- |
| A reply to a reply showed only after a reload | Shows at once |
| Someone else's comment could stay away for up to a minute on an open post | Live |
| On a post with more than 30 comments, your own new comment disappeared again | All comments load after you post |
| Reacting on a post page rebuilt the page and lost a typed comment | Only the button changes |
| A reaction was gone after leaving Home and coming back within two minutes | Stays |
| The report and hide dialogs of a pinned post stood inside its card | In the middle of the screen (`Modal` is in `<body>` now) |
| A league feed kept for five minutes could show a blocked member again | Cleared by a block |
| "Edit" on your own posts in your profile and on the post page did nothing | Works |
| A photo sent without words arrived as the word "Attachment" until a reload | The photo arrives |
| An alert about a lesson comment opened an empty page | Opens the lesson at the comment |
| Saving a post or comment without a change marked it "(edited)" | Closes. The database decides (P8): changing only photos is not an edit |

## Speed

Measured as Maya with 14 extra posts and 31 photos, in development, where React runs each effect twice.

| | Requests before | after | Post card renders before | after |
| --- | --- | --- | --- | --- |
| Open Home | 71 | 50 | 28 | 3 |
| Scroll through it | 95 | 32 | 98 | 52 |
| Scroll back up | 23 | 0 | 44 | 0 |
| One reaction | 1 | 1 | 7 | 1 |
| A profile | 79 | 50 | 27 | 5 |

The photos come with the posts (`assets(*)` in the same query), so there is no request per post any more. The post page makes 38 instead of 32, because its comments load now. First load: **226 kB**; everything Home loads: 307 kB (321 in part 1).

## Checks

- Clean reset, types unchanged, all 20 database suites pass (none changed), 184 unit tests (8 new), type check, lint, both builds.
- axe: no serious or critical finding in 146 scans: Home, post page, chat, profile, settings, alerts, a league and `/delete-account`, with every dialog and menu opened from them, at 375 and 1440 px, in Night and in Day. The Banned page was looked at, not scanned.
- Stories in real browsers, two or three members at once: write with photos, react, comment, reply, reply to a reply, edit, delete, pin, hide and show again, report, block from a chat and from a profile, unblock, chat both ways with photos and read state, a failed message, 25 alert links (13 land on their comment; 3 belong to a post the test had deleted and say "Post not found"), lesson comments and classroom discussion, photo, cover and name, wrong password, delete an account.

## Browser tests in `e2e/`

They still described Roost's sign-in, which P3 replaced with an email code, and Roost's sample members.

| File | State |
| --- | --- |
| `auth.spec.ts`, `branding.spec.ts`, `posts.spec.ts` | Updated, pass locally |
| `local-admin.spec.ts` | Rewritten for PowerBase's admin pages and seed; passes, except the backup test |
| The backup test | Skipped unless `LOCAL_BACKUP_TESTS=true`: this machine has no backup storage. **Its button and message names are a guess** |
| `live-demo*.spec.ts` | Not run and not changed. They need Roost's public demo and check Roost's colours |

Run them with the dev servers on: `PLAYWRIGHT_BASE_URL=http://localhost:5174`, `ROOST_LOCAL_TESTS=true`, `LOCAL_ADMIN_EMAIL` and `LOCAL_ADMIN_PASSWORD` from `server/.env`, `TEST_USER_EMAIL` and `TEST_USER_PASSWORD` for a seeded member. `posts.spec.ts` leaves a post behind.

## To decide

1. **Pinned posts are one line each**, not whole cards. An admin unpins on the post's page.
2. **The feed is 672 px wide** on desktop, as DESIGN.md §5 asks. It was about 800.
3. **Post text stays at 16 px**, Roost's size. DESIGN.md said 14; I changed the document, not the text.
4. **Turning on the second step at sign-in** is switched off in `supabase/config.toml` (`auth.mfa.totp`), so Settings answers "This did not start". P11 should turn it on or hide the row.

## Shared files touched

`src/ui/Modal.tsx`, `src/ui/Avatar.tsx` (falls back to initials when a photo fails), `src/index.css`, `src/layouts/MainLayout.tsx` (new pages start at their top), `TopNav.tsx` (the bell's panel loads when pressed), `src/components/groups` (imports, lesson links, one heading less), `src/services/post.ts`, `message.ts`, `reaction.ts`, new `unread.ts`, `src/hooks/useAssetUrl.ts`, `src/features/moderation/{MoreMenu,useSafety}.tsx`, `docs/DESIGN.md`.

| | |
| --- | --- |
| [Home](P9/home-1440-dark.png), [phone](P9/home-375-light.png) | [Post page](P9/post-1440-light.png), [phone](P9/post-375-dark.png) |
| [Chat](P9/chat-1440-dark.png), [phone](P9/chat-375-light.png) | [Composer](P9/composer-375-dark.png) |
| [Profile](P9/profile-1440-light.png), [phone](P9/profile-375-dark.png) | [Settings](P9/settings-375-light.png) |

## Known gaps

- Keyboard on a phone: tested with a simulated smaller screen, not on a real iPhone or Android phone.
- A photo in chat reaches the other side one to three seconds after its message, because the two are stored one after the other. A database function that stores both would close this.
- Emails about a comment open the post, not the comment.
- Alerts about a deleted post stay in the list and lead to "Post not found".
- The list of chats is built from the last 200 messages each way, as in Roost.
- Steps two and three of the second-step dialog were seen with a made-up answer from the server (see "To decide").
