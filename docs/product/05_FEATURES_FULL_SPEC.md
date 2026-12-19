# 05 — Features Full Spec: PowerBase

> **What this file is:** every feature found in the workspaces, with description, user stories, acceptance criteria, roles, and priority. Priority means: **MVP** = decided and needed for launch; **Later** = decided but explicitly future/not now; **Cut** = decided against; **[NOT DISCUSSED]** = never decided. Features marked `[NOT DISCUSSED]` have no acceptance criteria — they cannot be built from this export.
>
> **Reality check:** the hub as built is a single-workspace admin tool, not a multi-user app. Several features below are Facebook-native (feed, posting) or human processes (Messenger onboarding, removal). "Built" means it exists in the hub or in Facebook; "Designed" means decided but not built; "Not built" means never designed. See `12_TECHNICAL_BUILD_STATE.md`.

## 5.1 Feature priority table

| # | Feature | Priority | State |
|---|---|---|---|
| F1 | Sign-up / joining (Facebook join + membership question) | MVP | Built (Facebook) + hub support |
| F2 | QR-code onboarding (QR → sign-up, incl. t-shirt) | MVP (Dylan's request) | `[NOT DISCUSSED]` in build record |
| F3 | Invites / fast-track | MVP | Designed; form `[NOT DISCUSSED]` |
| F4 | Feed: posts, comments, likes | MVP | Built (Facebook-native) |
| F5 | Mini-profiles + badges + 5-image shop | MVP | Built (hub) |
| F6 | Business catalog + Mod catalog directory | MVP | Built (hub) |
| F7 | Personal dashboard / My Dashboard (CRM) | MVP | Built (hub, single-user) |
| F8 | Points / streaks / levels / badges / leaderboard | MVP | Built (hub) — scorer bug open (Bug 42) |
| F9 | Checklists (Welcome, Level 2) | MVP | Built (hub) |
| F10 | Activity logging / points claim (11:30pm + midnight tally) | MVP | Partially built — typed log only; screenshot reading not built |
| F11 | Resources / file library / e-books | MVP | Built (hub library; content outline-only) |
| F12 | Tags / categories / search / directory / matchmaking | MVP (directory+search); rest `[NOT DISCUSSED]` | Directory+search built; tags/matchmaking not built |
| F13 | Announcements | MVP | Built (weekly recap + winner post) |
| F14 | Events and conferences | Later | `[NOT DISCUSSED]` — mentioned by Dylan, never designed |
| F15 | Notifications | MVP (partial) | Messenger onboarding + forum-app notifications; no in-app notification system |
| F16 | Messaging (member-to-member) | `[NOT DISCUSSED]` | No in-app messaging designed; Messenger used for onboarding only |
| F17 | Moderation tools / super-admin panel | MVP | Built (hub CRUD + flags) |
| F18 | Weekly recap (auto-generated) | MVP | Built (hub; drafts only) |
| F19 | Moderator application + approval + banner ads | MVP | Built (hub) |
| F20 | Verification badge (photo validation) | MVP | Designed; validation workflow not built |
| F21 | Storefront pages (regional) | Later | Designed in one sentence; not built |
| F22 | Member-owned CRM branch (optional) | Later | Designed; not built as software |
| F23 | Prestige ranking (thousands of points) | Later | Future-only; no tiers set |
| F24 | Per-member e-book read tracking | `[UNDECIDED]` | Offered; no approval |
| F25 | Auto-scoring from Facebook / live monitoring | **Cut** | Decided against (account risk) |
| F26 | Grok / computer-use automation | **Cut** | Decided against (closed decision) |
| F27 | Email marketing onboarding | **Cut** | Messenger instead, decided |

```mermaid
quadrantChart
    title Feature priority — value vs build state
    x-axis Low value --> High value
    y-axis Not built --> Built
    quadrant-1 Ship it
    quadrant-2 Core, needs work
    quadrant-3 Park it
    quadrant-4 Reconsider
    "Points/streaks/leaderboard": [0.9, 0.75]
    "Mini-profiles + catalog": [0.9, 0.8]
    "Welcome checklists": [0.85, 0.9]
    "Mod application + banners": [0.8, 0.85]
    "Weekly recap": [0.75, 0.7]
    "Resources/e-books": [0.8, 0.5]
    "Claim form (screenshots)": [0.85, 0.3]
    "Photo verification": [0.7, 0.25]
    "QR onboarding": [0.8, 0.05]
    "Storefronts": [0.65, 0.1]
    "Events/conferences": [0.5, 0.05]
    "Prestige ranks": [0.4, 0.1]
    "Live monitoring": [0.2, 0.0]
    "Grok automation": [0.15, 0.0]
```

## 5.2 Feature specs

### F1 — Sign-up / joining
- **Description:** a person joins a league. In the Facebook implementation: request to join the Facebook group; ESMG asks "How are you going to add value to this community?" (1–2 sentences); a human reviews and approves. In PowerBase (app), this becomes native sign-up — flow `[NOT DISCUSSED]`.
- **User stories:** as a new member, I answer one question so a human can judge my intent; as an admin, I read each answer and approve or decline.
- **Acceptance criteria:** membership question shown at join (ESMG); answer constrained to 1–2 sentences; approval is human-only; no automation judges intent.
- **Roles:** member (applies), admin/moderator (reviews).
- **Priority:** MVP. **State:** built in Facebook; hub has no join flow.

### F2 — QR-code onboarding
- **Description:** people join mostly through Dylan — e.g. a QR code, possibly printed on a t-shirt, that leads to sign-up.
- **User stories:** as a person meeting Dylan, I scan a code and land on sign-up.
- **Acceptance criteria:** `[NOT DISCUSSED]` — no QR design, destination, sign-up flow, or t-shirt spec exists anywhere in the Dec 1–7 record. This is Dylan's 2026-12-12 statement only.
- **Roles:** super admin (issues), member (scans).
- **Priority:** MVP per Dylan's request. **State:** not designed. See `14_OPEN_QUESTIONS.md` Q1–Q3.

### F3 — Invites / fast-track
- **Description:** members invite quality people; people who already know Dylan accept his invitation and are fast-tracked into the business catalog from day one, even if they never want to moderate.
- **User stories:** as Dylan, I invite someone I know and they are listed in the catalog on accepting; as a member, I invite people who will make the group better.
- **Acceptance criteria:** fast-track listing on acceptance; no moderator role required; invite quality bar ("will this person make the group better for the members already here?").
- **Roles:** super admin (invites), member (accepts / invites).
- **Priority:** MVP. **State:** rule + guide page built; the "quick form with a button" for fast-track listing was never built (no such action in the hub). `[UNDECIDED]`: whether fast-tracked contacts face the same week-one rule.

### F4 — Feed: posts, comments, likes
- **Description:** the group's feed is Facebook's feed: members post, comment, react. Rules: "Be real and be honest" — every post unique with a real caption written for the group; no sharing from social media without a caption; no dropping a Marketplace listing as a plain promo. "Be kind and respectful — no rage baiting just for the sake of rage baiting."
- **User stories:** as a member, I post an offer, a lesson, a question; I comment on others' posts; I react.
- **Acceptance criteria:** posts are unique + captioned; moderated so the group stays useful, not spammy.
- **Roles:** all.
- **Priority:** MVP. **State:** built — in Facebook, not in the hub. The hub has no feed. In the PowerBase app this must be built natively (post/composer, comments, reactions). `[NOT DISCUSSED]`: feed ranking, post types beyond text, media upload rules, or reporting.

### F5 — Mini-profiles + badges + 5-image shop
- **Description:** a group-specific profile: contact info, trade, what you sell, one primary market + 4–5 secondary markets, group avatar, up to 5 images "like a little Instagram shop", verification badge. Regional leagues: unlocks at 1 week + 75 points. ESMG: open to everyone.
- **User stories:** as a member, I fill in my profile once unlocked so members can find and buy from me; as a customer, I tap a name and see what they sell without leaving.
- **Acceptance criteria:** gate enforced (regional); all fields fillable; max 5 images; avatar separate from Facebook picture; verification badge only after live-photo validation.
- **Roles:** member (owns), moderator (verifies), admin.
- **Priority:** MVP. **State:** built in hub (`member_profiles`, `my_profiles`, `saveMyProfile`, `uploadProfileImage`). See `07_PROFILE_SCHEMA.md`.

### F6 — Business catalog + Mod catalog directory
- **Description:** the business catalog (fast-track listings + member profiles) and the Mod catalog (one banner ad per moderator: name, business, badge, bio, website, social tags). Searchable in the hub Members tab.
- **User stories:** as a customer, I search a trade ("insurance") or a place ("Texas") and find a business; as a moderator, my banner is created automatically when my application is approved.
- **Acceptance criteria:** banner auto-created from application fields on approval; catalog searchable; fast-tracked contacts listed from day one.
- **Roles:** member (listed), moderator (banner), admin (approves).
- **Priority:** MVP. **State:** built in hub (`listModCatalog`, `listMemberProfiles`).

### F7 — Personal dashboard / My Dashboard (CRM)
- **Description:** each member's own little CRM inside their space: points, streak, week-one status, badges, leaderboard position and weekly top five, a "what to do next" list, an activity logger; plus tracking of who they have connected with — who they comment on most and who comments back — so they do not have to dig through notifications.
- **User stories:** as a member, I open My Dashboard and see my score, my streak, what to do next, and who I've been talking to.
- **Acceptance criteria:** shows points, streak, week-one status, badges, leaderboard position, weekly top five, next steps, activity log, connections.
- **Roles:** member (views own only).
- **Priority:** MVP. **State:** built in hub as a single-user dashboard (`getMyDashboard`, `my_activity`, `my_interactions`, `my_checklist`, `my_profiles`). **Gap:** it is not per-member — there is no multi-user account system, and the connection/relationship tracking cannot be automated from Facebook: it is a member-kept log (the member records who they connected with; the dashboard organises what they recorded). See `12_TECHNICAL_BUILD_STATE.md` §12.4. The hub lives outside Facebook, so members must leave Facebook to reach it.

### F8 — Points / streaks / levels / badges / leaderboard
- **Description:** the gamification engine. Full rules in `06_GAMIFICATION_RULES.md`. Final scoring: comments 3, posts 5, first comment 5 (once), streak 5 + streak day (no cap stated), likes 0, invites 0. Badges Gold (#1), Silver (#2–#5), Bronze (all other earners at ~50). Leaderboard is a running tally; weekly post names the top winner and top five.
- **User stories:** as a member, I earn points for real activity, protect my streak, chase the badge and the top five.
- **Acceptance criteria:** points table exactly as in `06_GAMIFICATION_RULES.md`; streak resets to 5 on a missed day; leaderboard updates at the midnight tally.
- **Roles:** member (earns), admin/moderator (verifies, spot-checks).
- **Priority:** MVP. **State:** built in hub — **with an open bug:** the server scorer (`logMyActivity`) and the client constants (`POINTS_ROWS`, `POINT_OPPORTUNITIES`) still award 1 point per like and 10 per 100 invites, and one live guide step ("How to dominate the group", all four groups) still teaches the old table. Bug 42, status `watching`. See `12_TECHNICAL_BUILD_STATE.md` §12.6.

### F9 — Checklists (Welcome, Level 2)
- **Description:** the Welcome checklist is the welcome guide itself (20 steps ESMG, 23 steps regional), worked in order; finishing it unlocks the Level 2 secondary checklist ("Growing in the group"). Full verbatim text in `06_GAMIFICATION_RULES.md` §6.6 and `10_UI_COPY_AND_CONTENT.md`.
- **User stories:** as a new member, I work the checklist one page at a time and always know what to do next.
- **Acceptance criteria:** steps in fixed order; first step is responding to the pinned intro post; Level 2 stays locked until checklist one is done.
- **Roles:** member.
- **Priority:** MVP. **State:** built in hub (guide steps + `toggleMyChecklistItem` + `SECONDARY_CHECKLIST`).

### F10 — Activity logging / points claim
- **Description:** members claim points by 11:30pm with a screenshot of their own Activity Log for that day (Profile > three dots > Activity Log > Interactions), submitted through the hub claim form. At midnight the hub tallies everything logged. Unlogged activity scores zero that day.
- **User stories:** as a member, I screenshot my Activity Log and submit it before 11:30pm so my points count.
- **Acceptance criteria:** claim window closes 11:30pm; midnight tally; proof required; insufficient/unreadable/undated proof rejected automatically; invites cannot be claimed this way.
- **Roles:** member (claims), admin/moderator (spot-checks vs public feed).
- **Priority:** MVP. **State:** **partially built.** The hub's `logMyActivity` takes typed input (kind, quantity, note, person name) — there is no screenshot upload, no screenshot reading, and no automatic proof check in the built form. The screenshot-reading claim form is the *decided design* (Bug 40, capability 16), not the built feature. Also `logMyActivity` still scores with the old table (Bug 42). A member's own Muse can help via a daily check-in routine (ask what they posted, help capture screenshots, nudge in the evening) — designed, not built as software.

### F11 — Resources / file library / e-books
- **Description:** the guides library in the hub: the flagship HONEST Sales and Marketing guide (outline only), 22 Traits (not publish-ready), Reasons We Market (filled), the sales process (greeting + fact-finding dictated), sample engagement templates, and per-group welcome guides.
- **User stories:** as a member, I read the guides and take them into Muse to adapt them to my business.
- **Acceptance criteria:** library lists every resource with what it is and where it lives; e-books downloadable as PDF (hub has `exportLibraryGuidePdf`, `exportGroupPdf`, `exportSamplePostsPdf`).
- **Roles:** all (read); super admin (authors via dictation).
- **Priority:** MVP. **State:** built (library shell + outline); content mostly unwritten. Full content status in `11_RESOURCES_AND_EBOOKS.md`.

### F12 — Tags / categories / search / directory / matchmaking
- **Description:** directory = Members tab + Mod catalog (built, searchable by name/trade/place). Categories = trade badges + expert badges + markets (built as data). Search = hub Members search (built).
- **User stories:** as a customer, I search "insurance" or "Texas" and find the right person.
- **Acceptance criteria:** search matches name, trade, or place; empty state tells the member what to try.
- **Roles:** all.
- **Priority:** MVP for directory + search. **Tags and matchmaking are `[NOT DISCUSSED]`** — Dylan mentioned "tags" once in the export request (super admin features: announcements, events and conferences, tags) with no definition. No tag taxonomy, no matchmaking rule, no "suggested member" feature was ever designed.
- **State:** directory + search built; tags/matchmaking not designed.

### F13 — Announcements
- **Description:** super-admin announcements to a league: the weekly recap post, the weekly winner/top-five post, and the regular welcome post tagging new members. Dylan engages with the welcome post too.
- **User stories:** as an admin, I post the weekly recap and name the top winner and top five.
- **Acceptance criteria:** recap covers new members, statistics, most-followed post, leaderboard top, that week's challenges; posted weekly.
- **Roles:** admin/moderator (posts); member (reads).
- **Priority:** MVP. **State:** built in hub (`generateWeeklyRecap`, 4 placeholder drafts for week of Nov 30, 2026 — not posted to Facebook). `[NOT DISCUSSED]`: a general announcement/broadcast feature beyond recaps and winner posts.

### F14 — Events and conferences
- **Description:** Dylan named "events and conferences" as a super-admin feature in the export request.
- **User stories:** `[NOT DISCUSSED]`.
- **Acceptance criteria:** `[NOT DISCUSSED]`.
- **Roles:** `[NOT DISCUSSED]`.
- **Priority:** Later. **State:** not designed. The weekly recap *event* was mentioned once in the recap design ("a weekly recap event covering new members, statistics...") but no event feature was built or specified. See `14_OPEN_QUESTIONS.md` Q19.

### F15 — Notifications
- **Description:** members are notified via the forum app (group activity) and Messenger (onboarding). The welcome post tags new members by name — notifications must be on or they never see the tag.
- **User stories:** as a member, I get notified when I'm tagged in the welcome post and when the weekly winner post lands.
- **Acceptance criteria:** `[NOT DISCUSSED]` as an app feature — no in-app notification system, preferences, or digest was ever designed.
- **Roles:** all.
- **Priority:** MVP (partial). **State:** relies on Facebook/forum-app notifications + Messenger. A member's Muse evening nudge ("you have no log entries yet today") was designed as a check-in, not built.

### F16 — Messaging (member-to-member)
- **Description:** `[NOT DISCUSSED]` as a PowerBase feature. Messenger is used for onboarding (admin → new member) only. No member-to-member messaging, no DMs, no group chat was ever designed or discussed.
- **Priority:** `[NOT DISCUSSED]`. **State:** not designed.

### F17 — Moderation tools / super-admin panel
- **Description:** the hub itself is the admin panel: full CRUD on groups, rules, guide steps, mod slots, sample posts, library guides, guide sections, mod applications, leaderboard entries, member profiles, weekly recaps; approve/decline moderator applications; flag lists for week-one checks (0 points, 10–25 warning band, target); spot-check support.
- **User stories:** as an admin, I edit any rule or guide page, approve a moderator, and pull the list of members at 0 points.
- **Acceptance criteria:** every content table editable; application approve creates the banner automatically; leaderboard editable.
- **Roles:** super admin, admin.
- **Priority:** MVP. **State:** built (57 server actions). **Gap:** no role enforcement (see §3.3 note); no removal/warning action inside the hub (removal happens in Facebook); no audit log of warnings/removals (Bug: "warnings and removals are not tracked" — open).

### F18 — Weekly recap (auto-generated)
- **Description:** per-group recap, auto-generated Sunday evening (plus a generate-now button): new members, statistics, most-followed post, leaderboard top, that week's challenges. Plus a weekly post naming the top winner and top five.
- **User stories:** as a moderator, I generate the recap from logged data, read it, and post it.
- **Acceptance criteria:** fixed weekly cut-off after which points count to next week; recap names its period and cut-off; human read-through before posting.
- **Roles:** admin/moderator (generates, posts).
- **Priority:** MVP. **State:** built (`generateWeeklyRecap`); 4 drafts exist for week of Nov 30, 2026 — placeholder drafts with blank member counts and no top post, not posted to Facebook. Dylan still needs to review/fill the top-post slot and decide whether to post them.

### F19 — Moderator application + approval + banner ads
- **Description:** "Apply to moderate" tab; application form; admin approval; banner ad auto-created in the Mod catalog from the form fields; suggested-follow list linking all moderators' social media.
- **User stories:** as a member, I apply for a badge; as an admin, I approve and the banner appears.
- **Acceptance criteria:** approval creates the banner automatically from form fields (name, business, badge, bio, website, social tags); no manual copy step.
- **Roles:** member (applies), admin (approves).
- **Priority:** MVP. **State:** built (`addModApplication`, `updateModApplication`, `listModCatalog`).

### F20 — Verification badge (photo validation)
- **Description:** see `03_ROLES_AND_PERMISSIONS.md` §3.5. Live photo taken at submission, validated, badge on profile.
- **User stories:** as a member, I submit a live photo and earn the verification badge.
- **Acceptance criteria:** gate (1 week + 75 pts) first; live photo only; badge visible to every member.
- **Roles:** member (submits), admin/moderator (validates).
- **Priority:** MVP. **State:** designed; **not built as a workflow** — the hub has a `verified` flag but no photo submission or validation action. **Worse (found 2026-12-12):** the Members-tab profile form has a free "Verification badge" checkbox that sets `verified` directly, bypassing validation entirely. See `12_TECHNICAL_BUILD_STATE.md` §12.5 gap 9.

### F21 — Storefront pages (regional)
- **Description:** each regional guide gets a dedicated storefront page with templates for members to bring their store, products, and services directly into the group, plus a beginner appendix teaching the tools from scratch (migrating a CSV, creating a shop front, getting reviews).
- **User stories:** as a member, I bring my store into the group.
- **Acceptance criteria:** `[NOT DISCUSSED]` beyond the sentence above.
- **Roles:** member.
- **Priority:** Later. **State:** not built.

### F22 — Member-owned CRM branch (optional)
- **Description:** separate, optional branch for members who want a personal CRM: they set it up themselves, log their own interactions from their Activity Log/notifications/screenshots, and their own Muse files and maintains it (who they interact with most, who comments back, what to follow up). Scoring stays house/admin; CRM data is never sent to admins for scoring.
- **User stories:** as a member who wants a CRM, I keep my own relationship log with my own Muse.
- **Acceptance criteria:** member-owned; no house token cost; no admin time; never used for scoring.
- **Roles:** member (+ their own Muse).
- **Priority:** Later. **State:** designed (Bug 41, capability 15); not built as software. Distinct from Dylan's own follower CRM dashboard (see `13_BUSINESS_MODEL_AND_ROADMAP.md` §13.8).

### F23 — Prestige ranking
- **Description:** a future prestige layer above Gold for members who reach thousands of points. Dylan said it is "not really important right now".
- **User stories:** `[NOT DISCUSSED]`.
- **Acceptance criteria:** `[NOT DISCUSSED]` — no tiers or thresholds were set.
- **Roles:** member.
- **Priority:** Later (future-only). **State:** not built. The hub reserves the space: "Room is being left above Gold for a prestige layer — ranks for members who invite and engage at a whole other level and accumulate thousands of points. It's planned, not built: no prestige tiers or thresholds have been set, and Gold / Silver / Bronze stay as they are until they are."

### F24 — Per-member e-book read tracking
- **Description:** track who opens/reads an e-book hub page (who, when, how far, time spent, finished) — only possible if identity is known through member login or unique per-member link. A plain bio link gives counts only, not names.
- **User stories:** as Dylan, I see who read 22 Traits and how far they got.
- **Acceptance criteria:** `[UNDECIDED]` — Muse offered to add per-member read tracking, progress bar, and finished mark to the 22 Traits page; no explicit approval recorded.
- **Roles:** super admin.
- **Priority:** `[UNDECIDED]`. **State:** not built.

### F25 — Auto-scoring from Facebook / live monitoring — CUT
- **Description:** automatically scoring likes/comments as they happen, live-monitoring the group, auto-removal at 0 points.
- **Status:** **Cut — hard limit, not a backlog item.** Facebook provides no live activity-log feed to an outside system. Decided (Dylan, 2026-12-02): only mod-verifiable activity counts; members claim by 11:30pm; midnight tally. See capabilities 1–4, 6.

### F26 — Grok / computer-use automation — CUT
- **Description:** a computer-use agent (Grok) driving a browser logged in as Dylan to scroll groups and score activity.
- **Status:** **Cut — closed decision (Dylan, 2026-12-02).** "No Grok computer-use scraping, no bot acting as Dylan, even with harmless intent. It is automated access under Facebook's terms, Facebook detects and blocks bots, and the account that would pay for it is the one being worked back to Good status." Do not re-open. See capability 14, Bug 35 (mitigated).

### F27 — Email marketing onboarding — CUT
- **Description:** onboarding via email marketing (sign-up forms, funnels).
- **Status:** **Cut — decided.** Onboarding runs through Messenger instead: a Messenger response collects the email for the newsletter and a free trade secret. No forms, no landing pages, no funnel.

## 5.3 Features that exist only as a sentence

For the avoidance of doubt, these were mentioned once and never designed — Nafew must not build them from this export without Dylan's decisions (see `14_OPEN_QUESTIONS.md`):

- Tags (super-admin feature, export request).
- Events and conferences (super-admin feature, export request).
- QR code / t-shirt sign-up (export request).
- Storefront pages (one sentence, 2026-12-02).
- Beginner appendix: migrating a CSV, creating a shop front, getting reviews (one sentence).
- "Each admin will also have their own guide in the group" (one sentence).
- Newsletter (email collected via Messenger; no content, cadence, or sender decided).
- Suggested-follow list linking all moderators' social media + banner ads for moderators (described; the Mod catalog implements the banners; the suggested-follow list as a member-facing list is `[NOT DISCUSSED]` as a screen).

---
Source: Facebook Groups hub / `server/src/actions.ts` (57 actions) / `client/src/App.tsx` (tabs, constants) / guide steps / rules / Group Bugs register / "What Muse Can Do in Facebook Groups" space (capabilities 1–16) / `~/MEMORY.md` / PowerBase export request (Dylan, 2026-12-12)
