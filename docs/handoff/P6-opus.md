# P6: Game screens (opus branch, 23 December 2026)

## What changed

- **Me** (`/me`): points, this week, streak, week rank, the week-one ring until day 7, the six steps with a link to each, full-profile progress, badges, the point history by day, "Points look wrong?" with earlier reports and answers, sound and motion switches, and links.
- **Leaderboard** (`/leaderboard`, `/leagues/:slug/leaderboard`): this week and all time, a podium, rows that slide when places change, rank arrows, and your own row pinned while the real one is off screen.
- **Rewards** play once per member, across tabs and devices. Everything earned at the same moment plays as one: coins, flame, one card, one badge screen.
- **Monday ceremony**: the podium rises 5 to 1, then the member's own place, then their badge. Once per week, skippable.
- **Home**: a right rail (top five, streak, checklist) on desktop, one slim line on phones.
- **Points pill**: follows deletions, adjustments and restores live, without coins.
- **Post page**: its right rail shows the same top five instead of Roost's purple card.

## Migration

`20261226000000_opus_game_screens.sql`, with tests in `supabase/tests/p6_game.sql`.

| Object | What |
| --- | --- |
| `reward_inbox` | Rewards that have not played yet. Own rows, read only |
| `reward_state` | Which streak day and which ceremony a member has had. No client access |
| `my_game()` | The member's numbers in one read (uses `my_points()`) |
| `claim_rewards()` | Takes what waits and deletes it, so nothing plays twice |
| `claim_ceremony(week)` | True for the first screen that asks |
| `game_board(period, group, limit)` | Boards with the place at midnight, last week's badge and your own row |
| `queue_milestone(user, title, detail)` | Server code only: a tier 3 moment of its own |
| Policy on `realtime.messages` | Approved members may listen to the private topic `leaderboard` |

The rules are in `docs/REWARD_CONTRACT.md` §8. DESIGN.md has a new §7.6 (the night sky panel).

## Decisions where the plan was silent

1. **How the board stays live.** Members cannot read each other's points, so the database sends one empty message after a change ("read the board again"). It never says who or how much. A board reads itself at most every 2.5 seconds, and not in a hidden tab.
2. **Rank arrows** compare with 00:00 today, New York time, on the same board. A member who was not on it yet is "new". For five seconds after a move, the arrow shows that move.
3. **A league board** counts only points earned in that league, for the week or all time. It has no badges, because those are community-wide. Manual adjustments belong to no league.
4. **The podium plays before the weekly badge**, the other way round from the first contract, so the badge does not give the result away.
5. **Who sees the ceremony:** members who were approved before the week ended, also without points. Admins see it on member pages, without a place of their own. Only the latest closed week plays.
6. **Coins and flames expire after a day.** Badges, steps and milestones wait as long as it takes.
7. **An admin's streak restore plays nothing.** The number just changes.
8. **"First post" and "Introduce yourself"** are one deed, so they share one line. The same goes for the first saved contact.
9. **A full-screen moment waits** while the member is typing.
10. **"Less motion"** on Me can only calm things down. It never overrides the device setting.
11. **Me and the podium stay Night on Day**, so big gold numbers keep their contrast.

## For the next phases

- **P7:** call `queue_milestone(buyer, 'A provider is interested', '…')` for the first interested provider. The screens play it as tier 3, also when the buyer comes back later.
- **P8:** `reverse_content_points()` also withdraws a reward that has not played yet.
- **P9:** the Library must call `supabase.rpc('mark_rules_read')`. Until then the "Read the rules" step links to a placeholder and cannot be finished in the app.
- **P9:** Roost's rank badge and activity tab on the profile still have their old colours.
- **M6 (phone app):** use `my_game()`, `claim_rewards()` and `game_board()`. If the app does not claim, badges earned there play on the next web visit.
- **P11:** private Realtime channels must be allowed in the Supabase project (the default). Set `VITE_FEATURE_ME` to true.
- Screens outside `src/game`: read numbers with `useGame()`; `usePointsSummary()` is gone. `useLessMotion()` from `@/ui` replaces `useReducedMotion()`.

## How to test

```sh
export ALT_NAME=opus
scripts/dev/alt-supabase.sh db reset
ADMIN_EMAIL=admin@example.test scripts/dev/create-local-admin.sh --alt
scripts/dev/db-test.sh --alt
```

After a reset, last week's results wait for everyone's first visit, and Leo's full profile opened "while he was away". Sign in as Maya: the ceremony plays with her at number 1. Then write a post: day 10, +14. To see it again, run `DELETE FROM reward_state;`.

Browser scripts of other phases should press Escape once after the first page load, because the ceremony covers the page.

## Every event, triggered for real

Real posts, comments, saves and week closes, watched in a browser at 1440 px and 375 px, in Night and Day with sound on, and with reduced motion at 1440 px Night and 375 px Day. "Heard" is what the page sent to the audio engine; nobody listened to it on speakers.

| Event | What played, once | Heard |
| --- | --- | --- |
| `comment_created` | "+3" from the button, a coin into the pill, 13 to 16 | coin |
| `first_comment_bonus`, `first_comment`, `welcome_post_comment` | "+8", coins, one card with both lines | coin, arpeggio |
| `post_created`, streak day 1, `first_post`, `intro_post` | "+5", "Day 1 streak", "First post, checklist 2 of 6" | coin, two notes, arpeggio |
| `streak_bonus` and a longer streak | "+18", the flame, "Day 14 streak, +18 points" | coin, two notes |
| `three_comments`, `first_saved_contact`, `basic_listing`, `read_rules` | One card each; the tick draws itself | arpeggio |
| `full_profile_unlocked` | Card with gold burst and confetti | arpeggio |
| `checklist_complete`, `week_one_target`, `streak_7`, `streak_14`, `streak_30` | Full screen, rays, badge flip, heavy confetti. Two at once share one screen | fanfare |
| `weekly_gold`, `weekly_silver`, `weekly_bronze` | Podium 5 to 1, "You placed #2", then the badge screen | drum roll, fanfare, fanfare |
| `points_reversed`, `points_restored`, `manual_adjustment`, a deleted post | Only the number changes | nothing |

With reduced motion the same cards and screens appear, still, with the same sounds except the drum roll. No coins fly and no confetti falls.

Also checked: a reload, a second tab and a second device play nothing again; "While you were away" plays once and without sound; an admin page plays nothing; one change makes a board read itself once, and ten in six seconds twice; another member's rows never arrive over Realtime; a row slides in about 0.4 seconds.

`read_rules` was triggered by calling `mark_rules_read()`, because the Library comes in P9. `basic_listing` was saved through its database function, not the form.

First page load: 255 kB of JavaScript (gzip), down from 260 kB. The reward visuals (5 kB) and the confetti (4 kB) load after the page.

## Screenshots

| Night | Day |
| --- | --- |
| [Ceremony, 1440](P6/ceremony-1440-dark.png) | [Ceremony, 375](P6/ceremony-375-light.png) |
| [Me, 1440](P6/me-1440-dark.png) | [Me in week one, 375](P6/me-375-light.png) |
| [Leaderboard, 375](P6/leaderboard-375-dark.png) | [Leaderboard, 1440](P6/leaderboard-1440-light.png) |
| [Home, 1440](P6/home-1440-dark.png) | [Home, 375](P6/home-375-light.png) |
| [Coins in the air](P6/coins-1440-dark.png), [streak](P6/streak-1440-dark.png) | [Two badges at once, 375](P6/badge-375-light.png) |
| [Badge with reduced motion](P6/badge-1440-reduced-motion.png) | |

## Shared files touched

- `src/App.tsx`: both leaderboard routes. Roost's page stays in `src/pages/`.
- `src/components/feed/PostFeed.tsx`: `/?compose=1` opens the composer; loading blocks are no longer white at night.
- `src/components/groups/GroupHeader.tsx`: a link from a league to its board.
- `src/features/profile-business/BusinessSections.tsx`: `/profile?edit=listing` opens the listing form.
- `src/features/points/`: earlier reports in the dialog, and a page size for the history.
- `src/pages/Home.tsx`, `src/pages/PostDetail.tsx`, `src/index.css`, `supabase/seed.sql` (own section at the end), `src/types/database.ts`.

## Known gaps

- **The feed slows down as posts add up.** The read rule on `posts` (from Roost and P2) runs about 1 ms per post. With 480 posts, counting them took half a second alone, and the feed hit its time limit with three browsers on a busy Mac. Wrapping the function calls in the policy in `(SELECT …)` should fix most of it. P10 should do that before launch.
- A reward is lost if the tab closes between taking and playing it. It is still in the history and under Badges.
- Sound and motion choices are saved per browser, not per member.
- The board shows the first 100 members and your own row.
- The board does not react by itself to a ban or a changed name; it does on the next change, or after a minute away.
