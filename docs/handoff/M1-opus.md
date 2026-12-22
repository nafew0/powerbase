# M1: sign-in, joining and app shell (Opus, 23 December 2026)

## What changed

- Email code sign-in, kept in the phone's secure storage. Two-factor accounts are asked for their code.
- The application from the web, one question per step, with a photo and the terms. Invited people get three short steps. A QR link's source (`/join?src=…`) is kept through the trip to the mail app.
- Waiting, declined, paused, offline and "time for an update" screens. The app opens by itself on approval.
- Each group of screens opens only for the people who may see it (`src/app/_layout.tsx`).
- Community rules page (draft wording).

## Migration

`20261225090000_opus_mobile_terms.sql`: records acceptance of the terms, and the oldest app version that still works. It only adds things. Test: `supabase/tests/mobile_terms.sql` (5 checks).

## How it was tested

`npm run check` (types and 25 tests), and by hand in the iOS 27.3 simulator against the local 543xx stack:

| Flow | Result |
| --- | --- |
| Wrong code, then the right one | Clear message, then in |
| Full application with a photo, approved while waiting | Opened by itself, no restart |
| Invited person | Three steps, straight in |
| App closed and reopened | Still signed in |
| Paused, declined, minimum version raised | Right screen each time |
| Sign out, fresh start | Welcome |

Uploaded photos are shrunk and carry no location data.

![Joining](M1/joining.jpg)

## For others

- **P11:** trades and areas exist only in `supabase/seed.sql`. A live database has none until an admin adds them, and a provider cannot finish an application without them, on the web too.
- **P11:** the web form does not ask people to accept the terms yet. It can call `accept_terms(version)`.
- **P11:** the final terms and rules replace the drafts. Raise `TERMS_VERSION` in `mobile/src/api/join.ts` with them.

## Known gaps

- Two-factor and the offline screen are built but not tried by hand.
- "Tell me when I'm approved" needs push notifications (M3).
- Tested in Expo Go. The real app build is checked in M3, where push needs it.
