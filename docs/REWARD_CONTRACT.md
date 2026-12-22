# Reward contract

The agreement between the **points engine** (P5, in the database, built 23 December 2026) and the **game screens** (P1 and P6, in `src/game/` and `src/features/me/`). The engine writes these rows; the screens take them with `claim_rewards()` (§8) and play the reward tier from DESIGN.md §7.1. Neither side changes this file alone: propose changes in a handoff note, and Opus updates it.

TypeScript mirror: `src/game/contract.ts`. Keep the two in step.

## 1. `point_activities` (exists in Roost, P5 changes the rules)

One row per change in a member's points. `points` can be negative (reversals and adjustments).

| `action_type` | Points | Written when | Tier |
| --- | --- | --- | --- |
| `post_created` | +5 | A post counts (at most 3 a day) | 1 |
| `streak_bonus` | +N, where N = consecutive posting days before today | The first counted post of an Eastern Time day continues a streak (no row when N = 0) | Folded into the post's tier 1; the streak itself drives tier 2 (§3) |
| `comment_created` | +3 | A comment counts: 20 characters or more, not on your own post, at most 10 a day | 1 |
| `first_comment_bonus` | +5 | The member's first counted comment ever (once) | 1 (plus the `first_comment` achievement) |
| `manual_adjustment` | ± | An admin changes points (description says why) | none |
| `points_reversed` | − | Counted content is deleted or removed by a moderator; one row per original activity, `reference_id` is that activity | none (gentle notice in history only) |
| `points_restored` | + | Removed content is shown again; `reference_id` is the original activity | none |

Roost's `reaction_given`, `reaction_received`, `event_attended`, `daily_login`, `profile_completed` and `showcase_approved` must no longer be written (reactions earn 0 points).

### How the rules are applied (P5)

- **Visible text.** HTML tags, comments, entities, invisible characters and repeated spaces do not count towards the 20 characters. The rule is checked when the comment is written; editing it later changes nothing.
- **Own content.** Comments on your own post, or under your own lesson, earn nothing. Class posts and lesson comments follow the same rules as league ones.
- **The day** is the New York day the content was written. The database sets that time; a client cannot send its own.
- **Caps count every counted post or comment of the day, deleted or not**, so deleting and reposting never frees a slot.
- **A deleted item gives back exactly what it earned**, bonuses included, once. Points and bonuses that later posts earned are not recalculated.
- **Bonuses can be earned again after they are taken back.** Delete your only post of the day and the next one pays the streak bonus; delete your first comment and the next one pays the +5. A member never holds the same bonus twice, also after a restore.
- **Someone else's delete never costs you points.** When a post, lesson, comment, class or account goes and takes other people's comments with it, those people keep their points. A member who deletes their own thread loses all of it. Hiding a post (P8) also moves only that post's points.
- **Reversals, restores and adjustments count in the week they are written.** A closed week never changes.
- **Achievements and checklist steps stay** once earned.

For P8, server side only: `reverse_content_points(post_or_comment_id, reason)` and `restore_content_points(post_or_comment_id)`. Both return the points moved and are safe to call twice. The reason is shown to the member. Deleting a row calls the first one by itself.

Required columns: `user_id`, `action_type`, `points`, `description` (a short human sentence, e.g. "Day 4 streak"), `reference_id` (the post, comment or original activity), `created_at`. `group_id` is the league of the post or comment, when there is one.

## 2. `achievements` (new, P5)

One row per achievement earned. Unique on (`user_id`, `key`, `period_start`).

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | |
| `user_id` | uuid | references `profiles` |
| `key` | text | one of the keys below |
| `period_start` | date, nullable | Monday of the week for weekly keys; null otherwise |
| `metadata` | jsonb | e.g. `{"rank": 2, "points": 118}` for weekly badges |
| `created_at` | timestamptz | |

| `key` | Earned when | Tier |
| --- | --- | --- |
| `first_post` | First counted post | 3 |
| `first_comment` | First counted comment | 3 |
| `first_saved_contact` | First saved contact | 3 |
| `full_profile_unlocked` | 7 days and 75 points reached (or invited) | 3 |
| `checklist_complete` | All six welcome steps done | 4 |
| `week_one_target` | 50 points within the first 7 days | 4 |
| `streak_7`, `streak_14`, `streak_30` | Streak reaches that many days | 4 |
| `weekly_gold` | #1 on the weekly leaderboard when the week closes | The ceremony (5), then 4 |
| `weekly_silver` | #2 to #5 | 5, then 4 |
| `weekly_bronze` | 50+ points that week, below the top five | 5, then 4 |

The podium comes first so the badge does not give the result away (changed in P6).

## 3. `member_streaks` (new, P5)

One row per member: `user_id`, `current_streak` (days), `longest_streak`, `last_post_day` (date in America/New_York), `updated_at`. An increase of `current_streak` plays tier 2; a reset to 0 shows the gentle "new streak" state (no sound). A member has no row before the first counted post.

A streak day is a New York day with at least one counted post that still exists. Deleting a day's only post takes the day out of the streak, also an older day; restoring it brings it back. `expire_streaks()` resets broken streaks at 00:01 ET. An admin can excuse the last missed days (`admin_restore_streak`, up to 7): the streak runs on from the value it had, and the excused days do not count as days.

## 4. `checklist_progress` (new, P5)

One row per member and step: `user_id`, `step_key` (`welcome_post_comment`, `basic_listing`, `intro_post`, `three_comments`, `first_saved_contact`, `read_rules`), `completed_at`. A new row plays tier 3.

How each step is ticked: `welcome_post_comment`: a comment of 20 characters or more on a league's welcome post (`posts.is_welcome`, chosen by an admin in the post menu, one per league). `intro_post`: the first post in a league. `three_comments`: comments of 20 characters or more on posts by three different members. `read_rules`: the RPC `mark_rules_read()`, which works for applicants too. `basic_listing` and `first_saved_contact`: P4. The daily caps do not matter for the checklist.

## 5. Leaderboard reads (P5)

- `leaderboard_weekly` view: `user_id`, `display_name`, `avatar_url`, `points`, `rank`, `week_start` (current week, Monday 00:00 America/New_York).
- `leaderboard_all_time` view: `user_id`, `display_name`, `avatar_url`, `points`, `rank`.
- `weekly_results(week_start date)` function: the top five and the caller's own rank for a closed week (used by the ceremony). Columns: `week`, `user_id`, `display_name`, `avatar_url`, `points`, `rank`, `badge`, `is_me`. Without a date it answers for the latest closed week; a running week has no rows.
- `my_points()` function: the caller's `total` and `this_week`. Use it instead of summing rows, which stops at the API's row limit. It also works for admins, who are on no board.

Who is listed: approved members with no platform role who are not banned, with more than 0 points. **Admins and moderators earn points but do not compete** (no board, no weekly badge). Trade badge holders are members and compete.

Ties: equal points are ordered by who reached the total first, then by member id. There is exactly one #1.

The week closes at 00:02 ET on Monday (`close_finished_weeks()`), once. Gold and silver follow the rank and need no minimum; bronze needs 50 points.

## 6. Realtime and security

- `point_activities`, `achievements`, `member_streaks` and `checklist_progress` are in the `supabase_realtime` publication.
- Row level security: a member reads only their own rows in all four tables. Leaderboard views expose only display name, avatar, points and rank.
- Only the database (triggers and `SECURITY DEFINER` functions) writes these tables. Clients never insert points.

Other tables a member may read (own rows only): `week_one_checks` (`check_day` 7 or 14, `points`, `outcome` `none`, `warning`, `almost` or `target`) and `point_reports`. The dialog for "points look wrong" is `src/features/points/PointsReportDialog.tsx`. Notices use the notification types `week_one` and `points_report`.

## 7. Switching the screens on

Done in P5. P6 replaced the switch with §8.

## 8. How a reward reaches a screen, once (P6)

Every row that has a tier also goes into **`reward_inbox`** (own rows, read only). A screen takes them out with **`claim_rewards()`**, which deletes what it returns. So a reward plays once: not in a second tab, not on the phone as well, not again after a reload. The history stays in `point_activities` and `achievements`.

| Function | For | Returns |
| --- | --- | --- |
| `my_game()` | Any screen with the member's numbers | `total`, `this_week` (both from `my_points()`), `waiting` (points whose coins have not played yet), `competes`, `rank`, `players`, `week_ends_at`, `streak`, `steps`, `commented_members`, `welcome_post`, `week_one`, `ceremony` |
| `claim_rewards()` | The screen that plays rewards | The same, plus `rewards`: `kind` (`points`, `streak`, `achievement`, `step`, `milestone`), `key`, `points`, `details`, `age` in seconds |
| `claim_ceremony(week)` | The Monday ceremony | `true` for the first screen that asks, on any device; `false` ever after |
| `game_board(period, group, limit)` | Leaderboards: `week` or `all`, for everyone or one league | Contract §5 order and totals, plus `username`, `previous_rank`, `badge` (last week's), `is_me`. The caller's own row always comes along |
| `queue_milestone(user, title, detail)` | Server code only: a tier 3 moment without an achievement, such as the first interested provider on a request | |

Rules:

- **Realtime only says "look now".** Listen to `INSERT` on `reward_inbox` for yourself, wait about 250 ms, then claim. Everything in one claim is one moment.
- **A hidden screen claims nothing.** The screen in front of the member plays it. The web claims when the tab becomes visible.
- **`age` over 20 seconds** for all rewards of a claim means "while you were away".
- **Coins and flames expire after a day**; badges, steps and milestones wait as long as it takes.
- **Taken back before it played:** a reversal removes the waiting points and streak of that post or comment.
- **The streak plays once a New York day**, and only when a post of that day made it grow. An admin's restore changes the number without a moment.
- **`ceremony`** is the latest closed week the member was here for and has not seen.
- **"The board changed":** after any change in points, one empty message goes out on the private Realtime topic `leaderboard` (event `changed`), once per transaction. It never says who or how much. Approved members can listen; nobody can send.
- **`previous_rank`** is the place on the same board at 00:00 today, New York time. Null means not on it yet, so nobody has an arrow on a Monday morning.
- **A league board** counts only points earned in that league, and has no badges.

