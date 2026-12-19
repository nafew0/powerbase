# 09 — Screens and Navigation: PowerBase

> **What this file is:** every screen/page in the system as built, with purpose, components, actions, data, and roles — plus web vs mobile. **Plain statement up front: the hub is a web space. No mobile app was built.** The "mobile" column below describes the mobile *web* experience of the hub and the Facebook/forum apps members actually use — not a native app. A native iOS/Android app is Nafew's build, from this export.

## 9.1 Where screens live

| Surface | What it is | Who uses it |
|---|---|---|
| Facebook group (Facebook app / forum app) | The feed, pinned intro post, welcome post, comments, reactions — where members actually meet | All members |
| Hub website (Muse fullstack space, slug `facebook-groups`) | Rules, guides, checklists, leaderboard, dashboards, catalogs, recaps, admin CRUD — everything that cannot live in Facebook | Dylan/Lexi (admin); members via shared links (read-only in practice) |
| Messenger | Onboarding messages (admin → new member) | Admins + new members |
| Member's own Muse | Guide adaptation, daily check-in, optional personal CRM | Members who set it up |

## 9.2 Hub screens (as built)

The hub has a group list (all four leagues) and, per group, 13 detail tabs. Tab labels are verbatim from `client/src/App.tsx`.

### Group list / Overview
- **Purpose:** the four leagues at a glance: name, kind, region, vision, target members/mods, cover status, member count.
- **Components:** header "The network · Admins: Dylan & Lexi Mead"; H1 "Four groups. One trustworthy network."; intro paragraph (ESMG value/community only; regional leagues both tracks); stats row (N groups, N live, N of N moderator badges confirmed); ESMG vision card ("Target: 15–25 well-connected moderators · 25,000 members · global and open." + "Open ESMG" button); "Flagship guides" list (network-wide guides, tap to open the full guide reader); group cards (name, scope note, status, cover status, counts: rules · guide steps, engagement templates · admin guides, member bios, pending applications, target members, moderators confirmed/named/badges); "+ Add another group" form.
- **Actions:** add/update/delete group (admin).
- **Data:** `groups` table. All four rows have `status = 'not_started'`, `cover_status = 'not_started'`, `member_count = NULL`, `facebook_url = ''`.
- **Roles:** admin (edit); everyone (view).

### Tab 0 — Overview (per-group)
- **Purpose:** the group's setup, vision, and launch readiness.
- **Components:** My Dashboard summary card ("Your personal CRM in {group}"); "Vision & targets" editor (vision textarea, target members, target mods min/max, "Save vision"); "Launch checklist" (11–12 items: Group created on Facebook, Cover photo finished, Group rules written, Member guide started, Engagement templates outlined, First member bio created, First weekly recap generated, Admin guide started, Vision & targets set [global] / First moderator confirmed [regional] or First expert badge filled [global], Group is live); "Group setup" (name, scope note, launch status, cover photo, Facebook group URL, member count, "Save setup", "Delete group"); "Admins" explainer (admins handpicked by Dylan; ESMG: minimum-activity box, anti-bot placeholder box, membership-question box; regional: trade-badge explainer). Top buttons: "Download PDF — rules & guide", "Creative PDF — sample engagement".
- **Actions:** save vision, save setup, delete group (admin).
- **Data:** `groups` table.
- **Roles:** admin (edit); everyone (view).

### Tab 1 — Welcome checklist
- **Purpose:** the member's first-week checklist — the welcome guide pages in order, each checkable.
- **Components:** 20 steps (ESMG) or 23 steps (regional), in order; each step shows title + full body; checkmarks; Level 2 locked state.
- **Actions:** toggle checklist item (`toggleMyChecklistItem`); read steps in order.
- **Data:** `guide_steps` (89 rows); `my_checklist` (1 row: ESMG step 17, not done).
- **Roles:** member (works it); admin (edits steps).
- **Copy:** full verbatim text in `06_GAMIFICATION_RULES.md` §6.6.

### Tab 2 — My Dashboard
- **Purpose:** the member's personal CRM: points, streak, week-one status, badges, leaderboard position and weekly top five, "what to do next", activity logger, connections.
- **Components:** totals tiles (points, streak, rank); "Log my activity" form (kind, quantity, note, person name); activity list; secondary checklist (6 items, with count "N of 6 done"); connections list (who they commented on / who commented back); "what to do next" list driven by status.
- **Actions:** `getMyDashboard`, `logMyActivity`, `deleteMyActivity`, `logMyInteraction`, `deleteMyInteraction`, `toggleMyChecklistItem`, `saveMyProfile`.
- **Data:** `my_activity`, `my_checklist`, `my_profiles`, `my_interactions`, `leaderboard_entries`.
- **Roles:** the owner (single-user in the hub — see §9.5). In the app: each member, private to them.
- **Known gaps:** the dashboard displays the logging gap as the member's failure (a wrong low score reads as "you didn't show up"); there is no "report a missing activity" route and no visible "last updated" time in the built UI; connection tracking is a member-kept log, not automatic.

### Tab 3 — Rules
- **Purpose:** the league's rules.
- **Components:** shared rules (6) + group-only rules (ESMG: 2).
- **Actions:** add/update/delete rule (admin).
- **Data:** `rules` (8 rows). Full verbatim text in `10_UI_COPY_AND_CONTENT.md` §10.2.
- **Roles:** all (read); admin (edit).

### Tab 4 — Guide
- **Purpose:** the welcome guide as readable pages (same content as the Welcome checklist tab, presented as a guide).
- **Components:** guide steps in order with full bodies.
- **Actions:** add/update/delete guide step (admin).
- **Data:** `guide_steps`.
- **Roles:** all (read); admin (edit).

### Tab 5 — Sample engagement
- **Purpose:** the 13 sample engagement templates per group (education, lifestyle, brand story, life story, education carousel, reel, promo, meme, greeting, sample comment, sample promo, cold email, sales script).
- **Components:** template list with title + purpose + body; PDF export.
- **Actions:** add/update/delete sample post (admin); `exportSamplePostsPdf`.
- **Data:** `sample_posts` (52 rows). **Note:** template *bodies* are placeholders — Dylan writes the copy himself; Muse's role is structure only. Do not present the hub's template bodies as finished copy.
- **Roles:** member (uses as models); admin (edits).

### Tab 6 — Leaderboard
- **Purpose:** running tally of points and streaks; weekly top five; badge levels.
- **Components:** ranked table (name, points, streak days, week label); badge explainer (Gold/Silver/Bronze); empty state: "Leaderboard: no tallies yet — the running tally lives in the Leaderboard tab, and the first week's top five will be named in the weekly post."
- **Actions:** add/update/delete leaderboard entry (admin).
- **Data:** `leaderboard_entries` (0 rows).
- **Roles:** all (view); admin (edit).

### Tab 7 — Members
- **Purpose:** the member directory — mini-profiles.
- **Components:** searchable list (name / trade / place); profile cards; empty state: "No bios match that search — try a name, a trade like "insurance", or a place like "Texas"."
- **Actions:** add/update/delete member profile (admin); `uploadProfileImage`.
- **Data:** `member_profiles` (0 rows).
- **Roles:** all (view/search); member (owns profile after unlock); admin (edits).
- **⚠️ Gap (found 2026-12-12):** the Members-tab profile form has a free "Verification badge — live photo sent in and validated" checkbox that sets `verified` directly, and `addMemberProfile` / `updateMemberProfile` enforce no 1-week + 75-point lock — unlike the dashboard's `saveMyProfile`. See `12_TECHNICAL_BUILD_STATE.md` §12.5 gap 9.

### Tab 8 — Guides library
- **Purpose:** the deep learning library — the flagship combined guide and any group guides.
- **Components:** guide list; sections; PDF export.
- **Actions:** add/update/delete library guide and sections (admin); `exportLibraryGuidePdf`, `exportGroupPdf`.
- **Data:** `library_guides` (1 row — combined guide, outline only), `guide_sections` (15 rows).
- **Roles:** all (read); admin (edits).

### Tab 9 — Weekly recap
- **Purpose:** the weekly recap post/event content per group.
- **Components:** recap body, challenges list, top-person slot, top-post slot; generate-now button (Sunday-evening auto-generation is the design; the button is the built trigger).
- **Actions:** `generateWeeklyRecap`, `updateWeeklyRecap`, `deleteWeeklyRecap`.
- **Data:** `weekly_recaps` (4 rows — week of Nov 30, 2026, placeholder drafts; blank member counts, no top post, not posted to Facebook).
- **Roles:** admin/moderator (generates, posts).

### Tab 10 — Expert badges (ESMG) / Moderators (regional)
- **Purpose:** who holds each badge, their business, and how to follow them.
- **Components:** slot list (category, person, business, bio, website, social tags, banner headline); status (all `open`).
- **Actions:** add/update/delete mod slot (admin).
- **Data:** `mod_slots` (29 rows, all open).
- **Roles:** all (view); admin (edits).

### Tab 11 — Mod catalog
- **Purpose:** one banner ad per moderator (name, business, badge, bio, website, social tags), auto-created on application approval.
- **Components:** banner cards.
- **Actions:** `listModCatalog` (read).
- **Data:** `mod_slots` (joined to applications).
- **Roles:** all (view).

### Tab 12 — Apply to moderate
- **Purpose:** the moderator application form.
- **Components:** form (name, business, primary market, bio, website, social tags, category, why); pending count badge ("Apply (N pending)" when applications are pending).
- **Actions:** `addModApplication`, `updateModApplication`, `deleteModApplication`.
- **Data:** `mod_applications` (0 rows).
- **Roles:** member (applies); admin (reviews).

## 9.3 Facebook-side screens (not built by Muse — Facebook's own)

| Screen | Purpose | Notes |
|---|---|---|
| Group feed | Posts, comments, reactions | Where points are earned; where the welcome post tags new members |
| Pinned intro post (Featured area) | Step 1 for every new member | Every new batch engages here |
| Welcome post | Regular post tagging all new members | Daily / every other day / weekly depending on pacing |
| Membership questions | ESMG join screen | Facebook-native; Muse cannot set the question text via its connection |
| Activity Log (member's own) | Proof source for claims | Profile > three dots > Activity Log > Interactions; filter Likes/reactions, Comments, Posts for today |
| Messenger | Onboarding conversation | Admin → new member; email collected here |

## 9.4 Sitemap — web (hub, as built)

```mermaid
flowchart TD
    HOME["Hub home\nGroup list (4 leagues)"] --> G["Group detail"]
    G --> OV["Overview"]
    G --> WC["Welcome checklist\n(20 / 23 steps)"]
    G --> DB["My Dashboard\n(points, streak, next steps,\nactivity log, connections)"]
    G --> RU["Rules"]
    G --> GU["Guide"]
    G --> SE["Sample engagement\n(13 templates)"]
    G --> LB["Leaderboard"]
    G --> ME["Members\n(mini-profile directory)"]
    G --> GL["Guides library\n(combined guide)"]
    G --> WR["Weekly recap"]
    G --> MO["Expert badges / Moderators"]
    G --> MC["Mod catalog\n(banner ads)"]
    G --> AP["Apply to moderate"]
```

## 9.5 Sitemap — mobile

```mermaid
flowchart TD
    A["PowerBase mobile app\n[NOT BUILT — Nafew's build]\nTarget: iOS + Android"] --> B["Sign-up / join\n(QR code → sign-up)\n[NOT DISCUSSED: flow]"]
    A --> C["Community home\n(one community, four leagues)"]
    C --> D["Feed (posts, comments, likes)\n[NOT BUILT — Facebook-native today]"]
    C --> E["My Dashboard\n(points, streak, checklist,\nactivity log, connections)"]
    C --> F["Directory / catalog\n(mini-profiles, mod banners)"]
    C --> G["Guides + e-books library"]
    C --> H["Leaderboard + weekly recap"]
    A --> I["Forum app (Facebook)\n— interim mobile surface\nmembers use today"]
    A --> J["Muse app\n— guide adaptation +\n daily check-in"]
```

**Mobile reality today:** members use the Facebook app (called "the forum app" in the guides) plus the Muse app. The hub is a web space that renders on mobile browsers (Tailwind with safe-area support), but it is not a native app, has no app-shell navigation, no push notifications, and no offline use. The guides tell members to install two apps (forum app + Muse) — PowerBase as a native app would replace that two-app setup with one. `[NOT DISCUSSED]`: whether the native app replaces the Facebook groups entirely or sits alongside them; whether the feed moves into the app or stays in Facebook. See `14_OPEN_QUESTIONS.md` Q4–Q6.

## 9.6 Navigation rules (decided)

- **One first step, stated identically everywhere:** "respond to the pinned intro post. Everything else is step two and later, in a fixed order." (Messenger, pinned post, and guide all say the same thing.)
- **Two anchors:** "the top of the group (the pinned posts) and the Welcome checklist here in the hub. Everything else hangs off those two."
- **Dashboard link placement:** the same dashboard link, in the same words, in the pinned post, the welcome guide, the Messenger onboarding, and the weekly recap — because the dashboard lives outside Facebook and members will not go there otherwise.
- **Checklist order is fixed:** basics → first moves (pinned intro, own intro) → system pages (points, streak, badges, incentives, dominate). No skipping ahead; Level 2 stays locked until checklist one is done.

---
Source: Facebook Groups hub / `client/src/App.tsx` (tabs, empty states, dashboard components) / `server/src/actions.ts` (57 actions) / guide steps / `~/MEMORY.md`
