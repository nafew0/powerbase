# P5: Points engine and checklist (opus branch, 23 December 2026)

The rules are in `docs/REWARD_CONTRACT.md`, which was updated with everything below that other phases need.

## What changed

- **Points** follow Dylan's table: comment 3, post 5, streak bonus, first comment +5 once. Caps are 3 posts and 10 comments a New York day. Reactions, events, lessons, logins and showcases earn nothing. Roost's trigger functions keep their names and have new bodies.
- **Deleting or removing content** takes back exactly what it earned, once, and restoring gives it back.
- **Streaks** by New York day, reset at 00:01 ET, admin restore for days the app was down.
- **Leaderboards** for this week and all time, and a weekly close at 00:02 ET on Monday that awards gold, silver and bronze.
- **Checklist**: four of the six steps are ticked here, P4 ticks the other two, and six give `checklist_complete`.
- **Week one**: checks on day 7 and day 14, a notice to the member, and `/admin/week-one`, where an admin keeps, writes to or removes a member. Every decision needs a note and is stored.
- **`/admin/points`**: "points look wrong" reports, member search, history, manual changes and streak restore. Every change needs a reason and is logged with the admin's name.
- **Rewards play live**: a comment plays +3 and a post plays +14 with "Day 10 streak" (checked in a browser with Maya).

## Migrations

| File | What |
| --- | --- |
| `20261224090000_opus_points_types.sql` | New enum values |
| `20261224090100_opus_points_engine.sql` | Rules, reversals, streaks, achievements, checklist |
| `20261224090200_opus_points_weeks.sql` | Boards, weekly close, week one, three pg_cron jobs |
| `20261224090300_opus_points_admin.sql` | Reports, admin functions, welcome post |

Changes to Roost tables: `posts.is_welcome`; `point_activities.group_id` is now set to null when a group is deleted (it used to delete the points); clients lose their unused write grants on `point_activities` and `leaderboard_entries`. A client can no longer send its own `created_at` for a post or comment, or move a comment to another post.

## Decisions where the plan was silent

1. **Someone else's delete never costs you points.** If a post is deleted, its author loses its points; the people who commented keep theirs. Otherwise anyone could lower a rival by deleting a post they had answered. The cost: two members could trade comments under a post and then delete it, for at most 30 points a day each. A member who deletes their own thread loses all of it.
2. **A streak day needs a counted post that still exists**, also for past days. This stops posting and deleting every day to build a large bonus. A member who deletes an old post can therefore shorten their streak, so P6 or P8 may want to say so in the delete dialog.
3. **Caps count deleted items too.** Bonuses can be earned again after they were taken back, never twice at once.
4. **Admins and moderators earn points but do not compete.** Document 17 does not say. Trade badge holders are members and do compete.
5. **Ties** go to whoever reached the total first, so there is one gold.
6. **Reversals and adjustments count in the week they are written.** Closed weeks never change.
7. **Silver has no minimum**, as in the contract. In a quiet week five members get gold or silver with few points.
8. **"Remove member"** uses Roost's ban with the note as the reason. It can be undone in Users.
9. **`three_comments`** means posts by three different members (document 17), not three comments.
10. An excused day joins the streak but does not count as a day, and missed bonuses are not paid later.

## For the next phases

- **P6:** `leaderboard_weekly`, `leaderboard_all_time`, `weekly_results()`, `my_points()`, `week_one_checks`, `<PointsReportDialog open onClose />`. After a deletion the top-bar total only updates on reload. `src/pages/Leaderboard.tsx` still shows 7 and 30 days, with correct numbers.
- **P8:** call `reverse_content_points(id, reason)` when hiding and `restore_content_points(id)` when showing again. Give the notification types `week_one` and `points_report` their email and preference settings. `week_one_actions` is the first warnings and removals log.
- **P9:** the Library calls `supabase.rpc('mark_rules_read')`.
- **P11:** pg_cron must be on in Supabase Cloud (the migration enables it).

## How to test

```sh
export ALT_NAME=opus
scripts/dev/alt-supabase.sh db reset
ADMIN_EMAIL=admin@example.test scripts/dev/create-local-admin.sh --alt
scripts/dev/db-test.sh --alt
```

`p5_points.sql` covers the rules, caps, reversals, streaks and every "cannot". `p5_weeks.sql` has the scripted week, with its totals worked out by hand at the top of the file. The demo data has a fortnight of posts, two closed weeks, an open report and two members on the week-one list. Maya has a nine-day streak and has not posted today, so her next post plays the streak.

The caps were also tried with eight sessions posting at the same moment: 3 posts and 10 comments counted. This is not an automated test, because pgTAP runs in one session.

## Screenshots

| | Night | Day |
| --- | --- | --- |
| Points, member | [1440](P5/points-member-1440-dark.png) | [375](P5/points-member-375-light.png) |
| Week one | [375](P5/week-one-375-dark.png) | [1440](P5/week-one-1440-light.png) |
| Points look wrong | [375](P5/report-375-dark.png) | [1440](P5/report-1440-light.png) |

## Shared files touched

`src/game/useRewards.ts` (switch on; adjustments and restores no longer play a coin; the streak is read first, so a lower streak is not celebrated), `src/game/contract.ts`, `src/components/feed/PostCard.tsx` ("Make welcome post" for admins), `src/services/leaderboard.ts` and `src/pages/Leaderboard.tsx` (new source and correct earning rules), `supabase/seed.sql` (own section at the end; it also sets `approved_at` for the demo members), `src/types/database.ts`.

## Known gaps

- Found, not changed: the post policy lets a member set `is_pinned` on their own post through the API, and members only see comments on posts in leagues they joined, although they can read and comment on posts of every open league. Both come from before this phase and fit P8.
- Admins are not told about a new points report; they see the count on `/admin/points`.
