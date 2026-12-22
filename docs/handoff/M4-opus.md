# M4: classrooms and calendar (Opus, 23 December 2026)

## What changed

- **Classrooms:** your classes with progress and the next lesson, and others to join. Lessons are a winding path: gold is done, violet is next.
- **Lesson:** uploaded videos with full screen, YouTube and Vimeo, text, pictures, comments, previous and next, mark complete, and a small celebration when a module is finished. When a video link expires after 3 hours, the app asks for a new one and continues.
- **Files** open in the phone's own viewer and are removed from the phone at sign-out.
- **Calendar:** coming up and month view, Going, Maybe or Can't go, the meeting link, and "Add to my calendar" through the phone's own form, without reading the calendar.
- Shortcuts on Home and in Me.

## Videos

| File | iPhone |
| --- | --- |
| MP4 (H.264) | Plays |
| MOV (H.264) | Plays |
| WebM | Does not play |

So **new lesson videos must be MP4 or MOV** (`server/src/routes/upload.ts`, `src/services/s3.ts`, `AddRecordingModal.tsx`). Older WebM lessons say so in the app. No migration.

## How it was tested

`npm run check` in `mobile/` (also with the clock set to New York, Dhaka and UTC), both bundles, and by hand on the iOS 27.3 simulator with files uploaded through the real server: join state, both kinds of video, module finished, PDF, class discussion, members, a private classroom (closed to someone outside it), month view, answering, and the calendar form.

![Learn](M4/learn.jpg)

## Known gaps

- Not tried on Android: MOV there is not confirmed.
- The 3-hour link renewal is written but was not waited out.
- Vimeo was not tried; YouTube was loaded but not played through.
- Lessons and events are added on the web.
- The web upload form was changed but not tried by hand here.
