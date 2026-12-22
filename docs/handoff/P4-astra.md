# P4: Business profiles, directory, badges and saved contacts

## What changed

- **Profile** (`/profile/:username`): listing, contact buttons, bio, photos, more areas, links, badges, Message and Save. Owners edit in three short forms. A locked profile shows blurred shapes and "25 points and 2 days to go".
- **Directory** (`/directory`): one search box plus trade, area and league filters, 20 at a time. Order: badge holders, verified and invited, full profiles, basic listings. `/members` redirects here; Roost's page stays in the code.
- **Saved contacts** (`/contacts`): the star saves a member, with a private note.
- **Admin** (`/admin/badges`): one holder per trade per league, and verified members, both with history.

## Migration

`20261224090000_astra_directory.sql`. Clients have no write access to any new table. They save through functions bound to `auth.uid()`, and read other members only through `search_directory()`, `member_business_profile()` and `list_saved_contacts()`, which leave locked parts out.

| Table | Holds |
| --- | --- |
| `business_profiles`, `business_areas` | Listing and full profile; up to 5 more areas |
| `contact_methods` | Phone, email, WhatsApp, Messenger |
| `full_profile_unlocks` | `full_profile_unlocked_at`, one row for good |
| `trade_badges`, `member_verifications` | Current and past, with who and when |
| `saved_contacts` | Private notes; the API's service role cannot read them |

The unlock runs on every change in `point_activities`, on approval, and hourly by pg_cron (`powerbase-unlock-full-profiles`, minute 7).

## Decisions to confirm

1. **Contact methods are part of the full profile**, as the P4 brief lists them. Document 17 puts them in the basic listing. A basic member is reached by chat from day one. To open them earlier, remove the unlock check from `can_view_contacts()` and `save_contact_methods()`, and show the section on a locked profile.
2. **Buyers' contact methods stay private.** A member who only looks for services can store them, but nobody else sees them.
3. **The directory lists only members who offer something** (document 17). Buyers are found through the top search and can be saved from their profile.
4. **Checklist, `basic_listing`:** a buyer needs an area and one line about what they look for. A provider also needs a trade.
5. **Roost's bio, website and location** on `profiles` were open to everyone, so members can no longer write them. Bios and valid https websites moved to the new table; other website values were cleared. The Settings page links to the profile instead.
6. Social links must point to the named site, and a bio may not hold a link unless the member may have a website. Otherwise both would be a way around the website rule.
7. A badge ends when its holder leaves the league or stops offering services.
8. Roost's cover picture stays open to everyone. It is not in the list of locked fields.

## Photos

`POST /api/upload/file` with folder `business`: pictures only, 10 MB, full profile required. `GET /api/upload/content/:key` asks `can_view_business_photo()`, for admins too. Saving a profile deletes the photos taken off it, and Cancel deletes the ones just uploaded. If that call fails, or the tab closes before saving, the file stays in storage and only its owner can open it.

## For other phases

- **P5:** `award_achievement` gets `full_profile_unlocked` and `first_saved_contact`; `complete_checklist_step` gets `basic_listing` (on every save of a complete listing) and `first_saved_contact`. Both must accept repeats. The profile header still reads Roost's leaderboard for points, so it can show 0 beside the real total.
- **P6:** `full_profile_progress()` returns `unlocked, unlocked_at, days_left, points_left, points`. `progressText()` and `progressValue()` are in `src/features/profile-business/business.ts`. Link to `/contacts` from Me.
- **P7:** `trade_badge_holder(league, trade)` returns null when there is no holder or they are banned. Match requests on `business_profiles.trade_id`, `market_id` and `business_areas`; count more areas only when `is_full_profile_open(user)`. Narrow `can_view_contacts(viewer, member)` if needed.
- **P8:** add blocking to `can_view_member(viewer, member)`. Directory, profiles, photos and saved contacts all use it. Account deletion must also remove `users/<id>/business/` files.
- **P11:** set `VITE_FEATURE_DIRECTORY`, `VITE_FEATURE_CONTACTS` and `VITE_FEATURE_ADMIN_BADGES` to true.

## How to test

Reset, create the admin, then `scripts/dev/db-test.sh --alt` (138 checks in `p4_directory`). In the browser, sign in as Maya, search "videographer Miami", save Arif, write a note at `/contacts`, then sign in as the admin and look for it. Ella's profile is locked, Leo is invited, Noah is verified, Arif and Imani hold badges.

| Night | Day |
| --- | --- |
| [Directory, 375 px](P4/directory-375-dark.png) | [Directory, 1440 px](P4/directory-1440-light.png) |
| [Arif for Maya, 375 px](P4/arif-375-dark.png) | [Arif for Maya, 1440 px](P4/arif-1440-light.png) |
| [Saved contacts, 375 px](P4/contacts-375-dark.png) | [Locked profile, 375 px](P4/ella-own-375-light.png) |
| [Badges, 1440 px](P4/badges-1440-dark.png) | |

## Shared files touched

`src/App.tsx` (the `/members` redirect), `src/pages/Profile.tsx`, `src/pages/Settings.tsx`, `CommunityMembersWidget.tsx` and `GroupMembers.tsx` (links to the directory), `server/src/routes/upload.ts`, `docs/DEV_PLAN.md` (P4 heading).

## Known gaps

- The hourly job means a member can wait up to an hour after the seventh day.
- Superadmin backups are full database dumps, so they contain private notes, as they do private messages.
- Removing a star deletes the note, after a question.
- Seed members have no photos, because a seed cannot upload files.
