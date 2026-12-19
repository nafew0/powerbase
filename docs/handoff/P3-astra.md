# P3 — Joining, approval, invites and QR

## What changed

- Sign-in and joining use six-digit email codes. The password flows remain behind `PB_FEATURES.passwordAuth`. Local confirmation, sign-in and invite templates use `{{ .Token }}`.
- The mobile application collects a name, optional photo, intent, leagues, trade and area for providers, contribution and referral answer. It keeps the QR source through verification. Submission plays a tier 3 celebration without granting points.
- Admins can review answers, approve or decline, and include a reason. The decision, league memberships on approval and in-app notification commit together. The server then sends email. The visible waiting page checks every five seconds and opens the feed after approval.
- An invite grants access and league membership when the recipient proves ownership of the email. The short welcome skips application questions. Resending renews the 14-day window. Revoking blocks redemption. Invites award zero points.
- Admins can create labelled QR links, download PNG and SVG files and see application and approval counts by source.

## Migrations added

`20261219183900_astra_join.sql` adds three tables with RLS, profile fields, the decision notification type and guarded functions. Existing accounts stay approved. New accounts start pending. A trigger protects membership and invitation fields. No Roost table was dropped or earlier migration edited.

The shared session check now enforces membership alongside bans and MFA. Pending and declined accounts can read their own profile and application. Onboarding exposes a limited choice list to eligible applicants. Message policies also check approval. The server derives the acting admin from the verified token and limits the decision function to the service role.

### P4 and P5 fields

| Field | How to use it |
| --- | --- |
| `profiles.member_status` | One of `pending`, `approved`, `declined`. Admins and moderators retain access. |
| `profiles.invited_by` | Join to `profiles.id` for the inviter's display name. It can become null if the inviter leaves. |
| `profiles.invited_at` | The accepted invitation's send time. Its presence marks invited members for the P4 full profile and P5 week-one exemption. |
| `profiles.welcome_completed_at` | Distinguishes an unfinished invite welcome from a completed one. |
| `applications.user_id` | Profile ID. Read `intent` (find, offer, both), `league_ids`, `trade_id`, `market_id`, `source_code` and `invite_id` here. Invited members can omit contribution and referral answers. |
| `invites.accepted_by`, `invites.accepted_at` | Record who claimed the invitation and when. |

## How to test

From `app-astra` with the alternate environment configured, restart the alternate stack once if it was running before the templates changed. The reset replaces the local 553xx database. Run the SQL suites on the fresh seed before reviewing any applications.

```sh
scripts/dev/alt-supabase.sh stop
scripts/dev/alt-supabase.sh start
scripts/dev/alt-supabase.sh db reset
ADMIN_EMAIL=admin@example.test scripts/dev/create-local-admin.sh --alt
for suite in supabase/tests/p2_leagues.sql supabase/tests/p3_join.sql
do
  docker exec -i supabase_db_powerbase-alt psql -v ON_ERROR_STOP=1 -U postgres -d postgres < "$suite"
done
npm run check
npm run build
npm run build:server
npm run dev:all
```

1. Sign in on desktop at http://localhost:5175/login with the local admin in `server/.env`. The queue starts with Jules, Amina and Rory. Jules came from the Miami meetup.
2. Open `/join?src=meetup` in a separate 375 px session. Use a fresh `@example.test` address and the code in [Mailpit](http://127.0.0.1:55324). Upload a photo, select Both, two leagues, a trade and an area. Submit with 15–500 characters for the contribution. Try Home and Messages while waiting.
3. Approve the applicant at `/admin/applications`. Check Mailpit, automatic feed entry, both memberships and the notification. Decline a second applicant with a reason and check the email and waiting card.
4. At `/admin/invites`, resend the open invite for `jamie@example.test` or invite another test address. Choose “I have a code” on the join page. Complete the short welcome and verify the profile fields above. Revoke another invite before verification and confirm it cannot skip review.
5. At `/admin/qr`, check the meetup counts, create another source and download both formats. Use a reachable frontend origin for a physical phone. Localhost testing used mobile browser emulation.

The database suites passed 16 P2 and 36 P3 assertions, including expiry, self-approval, message access and invite attribution. Direct API checks returned zero posts and messages for Jules and four posts and two messages for Maya. Both received HTTP 403 from review, invites and QR creation when supplying an admin role in the body.

## Screenshots

| Screen | Night | Day |
| --- | --- | --- |
| League choice at 375 px | [Night](P3/leagues-375-dark.png) | [Day](P3/leagues-375-light.png) |
| Waiting at 375 px | [Night](P3/waiting-375-dark.png) | [Day](P3/waiting-375-light.png) |
| Review queue at 1440 px | [Night](P3/queue-1440-dark.png) | [Day](P3/queue-1440-light.png) |

## Requests for Opus

- Review three shared-file exceptions. The alternate Supabase script copies HTML because the CLI rejected the template symlink outside its project root. The account middleware gates service-role routes and supplies the verified admin ID. The upload route restricts pending uploads to the caller's own avatar. Database types were regenerated on the alternate stack.
- P9 should keep rules and library readable from the waiting page. Both currently use the existing placeholders.
- For P11, copy the three HTML templates into the [Supabase Cloud email template settings](https://supabase.com/docs/guides/auth/auth-email-templates), enable confirmations and configure six-digit codes lasting 600 seconds. Set VITE_FEATURE_JOIN, VITE_FEATURE_ADMIN_APPLICATIONS, VITE_FEATURE_ADMIN_INVITES and VITE_FEATURE_ADMIN_QR to true for release. Keep VITE_FEATURE_PASSWORD_AUTH off.

## Known gaps

Decision email delivery has no retry queue. A delivery failure is surfaced to the admin and the saved decision stands. The decline notification stays stored while the declined account is restricted to the waiting page. The invitation lasts 14 days even when its email code expires sooner. Request a fresh code to continue.
