# M5: directory, profiles and contacts (Opus, 23 December 2026)

## What changed

- **Directory:** a sky view with the best eight matches around you, and a list with everyone. Search by name, trade or area; filter by trade, league and area. The order is the web's.
- **Profile:** listing, badges, call, email, WhatsApp, Messenger, save, message and follow, work photos, areas, links and posts. A locked profile shows what it takes to open, never the hidden parts.
- **Saved contacts:** your own constellation. Each person has a private note that saves itself. Removing someone asks first, because the note goes too.
- **My profile:** listing, contact methods, the full profile and your photo. Each part has its own Save.
- **Every text field in the app** now keeps its own text. On a slow phone, letters were lost while typing.

No migration. Everything goes through P4's database functions. The rules for social links, Messenger and WhatsApp are copied from the web, and `mobile/test/profile.check.ts` fails if the two ever differ.

## How it was tested

`npm run check` in `mobile/` (types and 48 tests), both bundles, and by hand in the real iOS app on the iOS 27.3 simulator:

| Flow | Result |
| --- | --- |
| Search "builder", sky and list | Same order as the database |
| Save someone, write a note, move straight to someone else | Note saved for the right person |
| Edit the listing and choose an area | Saved |
| Two work photos and an Instagram name | Saved and shown |
| Locked profile | Only the listing shows |
| Sign out | Nothing left on the phone, no longer online |

![People](M5/people.jpg)

## Known gaps

- Not tried on Android or a real phone. Call, email, WhatsApp and Messenger were not opened: the simulator has no phone app.
- The league and area filters, more areas, changing your own photo and removing a contact were built but not tried by hand.
- The Day theme was not looked at on these screens.
- Reporting and blocking join in M8.
