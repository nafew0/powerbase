# M7: service requests (Opus, 23 December 2026)

## What changed

- **Requests tab:** "Mine" and "For me". The badge holder's 24 hours run down in a ring. The tab opens where something waits.
- **Ask for help:** say what you need, choose a trade and an area. Who gets it first is always in sight before sending, also with the keyboard open. The directory offers the form, already filled in, once a trade and an area are chosen.
- **The request page, for the person who asks:** the countdown, everyone interested with their note, Message, Call, Email, WhatsApp and Messenger, the team's recommendation, and what happens next.
- **The request page, for a provider:** the need, the buyer's name and photo, and a note to answer with. The note can be changed or taken back.
- **Day 3 and day 7:** "Have you talked to anyone?" on the tab and on the request. Closing asks how it ended.
- Alerts and pushes about requests open the right page. Open pages change by themselves when an answer comes in.

No migration and no web change. Everything goes through P7's database functions.

## How it was tested

`npm run check` in `mobile/` (types and 63 tests), both bundles, and by hand in the real iOS app on the simulator:

| Flow | Result |
| --- | --- |
| A phone number in the request | Refused with the reason, nothing sent |
| Ivy asks for a videographer, Arif holds the badge | Arif sees it, Tess does not |
| Arif answers while Ivy's page is open | His card appears by itself; the milestone plays once |
| 24 hours later | Tess sees it and answers in the app |
| What a provider can read about the buyer | Name and photo only |
| Day 3, "Yes", with Rosa | Saved with the right name; day 7 is not asked |
| Close | "You connected with Rosa Delgado" |
| Day theme | Looks right |

The app was signed in as Ivy and then as Tess. Arif and Rosa answered through the database, as themselves. The clock was moved in the test database.

![Requests](M7/requests.jpg)

## Known gaps

- Not tried on Android or a real phone, and not between two phones at once. The plan's "done when" needs both.
- Call, email, WhatsApp and Messenger were not opened: the simulator has no phone app.
- Not seen on screen: a recommendation, changing or taking back a note, "No" and "Still looking", day 7, and the badge holder's own view.
- As on the web, someone taking back an answer reaches the buyer's open page only on the next visit.
