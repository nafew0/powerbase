# Reward contract

The agreement between the **points engine** (P5, Astra, in the database) and the **game screens** (P1 and P6, Opus, in `src/game/` and `src/features/me/`). The engine writes these rows; the screens listen to them through Supabase Realtime and play the reward tier from DESIGN.md §7.1. Neither side changes this file alone: propose changes in a handoff note, and Opus updates it.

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
| `points_reversed` | − | Counted content is deleted or removed by a moderator; `reference_id` is the original activity | none (gentle notice in history only) |

Roost's `reaction_given`, `reaction_received`, `event_attended`, `daily_login`, `profile_completed` and `showcase_approved` must no longer be written (reactions earn 0 points).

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
| `weekly_gold` | #1 on the weekly leaderboard when the week closes | 4, then the ceremony (5) |
| `weekly_silver` | #2 to #5 | 4, then 5 |
| `weekly_bronze` | 50+ points that week, below the top five | 4, then 5 |

## 3. `member_streaks` (new, P5)

One row per member: `user_id`, `current_streak` (days), `longest_streak`, `last_post_day` (date in America/New_York), `updated_at`. An increase of `current_streak` plays tier 2; a reset to 0 shows the gentle "new streak" state (no sound).

## 4. `checklist_progress` (new, P5)

One row per member and step: `user_id`, `step_key` (`welcome_post_comment`, `basic_listing`, `intro_post`, `three_comments`, `first_saved_contact`, `read_rules`), `completed_at`. A new row plays tier 3.

## 5. Leaderboard reads (P5)

- `leaderboard_weekly` view: `user_id`, `display_name`, `avatar_url`, `points`, `rank`, `week_start` (current week, Monday 00:00 America/New_York).
- `leaderboard_all_time` view: `user_id`, `display_name`, `avatar_url`, `points`, `rank`.
- `weekly_results(week_start date)` function: the top five and the caller's own rank for a closed week (used by the ceremony).

## 6. Realtime and security

- `point_activities`, `achievements`, `member_streaks` and `checklist_progress` are in the `supabase_realtime` publication.
- Row level security: a member reads only their own rows in all four tables. Leaderboard views expose only display name, avatar, points and rank.
- Only the database (triggers and `SECURITY DEFINER` functions) writes these tables. Clients never insert points.

## 7. Switching the screens on (P5)

Until P5's migration creates `achievements`, `member_streaks` and `checklist_progress`, `src/game/useRewards.ts` neither reads nor subscribes to them (otherwise every page logs 404s). When P5 regenerates `src/types/database.ts` with all three tables, the type check fails on `REWARD_TABLES_READY` in that file: change `false` to `true` there (a one-line change in an Opus file; mention it in the handoff note).

