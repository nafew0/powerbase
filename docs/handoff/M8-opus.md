# M8: safety, settings and the Library (Opus, 23 December 2026)

## What changed

- **Report and block:** the three dots on every post, comment, chat and profile, and holding a comment or message. Six reasons, an optional note, and "Block too" in the same step. A blocked member leaves every list at once. Settings has the list with Unblock.
- **Refusals in plain words:** a blocked word or a link in a post, comment or message now shows the database's own sentence. Before, it said to check the connection.
- **Settings:** Night or Day, reward sounds, vibration, less motion, notifications, blocked members, rules, sign out, delete account. The phone remembers the choices.
- **Delete my account:** the same words as the web, with DELETE typed to confirm. Also for people who are waiting, declined or paused.
- **Library:** a shelf of the team's guides plus "How PowerBase works". People who are waiting see the guides meant for them.
- **Hidden posts and comments:** the writer sees that the team hid it.
- **Links** in alerts to the Library, one event and "write a post" open the right page. Request, streak and team alerts have their own icon.
- **Slow or no connection:** a server that does not answer within 20 seconds counts as no connection. On opening, the app says so after 10 seconds and goes on by itself when the server is back.
- **Ready for P10's limits:** hourly limits on reactions and follows, and photos the server does not take, are told in plain words. An account with a second step is asked for its code before anything is read.
- **A page for crashes** with "Try again".

No migration and no web change. "How PowerBase works" uses the web's words; `mobile/test/library.check.ts` fails if they differ.

## How it was tested

`npm run check` in `mobile/` (types and 69 tests), both bundles, and by hand in the real iOS app on the simulator, with the local server:

| Flow | Result |
| --- | --- |
| Report a post with a note and block its writer | Report and block saved; the post, the profile and the feed no longer show them |
| Unblock | Block gone |
| A comment with a blocked word | Refused with the reason, text kept |
| Report a chat message | The form opens and says what the team will see. Not sent. |
| Delete an account made for this test | Account and profile gone; its post stays as "Former member"; the app is back at the start |
| Day, then restart | Still Day |
| Server silent while opening | "You're offline", then the feed by itself |
| Text two steps into the accessibility sizes, ten pages | Readable; two titles fixed |
| Two-step sign-in, after P10 | Email code, then the authenticator code. A wrong code is refused, the right one opens the app, also after a restart |
| A reaction above the hourly limit, after P10 | "That is a lot in one hour. Take a short break and try again." The heart goes back |
| A page opened while a sheet is open | The sheet stays with its own page |

![Settings, Library, blocking, report, offline, large text](M8/safety-settings.jpg)

## Before launch (P11)

- `site_settings` needs `support_email`, `terms_url` and `privacy_url` (https). The app shows each row only once it is filled in. Both stores require them.
- `TERMS_VERSION` in `mobile/src/api/join.ts` is still a draft.
- **Crash reporting is not in the app.** The plan uses the service chosen for the web in P11.

## Known gaps

- Not tried on Android or a real phone, and not with VoiceOver or TalkBack switched on. Labels were checked through the accessibility tree only.
- Not tried on a small phone: this Mac has no small simulator.
- Not seen on screen: a hidden post or comment, "Former member" opened, the Library while waiting, deletion while waiting or paused, the crash page, and a post or message with a refused word.
- A photo above P10's limits was tested as code only, not on screen.
- Email choices are on the website only. Admins hide posts on the web; the app offers them reporting and deleting.
