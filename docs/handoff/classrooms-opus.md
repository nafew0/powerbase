# Classrooms (Opus, 22 December 2026)

Nafew asked for Roost's classrooms back: see them, create them, and fill them with videos and pictures. They had been folded into the leagues in P0 and P2.

## What changed

- **Classrooms section** at `/classrooms` (side menu; account menu and a Home link on phones), behind `PB_FEATURES.classrooms`, on everywhere. Cards show the cover, progress and lesson count. Admins create classrooms, public or private.
- **Inside a classroom:** Modules, Discussion and Members tabs. Managers (PowerBase admins, and class admins or moderators) add, edit, reorder and delete modules and lessons, upload files, and add members by name, which is the only way into a private classroom.
- **Lessons** hold an uploaded video (MP4, WebM or MOV, up to 100 MB), a YouTube or Vimeo link, or text only, plus notes with headings, lists, links and pictures. Members comment, mark lessons complete, and get a tier 3 moment when a module is finished. No points.
- **Leagues and classrooms are separate kinds** (`groups.kind`). League lists, the post form, the application form, invites and markets use leagues only. The wrong address redirects (`/leagues/<class>` opens the classroom).
- Fixed in Roost's code on the way: a new lesson did not appear until a reload; the completed state carried over to the next lesson; typing in the rich text editor while editing was undone; open classrooms showed no modules to members who had not joined.

## Migration

`20261222100000_opus_classrooms.sql`: `groups.kind` (cannot change later), league-only checks on applications, invites and markets, `join_choices()` limited to leagues, lesson `content`, optional video, the `upload` platform (its path must be inside the same group's video folder), and modules readable under the same rule as lessons.

## How videos stay private

Files go to `groups/<id>/videos` in the private bucket. A member asks `/api/upload/ticket/:key`; the server checks access and returns a signed link for that one video, valid for three hours. `/api/upload/stream/:key` serves it with Range support, so seeking works, and skips the general rate limit because it only accepts signed links. Someone removed from a private class can finish a link they already have, for at most three hours.

## How to test

1. Reset, then create the local admin. The seed has a sample classroom, "Sales basics".
2. `docker exec -i supabase_db_powerbase psql -v ON_ERROR_STOP=1 -U postgres -d postgres < supabase/tests/opus_classrooms.sql` (21 checks, rolls back).
3. As the admin, create a classroom, add a module, then a lesson with a video and a picture. As a member, open it on a phone, comment, and mark it complete.

## Known gaps

- Lesson pictures, covers and module thumbnails use Roost's public image folder: the address cannot be guessed, but anyone who has it can open the picture. Videos and files are private.
- Deleting a whole classroom or module does not delete its stored video files; deleting or replacing a lesson's video does.
- Uploads pass through the API's memory, so 100 MB is the limit. Longer videos belong on YouTube (unlisted) or Vimeo.

## For P11

- Set the `uploads` bucket's file limit to 100 MB in Supabase Cloud. The free plan allows 50 MB per file; larger uploads need a paid plan.
- Set `PUBLIC_API_URL` so picture and video links use the live API address.
