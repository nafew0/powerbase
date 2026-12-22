# Calendar (Opus, 23 December 2026)

Nafew asked for Roost's calendar back.

## What changed

- `/calendar` is on everywhere (`PB_FEATURES.calendar`): side menu, account menu and Home link on phones, and a calendar button in every classroom that opens its own events (`/calendar?group=<id>`).
- Events belong to the whole community, a league or a classroom. PowerBase admins add any of them; a group's admins and moderators add their group's. Roost let every member add events.
- Members answer Going, Maybe or Can't go, see who else answered, join online, and add the event to their own calendar (an .ics file for Apple, Google and Outlook).
- Fixed in Roost's code: save errors were hidden; an answer did not show until reopening; an event left the upcoming list when it started; clearing the place, link or group did not save; a new event opened as "Edit Event"; each event cost two extra requests.

## Migration

`20261223090000_opus_calendar.sql`: `can_manage_event()`, new policies for events and answers (readable under the same rule as posts and lessons), web addresses only for meeting links, and no points for answering (Roost gave 15).

## How to test

Reset, create the local admin, then `docker exec -i supabase_db_powerbase psql -v ON_ERROR_STOP=1 -U postgres -d postgres < supabase/tests/opus_calendar.sql` (19 checks, rolls back). The seed has three events in the coming days.

## Known gaps

- No notification or reminder for events yet; that is P8.
- No repeating events: a weekly class is added one week at a time.
- An event already added to someone's own calendar does not update when it changes here.
