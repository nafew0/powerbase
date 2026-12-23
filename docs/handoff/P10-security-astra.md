# P10, security half (astra branch, 23 December 2026)

A review of the whole app as someone hostile would use it, on a local copy only. The browser tests of P10 are on the `opus` branch.

**Result:** members' private data was already well closed: nobody could read contacts, notes, chats, points, reports or applications of others. The review found two serious holes and a number of smaller ones. All of those are fixed, each with a test. What is left is listed below; none of it needs to stop the launch, but the launch list does.

## Findings

Severity is the real effect for about 100 members who were let in by an admin.

| # | Severity | What was possible | Now | Test |
| --- | --- | --- | --- | --- |
| 1 | **High** | Register someone else's email address with your own password. When that person later joined with an emailed code, your password worked for their account. It also worked for invited people | The password is dropped when the address is proven | `p10_fixes` 1 |
| 2 | **High** | One post could cover the whole app for everyone, for example with a false "sign in again" page. Posts could use the app's own style classes | Posts keep their text and links, nothing else | `postHtml.test.ts` |
| 3 | Medium | An ordinary post with awkward text, a very long text or a very long search kept the database busy for seconds; a few at once would stop the app | Same checks in milliseconds, length looked at first, searches cut at 100 characters | `p10_fixes` 6 |
| 4 | Medium | A visitor without an account could make the API server hold large files in memory | Who sends it is checked first. Members send pictures up to 10 MB, five at a time, 80 in 15 minutes. Larger files only from people who run a group | `p10-routes` |
| 5 | Medium | Thousands of messages in one request, each with its own alert. Repeating a reaction or a follow alerted each time | Per hour: 400 messages, 200 comments, 60 posts, 600 reactions, 200 follows. One alert per reaction and follow a day | `p10_fixes` 7 |
| 6 | Medium | An attachment, profile picture or cover could point to any address, which then learned who looked, or passed off a stranger's file as an attachment | Only uploaded files | `p10_fixes` 2 |
| 7 | Medium | The rule "links are for badge holders and admins" could be avoided with odd spellings | A link in a post is ours, a mail address or a phone number, or it is refused | `p10_fixes` 6 |
| 8 | Medium | An admin could remove the owner by changing the row directly | Refused, as in the normal way | `p10_fixes` 3 |
| 9 | Medium | The picture folder that anyone can open also took PDFs, archives and videos | Pictures only | `p10-routes` |
| 10 | Low | Writing under a lesson of a private classroom without being in it, if you knew its id | Refused | `p10_fixes` 5 |
| 11 | Low | Who removed a member, and when, was readable by every member | Closed, like the reason | `p10_fixes` 3 |
| 12 | Low | The row of a buyer's own old request still held the id of someone they had blocked | Those two columns are closed | `p8_visibility` |
| 13 | Low | "Forgot password" answered faster for unknown addresses, a reset link could be used twice in the same moment, and old sessions stayed signed in | Same answer at once, one use, other sessions end | `p10-routes` |
| 14 | Low | The second step at sign-in counted only after the server had noted it on the profile | The phone code itself counts, in the database and the API | `p10_actors`, `p10-routes` |
| 15 | Low | A sender could date a message or store it as already read; a receiver could change its id | Fixed by the database | `p10_fixes` 5 |
| 16 | Low | Whoever created a league could change or delete it, also after losing the admin role | Admins only | `p10_fixes` 5 |
| 17 | Low | Names, titles and sign-up data had no length limit | 80 and 200 characters | `p10_fixes` 2, 6 |
| 18 | Low | Admins could open a chat photo if they had its address, although chats are closed to them | Only a reported one | `p10-routes` |
| 19 | Low | Email addresses in the server log, internal errors on the health page, email previews on when `NODE_ENV` was forgotten, a missing picture remembered for a year | Fixed | `p10-routes` |
| 20 | Low | Unused rights: visitors held write rights on most tables, stopped only by the row rules | Taken away | `p10_map` |

## Changes for members

Only at the edges: the limits of number 5, five uploads at once, and link spellings that were never meant to pass. A comment under a lesson or an answer to a comment needs to be in the right place, which the app always did. A request that hits a limit gets a plain sentence with code `P0001`.

**Phone app:** no function changed its name, arguments or answer, and no call it makes is refused in normal use. It reads no column that was closed. This comes from reading every call in `mobile/src/api` and from its database suites; the app itself was not run.

## The known items

| Item | Decision |
| --- | --- |
| Who removed a member, and when | Closed (11). *That* someone is removed stays visible in the raw profile, because lists and rules use it |
| Last seen and online | Stay visible to members, because the app shows who is online. See "left" below |
| Id of a connected member | Closed (12) |
| Two-step sign-in | Turned on in `supabase/config.toml`, and tried for real: set up in Settings, then a new device was asked for the code. Before the code, the database and the API give nothing |
| Lesson pictures and covers | Stay public with an address nobody can guess. They hold pictures only now. Put anything confidential in a file or video, which are private |
| Chat photo a few seconds after its message | No leak: until it belongs to the message, only the sender's account could name it, and nobody can open it |
| Hidden Roost features | Closed while their switches are off: members read and write nothing, and their routes do not exist. Activations now refuse to store a password while off, also from admins. Keep it off: it still stores them as plain text |

## Left as it is

In general terms, because this repository is public. The lead has the details.

| Severity | What | Why |
| --- | --- | --- |
| Medium | Backups can be downloaded by every admin, and a backup holds everything, also chats | Who may do that is a product decision. Suggestion: the owner only |
| Low | The raw profile row says a little more than the screens do | Needs changes in many screens |
| Low | The leaderboard can be asked for unusual periods | Shows no more than activity that is public anyway |
| Low | Someone who runs a league can change who else runs it, themselves included | As in Roost; a product decision |
| Low | A video link works for up to three hours after someone lost access | As planned in the classrooms note |
| Low | Realtime tells listeners the id of a deleted row, without its content | How Supabase works |
| Info | `npm audit`: one advisory for DOMPurify about an option we do not use. The server has none | Update with the next normal update |

## Tried, and it held

- 11 kinds of account and an expired and a forged token, against all 91 tables and views and about 100 functions, in the database and over HTTP: reading, changing, deleting, and adding rows in someone else's name.
- Role, tier, points, badges, unlocks, checklist and membership cannot be set by a member, on any column.
- At the same moment: 12 posts and 50 in one request (3 counted), 25 comments (10 counted), 8 requests (3 stored), the same rewards claimed six times (given once), 30 reports (20 a day), the same report six times (once).
- Realtime: strangers, applicants, removed and blocked members hear nothing of others. The leaderboard topic is for members.
- Storage: nothing without the API server, no way out of a folder, no HTML or SVG, video links cannot be changed or extended.
- The API: other sites, made-up addresses in `X-Forwarded-For`, broken and huge bodies.
- The production build: no secret, no source map, no password sign-in, no hidden page. It runs with the stricter page rules now in `nginx.conf`: only our own scripts.
- Scripts in posts and emails, by test. For comments, chat, guides, lessons, names, alerts and profile links the code was read: text stays text, and addresses are checked by the database. The server fetches no address a member can choose, and there is no open redirect.

## Not tested

- The real Supabase Cloud project, hosting and domain: they do not exist yet.
- Backups: this machine has no backup storage. The code was read.
- Push to real phones, the phone app itself, and the hidden Roost features with their switches on.
- Many attackers at once. Speed was measured on a very busy machine, so only the comparison counts.
- Supabase's own software.

## For P11, before the first invitation

1. **Supabase sign-in settings** (the local file is not sent to the cloud by itself): two-step sign-in on; one email a minute per address, not one a second; passwords of at least 10 characters, and "secure password change" on; a CAPTCHA for the email code; only the live address as redirect.
2. `own_hosts` in `site_settings` holds the live domain, or links to PowerBase itself are refused.
3. `NODE_ENV=production`, `ALLOWED_ORIGINS`, and `TRUST_PROXY_HOPS` with the real number of proxies. Never the API server without one.
4. The page rules of `nginx.conf` on whichever host is chosen. `netlify.toml` and `vercel.json` do not have them. In `img-src`, replace `https:` with the addresses of the API and of Supabase.
5. Leave `VITE_FEATURE_PASSWORD_AUTH` and all `FEATURE_*` of hidden features unset.
6. Decide who downloads backups, and store them apart from the other files.
7. Write down how the owner helps someone who lost their phone: remove the factor in the Supabase dashboard. The admins should turn the second step on.
8. Run `supabase/tests` once against an empty copy of the cloud project, before members are in it.

## Migration and tests

`20261229100000_astra_p10_security.sql`. New suites: `p10_map` (the reviewed list of tables, rights, rules, functions, Realtime and storage), `p10_actors`, `p10_fixes`; `server/test/p10-routes.test.cjs`; `src/components/feed/postHtml.test.ts`; `src/test/csp.test.ts`.

**`p10_map` and `p10-routes` fail on purpose** when a table, right, rule, function or route is new or changed. Read the line they print, decide who may use it, then add it to the list.

Old tests changed: `p7_requests` and `p8_visibility` (closed columns), `post_photos` (its made-up file addresses), `p8_alerts` (one check depended on the order of storage and failed once in a while).

## Shared files touched

`supabase/config.toml` (two lines), `nginx.conf`, `server/src/index.ts`, `server/.env.example`, `src/components/feed/PostCard.tsx` (its cleaning moved to `postHtml.ts`), `src/types/database.ts`. Restart the local stacks after merging, so that two-step sign-in is on.

## Added in review

Two items from the open list were plain mistakes, not product decisions, so they are fixed in `20261229110000_astra_p10_roles_and_periods.sql` (tests: `p10_fixes`, parts 9 and 10):

- Only the admin of a league or classroom, or a PowerBase admin, gives roles there, and removes someone who has one.
- Boards asked for by date count whole weeks. A member's own rank, and an admin's question, keep exact dates.

`20261229120000_astra_p10_rule_speed.sql` changes no rights. Many row rules asked "is this session allowed" and "is this an admin" again for every row, and the stricter second-step check made that expensive: on a busy computer, reading the 44 areas took up to a second. Every rule now asks once per query. Before and after were compared for 41 accounts and all 91 tables and views: no difference. Write new rules with `(SELECT is_session_allowed())` and `(SELECT auth.uid())`.
