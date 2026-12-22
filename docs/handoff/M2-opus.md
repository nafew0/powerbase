# M2: feed (Opus, 23 December 2026)

## What changed

- Home: posts from every league, pinned first, a tab per league, pull to refresh, older posts as you scroll, "1 new post" when someone posts while you look, and announcements you can hide.
- Post page: formatted web posts, photos with a full-screen viewer, comments and replies (live), reactions (tap to like, hold for the rest), edit, delete, follow.
- New post: league, optional title, text and up to 4 photos with upload progress. An unfinished post survives closing the app.
- League pages with join and leave, a member's posts, and member search.
- Coins fly to the points pill when a post or comment earns points. The amounts come from the database.
- Signing out clears everything saved on the phone.

## Migrations

| File | What it does |
| --- | --- |
| `20261225090100_opus_mobile_feed.sql` | `feed_page()`, one call for the whole feed. Comments follow the same access rule as their post. |
| `20261225090200_opus_post_photos.sql` | `create_post()` saves a post and its photos together. A photo can only go on your own post. |
| `20261225090300_opus_photo_order.sql` | Photos keep the order they were chosen in. |

Tests: `supabase/tests/mobile_feed.sql` (8 checks) and `post_photos.sql` (6 checks).

## How it was tested

`npm run check` in `mobile/` (types and 36 tests), the iOS and Android bundles, and by hand in the iOS 27.3 simulator against the local 543xx stack:

| Flow | Result |
| --- | --- |
| Post with 3 photos | Right order, saved with the post |
| Comment, reply, Clap | Saved; +3 and the first-comment +5 arrive as coins |
| Delete a post | Back to the feed, points taken back |
| Someone else posts | Pill appears, tap loads it |
| Draft, app closed and reopened | Text still there |
| Edit | "edited" shows; Save stays off until something changes |
| Follow, join, leave, search, hide announcement | Saved |
| Night and Day | Both readable |
| Sign out | Nothing left in the app's saved data |

![Feed](M2/feed.jpg)

## For others

- `get_active_announcements()` returned no rows for a member who should see one. Nothing in the web or the app calls it, so it was left alone. The app reads the table directly.
- A web post with headings, links or lists can be read in the app but is edited on the web, so its formatting is not lost.
- The web photo-post path uses the same new rules. It was not tested here.

## Known gaps

- Not tried on Android or a real phone, and not with 200 posts on a slow phone. The dev build logs that the feed list is slow to update; check it in a release build.
- Reporting a post joins in M8.
- Tested in Expo Go, not the real app build.
