# P8: Moderation and notifications

## What changed

- **Reports**: every post, comment (also in classrooms and under lessons), chat message and member has "Report" behind the three dots. `/admin/reports` has the open queue, handled reports, the log and the blocked words.
- **Hiding**: an admin hides a post or comment with a reason. Everyone but the writer and the admins stops seeing it, its points go back, and the writer reads why. Showing it again reverses all of that.
- **Blocking**: two members disappear for each other. The list with Unblock is in Settings, Privacy.
- **Blocked words and links**: checked in the database, with a sentence that tells the writer what to change.
- **Alerts** (`/alerts` and the bell): one list, grouped by day, live, with a count on the phone tab.
- **Emails and preferences**: Settings, Notifications. The server sends waiting emails twice a minute.
- **Account deletion** in Settings and on the public page `/delete-account`, which proves the email address with a code.
- **Speed**: with 2,000 posts and 10,000 comments, `feed_page()` went from 520 ms to 24 ms, the web feed query from 430 ms to about 10 ms, and counting all comments from 5.2 s to 8 ms.

## Migrations

| File | What |
| --- | --- |
| `20261227100000_astra_p8_types.sql` | New alert types |
| `20261227100100_astra_p8_visibility.sql` | Schema `private`, blocks, hidden columns, read rules, guards |
| `20261227100200_astra_p8_moderation.sql` | Reports, log, blocked words, links |
| `20261227100300_astra_p8_alerts.sql` | Alert rules, preferences, new alerts, reminders, email queue |
| `20261227100400_astra_p8_deletion.sql` | Deleting an account |

**How the read rules work.** Functions in the schema `private` answer "which groups may I read" and "who is hidden from me". Policies call them as `(SELECT private.x())`, so they run once per query. The API does not expose that schema, so nobody can ask who blocked them. Comments, reactions, votes and photos ask their post's own policy. **A new table that shows members needs a policy with `private.hidden_members()`**, and a new function that hands out data must be added to the sweep in `p8_visibility.sql`, or that test fails.

**How alerts work.** `prepare_notification()` runs on every insert into `notifications`. It drops alerts between blocked members, to people who left, or that are turned off, and decides about the email. A new type needs a row in `alert_rules`, a row in `push_rules` if phones get it, and an icon in `src/features/alerts/kinds.ts` (a unit test checks the icon).

## Decisions to confirm

1. **Only PowerBase admins review reports.** Document 17 puts review by moderators in version 2, so the Reports menu item is gone for them. They can still delete posts, as in Roost, but do not see hidden ones.
2. **A reported chat message** shows admins that message and two before and two after. Never the chat.
3. **An admin who is reported** sees the report, not who sent it, and cannot decide about it.
4. **Admins, moderators, and managers of a shared league or classroom cannot be blocked.** The dialog offers reporting instead. An older block stops working if one side becomes one of these.
5. **After a block the old chat is hidden for both**, and comes back after unblocking. Follows between the two and alerts from each other are deleted for good.
6. **Leaderboards still show a blocked member's name**, and a mention typed under someone else's post stays as text.
7. **Links**: document 17 names posts only. Comments follow the same rule, otherwise the link moves one line down. Managers may link in their own classroom. Chat is free.
8. **Deleting an account** removes the photos of old posts too; the text stays. A chat disappears for both sides. A member who was removed leaves a fingerprint of the email address, the reason and the date, and admins get an alert if that address applies again.
9. **Classrooms, lessons, events and announcements** of an admin who leaves stay, with their files. The last superadmin cannot leave.
10. **A pinned post by an admin is an announcement** to its league. Pinning a member's post is not.
11. **Emails** start on, except the streak reminder. Reactions, followers and new events are never emailed. A chat email waits ten minutes, says who, and never what.
12. **A streak of one day** also gets the 8 pm reminder.
13. **Reports, 20 a day** per member. Members can no longer edit posts of others, also not as league managers.

## For other phases

- **Phone app (M8):** call `report_item(p_kind, p_target, p_reason, p_note)`, `block_member(p_member)`, `unblock_member(p_member)`, `my_blocked_members()`. Reasons are in `src/features/moderation/api.ts`. Show the message of errors with code `P0001` as it is. Authors with the username `former_member` have no profile. New push topics: `announcements`, `streak`, `reports`. Own hidden posts are not marked in `feed_page()`, because its columns had to stay; read `posts.hidden_at`. Links in alerts can now be `/calendar?event=<id>`, `/classrooms/<slug>?lesson=<id>`, `/library` and `/?compose=1`.
- **P9:** warnings link to `/library`. Members are `member_status = 'approved'`; the former member is not. For the metrics, `moderation_log` holds every decision.
- **P10:** the sweep in `p8_visibility.sql` can be reused for other "cannot see" rules.
- **P11:** set `VITE_FEATURE_ALERTS` and `VITE_FEATURE_ADMIN_REPORTS` to true. Put the live domain in `site_settings`, key `own_hosts`, or links to PowerBase itself count as external. Give the stores `https://<domain>/delete-account`. `NOTIFICATION_EMAILS=false` turns alert emails off.

## How to test

Reset, create the admin, then `scripts/dev/db-test.sh --alt` (18 suites; the five for P8 have 279 checks) and `cd server && node --test test/*.cjs` after `npm run build:server`.

Seen in browsers, at 375 and 1440 px, Night and Day: Ella reports Noah's post; Sara hides it; Noah's points go from 62 to 57 and back; Maya blocks Arif, and nine pages plus the search are clean on each side; 18 alert links open; Arif deletes his account in Settings; Omar, removed by an admin, deletes his with a code. Fourteen kinds of email reached the right inbox in Mailpit once each. Real actions caused twelve of them; the week-one one was inserted by hand, and the streak job was called with 8:01 pm as its clock. `request_open` was not emailed in this run; it shares the rule of the other request types. Six stored files were gone after the deletion, and so was a photo Maya had sent him.

| | |
| --- | --- |
| [Report, 375 px](P8/report-375-dark.png) | [Queue, 375 px](P8/reports-375-light.png) |
| [Queue, 1440 px](P8/reports-1440-light.png) | [Hidden, as the writer sees it](P8/hidden-1440-dark.png) |
| [Alerts](P8/alerts-375-light.png), [the bell](P8/bell-1440-dark.png) | [Preferences](P8/settings-1440-light.png), [an email](P8/email.png) |
| [Blocked members](P8/blocked-375-light.png) | [The link rule](P8/link-rule-1440-dark.png) |
| [Delete your account](P8/delete-375-dark.png) | [Former member](P8/former-1440-dark.png) |

## Shared files touched

`src/App.tsx` (one public route), `src/layouts/AdminLayout.tsx`, `TopNav.tsx` and `BottomTabBar.tsx` (the alert count), `AnnouncementBanner.tsx` (it was blue, and had never shown), `src/pages/GroupDetail.tsx` (a group's own announcements), `src/pages/Calendar.tsx` and `src/services/event.ts` (open one event), `src/pages/auth/Banned.tsx`, `server/src/index.ts`, `server/src/middleware/auth-assurance.ts`, `server/src/routes/upload.ts`, `server/.env.example`. In the database: one line each in `my_game()` and `request_for_buyer()`, `trade_badge_holder()`, and Roost's `get_admin_stats()`. No old test was changed.

## Fixed on the way

- `get_active_announcements()` returned nothing for everyone: `user_id` inside it meant a column of another table, not the parameter.
- A mention in a private classroom sent its first words to people outside it. Replies under lessons had no link.
- Reactions, votes and follows could be read for any id, and written on posts the member could not read.
- Opening Settings a few times used up the limit that also counted for deleting an account.

## Known gaps

- **A removed member's reason is readable by other members through the API** (`profiles.ban_reason`, from Roost). The screens do not show it. Moving it needs changes to Users and the Banned page; P10 should do it.
- A blocked member sees, in the raw row of their own old request, the id of the member they connected with. No name, and no page opens.
- An open page keeps a hidden post until the next load, because the database does not send it to people who may no longer see it.
- Emails link to Settings. Roost has no one-tap unsubscribe, so there is none.
- Deleting an account leaves Supabase's own sign-in log, and backups until they are replaced.
- Plain names such as "Booking.com" count as links.
- The phone app was not run against this branch: its packages are not installed here. Every function it calls kept its signature, and the database suites for it pass.
