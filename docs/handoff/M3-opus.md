# M3: chat and push (Opus, 23 December 2026)

## What changed

- **Messages:** everyone you chat with, who is online, unread counts, and new chats.
- **Chat:** live messages, up to 4 photos, links, files from the web, sending state, "Not sent. Tap to try again", delete your own message. Opening a chat marks it read on the web too.
- **Alerts:** grouped by day, each one opens its page. Chats are not repeated here.
- **Push notifications:** asked for only in Messages, in the settings and while waiting for approval ("Tell me when I'm approved"). Four topics can be turned off. A chat push shows who wrote, never what.
- The app icon and top bar show unread counts. A member is online for the web's five minutes.

## Database and server

- `20261226200000_opus_chat_push.sql`: `conversation_list()`, `send_message()`, `my_unread()`, `register_device()`, and the tables `device_tokens`, `push_rules`, `push_muted`, `push_jobs`, `push_tickets`. It also fixes reaction alerts, which linked to a page that does not exist (`/posts/…`), on the web too.
- `server/src/services/push.ts` collects the queue every 5 seconds. **It is off unless `PUSH_ENABLED=true`.**
- A new alert type is pushed only if its migration adds a row: `INSERT INTO push_rules (type, topic, private) VALUES (…)`.

## How it was tested

`supabase/tests/chat_push.sql` (8 checks), `server/test/push.test.cjs` (4 tests; build the server first), `npm run check` in `mobile/`, both bundles, and by hand in the **real iOS app** and Expo Go on the iOS 27.3 simulator:

| Flow | Result |
| --- | --- |
| Text, photo and a live reply | Delivered; photos private |
| Message refused, then sent again | One message saved |
| Push tapped with the app closed, and with it open | Opens the exact post or chat |
| Push for the chat that is open | No banner |
| Queue to a stand-in for Expo on this computer | Sent once, no message text |
| Topic turned off | Saved; the database test proves it is not queued |

![Chat](M3/chat.jpg)

## Known gaps

- **Push has not reached a real phone.** That needs the Expo project, the Apple account and, for Android, a Firebase key. Until the Expo project id is in the app config, the app does not register phones.
- Not tried on Android.
- Tapping a push while the app is in the background was not tried on its own.
- The switch for service requests is there; the requests themselves join in M7. The streak reminder has no switch yet.
- Reporting and blocking from a chat join in M8.
