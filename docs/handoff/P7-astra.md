# P7: Service requests

## What changed

- **`/requests`** has three tabs. **New** asks for league, trade, area and need, and shows who gets it first before sending. **Mine** shows the status, the 24-hour ring and who is interested. **For me** lists the requests a provider may answer.
- **`/requests/<id>`** is the page behind every notification. The buyer sees each interested provider's note, card, contact buttons and Message. The provider sees the need, and "Interested" with a note.
- **Follow-ups** on day 3 and day 7, closing on day 14, or earlier by the buyer with an outcome.
- **`/admin/requests`**: every request, with filters, answers and one recommendation per request.
- The directory shows "Ask with a request" once a trade and an area are chosen.

## Migrations

`20261226100000_astra_request_types.sql` (notification types) and `20261226100100_astra_requests.sql`. Clients have no write access to the four tables. Providers have no table route to a request: they read through `requests_for_me()` and `get_request(id)`.

**`opens_at` alone decides who sees a request, and every read compares it with the clock.** The job `powerbase-requests` runs every five minutes and only sends notices, asks follow-ups and closes. If it is late, nothing is shown early or hidden late.

## Columns for the metrics (P9)

| Metric | How |
| --- | --- |
| Interested provider within 48 hours (goal 70%) | `service_requests.first_interest_at <= created_at + interval '48 hours'`. Withdrawing does not clear it. Leave out requests younger than 48 hours |
| Connection confirmed (goal 30%) | `service_requests.connected_at IS NOT NULL`. `connected_with` is the provider, or null for someone else |
| Each answer | `request_followups`: `day` (3 or 7), `answer` (`yes`, `no`, `looking`, or null when not answered), `provider_id`, `answered_at` |
| How it ended | `close_reason`: `connected`, `not_needed`, `no_match`, `expired`, `left_league` |

A deleted account takes its own requests with it, so old numbers can drop slightly.

## Notification types (P8 adds email and preferences)

| Type | To | When |
| --- | --- | --- |
| `request_routed` | Badge holder | A request is theirs for 24 hours |
| `request_open` | Every matching provider, except the first holder and those who answered | It opens to everyone. Once per request; while such a notice from the past day is unread, it is updated instead of repeated |
| `request_interest` | Buyer | A provider answers for the first time |
| `request_recommendation` | Buyer | An admin recommends someone |
| `request_follow_up` | Buyer | Day 3, day 7, and when day 14 closes it |

Notices name the trade and area, never the buyer or their words. `email_pending` stays false. An updated `request_open` keeps its row and gets a new `created_at`.

## Decisions to confirm

1. **Badge removed, moved, or holder banned, gone or no longer offering:** the 24 hours end at once, for good. A new holder sees the request with everyone else and does not get another 24 hours.
2. **The buyer holds the badge:** it opens to everyone else at once.
3. **A badge covers its whole league.** The holder gets requests from every area, also areas they do not list.
4. **"Other"** works like any trade and reaches members who chose "Other". The form says so.
5. **Providers see the buyer's name and photo only.** Document 17 hides the phone and email; the name and photo are on every member's basic listing. There is no link to the buyer's profile, because it has a Message button.
6. **A buyer's text may not hold a phone number, email or link.** Otherwise it would leak what the rule protects. Numbers written as words get through.
7. **A recommended member is not told and does not get to see the request** unless the usual rules show it. The buyer decides.
8. A provider who answered keeps the request, also after it closes.
9. After a "yes", day 7 is not asked.
10. Notes may hold a link only from badge holders and admins, as on profiles.
11. At most 10 requests a day per buyer, so opening and closing cannot flood a holder.
12. A buyer who leaves the league closes their open requests there.
13. The first interested provider plays the tier 3 milestone (DESIGN §7.1) through `queue_milestone()`, once per request on any device. No points.

## Chat today

A request has no button for a provider to write to the buyer. The general chat still lets any approved member write to any other: a provider can search for the buyer's name and send a message. Closing that is a chat rule, not a request rule. Decide it with blocking in P8.

## For other phases

- **P8:** blocking added to `can_view_member()` works here both ways: a blocked pair never see each other's requests, cards or recommendations, and a block during the 24 hours opens the request within five minutes. Global search does not include requests, on purpose.
- **Mobile:** use `preview_request`, `send_request` (`p_first` is the holder shown, or null), `my_requests`, `requests_for_me`, `get_request`, `express_interest`, `withdraw_interest`, `answer_follow_up`, `close_request`. Types are in `src/features/requests/requests.ts`.
- **P11:** set `VITE_FEATURE_REQUESTS` and `VITE_FEATURE_ADMIN_REQUESTS` to true. pg_cron must be on.
- `/api/requests` still answers 501; nothing here needs the server.

## How to test

Reset, create the admin, then `scripts/dev/db-test.sh --alt` (188 checks in `p7_requests`). Eight sends at the same moment left exactly three open requests; that was tried by hand, because pgTAP runs in one session.

In the browser: Maya's request is with Arif for 21 hours. Ben has two answers, Ella has a recommendation and a question waiting, and Leo's is closed with a connection. Rosa is a second Miami videographer who sees nothing until the hand-off. To move the clock:

```sql
UPDATE service_requests SET created_at = created_at - interval '1 day', opens_at = opens_at - interval '1 day',
    closes_at = closes_at - interval '1 day', first_interest_at = first_interest_at - interval '1 day' WHERE status = 'open';
SELECT run_request_jobs();
```

| | |
| --- | --- |
| [Maya sends](P7/maya-sent-375-dark.png) | [Arif answers](P7/arif-answers-375-dark.png) |
| [Rosa after 24 hours](P7/rosa-after-24h-375-dark.png) | [Maya chooses](P7/maya-interested-375-dark.png) |
| [Follow-up, Day](P7/follow-up-375-light.png) | [New, 1440 px](P7/new-1440-dark.png) |
| [Two interested, 1440 px](P7/two-interested-1440-light.png) | [Admin, 1440 px](P7/admin-1440-dark.png) |

## Shared files touched

`src/layouts/AdminLayout.tsx` (Requests is for admins only; platform moderators no longer see a menu item they cannot open), `supabase/seed.sql` (own section at the end, with two new members, Rosa and Omar), `supabase/tests/p4_directory.sql` (one line removes those two before its exact lists), `DirectoryPage.tsx`, `AdminBadgesPage.tsx` and `BusinessSections.tsx` from P4 (a link, and three exports), `src/types/database.ts`.

## Known gaps

- On a phone, notices are only visible from P8 on, because `/alerts` is still a placeholder. The tab counts on `/requests` work today.
- A withdrawal reaches the buyer's open page on the next visit or reload, not live.
- Buyers cannot edit a request; they close it and send a new one.
- An area or trade used in a request cannot be deleted by an admin, as with profiles.
