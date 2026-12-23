# M6: the game (Opus, 23 December 2026)

## What changed

- **Me:** points in a large ring (the first week's 50 points, then the next streak badge), streak, place this week, welcome checklist with a page for each step, progress to the full profile, shortcuts, badges, and two switches: reward sounds and less motion.
- **Point history:** seven days as coins, every point with its reason, and "My points look wrong". The team's answer shows on the same page.
- **Leaderboard:** this week and all time, a podium, rows that slide when someone passes, and your own row at the bottom with what you need to pass the next person. "Last week" replays the results.
- **Rewards:** all five tiers. Coins fly from the button you pressed to the points at the top, a streak card turns to the new day, milestones share one card, badges fill the screen, and the first visit of a new week shows the podium. Each has its sound and vibration.
- **Rules:** the page shows the team's own text from the Library and finishes the checklist step.
- Links to the leaderboard, the points and the rules in alerts and pushes open the right page.

No migration. The rules for rewards are the web's own files, copied by `npm run sync-game`; `test/game.check.ts` fails if they differ. The sounds are the web's too, recorded by `npm run sounds`. After changing `src/game/` on the web, run both in `mobile/`.

One web file changed: a type in `src/game/moments.ts`, with no effect on the web.

## How it was tested

`npm run check` in the root (184 tests) and in `mobile/` (56), both bundles, and by hand in the real iOS app on the simulator:

| Flow | Result |
| --- | --- |
| A real comment and a real post | +3 and +6, coins land, day 2 card |
| Several rewards at once | One flight, one streak card, one list, then the badge |
| Four screens claim the same 20 rewards at the same moment | One got all 20, three got none |
| App in the background | Takes nothing; "While you were away" on return |
| A badge while typing | Waits until the keyboard closes |
| First visit after a closed week | Podium 5 to 1, then the winner, once |
| Someone earns points while the board is open | Rows move, with arrows |
| Sound switch off | No sound starts |
| Less motion on | No coins, no confetti, no drum roll; everything still shows |
| Points report | Sent and listed |

Badge, milestone and ceremony rewards were put in the test database by hand, not earned.

![Rewards](M6/rewards.jpg)
![Pages](M6/pages.jpg)

## Fixed on the way

- Cards were hidden behind an open keyboard. They now sit above it.
- A form in a sheet was covered by the keyboard. Every sheet now rises with it.

## Known gaps

- Not tried on Android or a real phone. The Android bundle builds, but nobody has seen it run.
- Nobody has listened to the sounds. The app reports that they play. Vibration, the silent switch and the phone's own Reduce Motion setting need a real phone.
- "Never twice" was checked in the database, not with the web and the phone open side by side.
- The team's answer to a report, the league leaderboard and the full-profile progress were built but not seen on screen.
