# 12 — Technical Build State: PowerBase

> **What this file is:** what Muse actually built, what works, what is broken, and where the code lives — so Nafew can pick it up, export it, and rebuild it as the PowerBase app. All paths are as they exist in the Muse workspace on 2026-12-12.

## 12.1 What was built (inventory)

| Piece | Slug / path | Type | State |
|---|---|---|---|
| Facebook Groups hub | `facebook-groups` (`~/workspace/ts-spaces/facebook-groups/`) | Muse fullstack web space | Built, seeded, debugging stage |
| CRM dashboard (Dylan's followers) | `crm-dashboard` (`~/workspace/ts-spaces/crm-dashboard/`) | Muse fullstack web space | Built, daily refresh cron running |
| eBook Creation workspace | `ebook-creation` (`~/workspace/ts-spaces/ebook-creation/`) | Muse fullstack web space | Built, project tracker |
| Group Bugs register | `group-bugs` (`~/workspace/ts-spaces/group-bugs/`) | Muse fullstack web space | Built, 42 bugs |
| What Muse Can Do in Facebook Groups | `what-muse-can-do-in-facebook-groups` (`~/workspace/ts-spaces/what-muse-can-do-in-facebook-groups/`) | Muse fullstack web space | Built, 16 capability rows |
| Michigan P&C Insurance | `michigan-p-c-insurance` (`~/workspace/ts-spaces/michigan-p-c-insurance/`) | Muse static space (index.html) | Built, research dossier |
| 22 Traits e-book + cover | `~/workspace/your_files/grok-returns/22-traits/` | PDF + HTML sources + PNG cover | Built by Scout (Grok), not publish-ready |
| Group cover photos | `~/workspace/your_files/esmg-covers/` | Images + mockups | 3 locked, 1 pending lock-in |
| Scout charter + handoff | `~/workspace/your_files/grok-handoff/` | Docs + zip | Delivered |
| Bug 42 Scout handoff (packaged, unsent) | `~/workspace/goals/facebook-groups-creation/files/scout-handoff-bug42.zip` | Zip (brief + code) | Ready, awaiting Dylan's go-ahead |

**No mobile app was built.** No native iOS/Android code exists anywhere in the workspaces.

## 12.2 Tech stack (hub — the reference implementation)

From `~/workspace/ts-spaces/facebook-groups/package.json` (verbatim):

- **Runtime:** Bun 1.3.10 (`bun@1.3.10`), `"type": "module"`, private package `hatch-ts-space-facebook-groups`
- **Frontend:** React 19.2.5 + React DOM 19.2.5, `@tanstack/react-query` 5.100.10, Recharts 2.15.3, Tailwind CSS 4.1.13 + `tailwindcss-safe-area` 1.3.0
- **Backend:** server actions via `@hatch/space-sdk` (file dependency), Drizzle ORM 0.45.2, Zod 4.4.3, `pdf-lib` 1.17.1
- **Database:** SQLite (`app.db` + WAL), Drizzle migrations
- **Language:** TypeScript 5.6.3 (client + server tsconfigs, `typecheck` script)
- **Build:** `bun run build` → `build:server` (bun build `server/src/actions.ts` → `dist/actions.js`) + `build:client` (`bun ./client/build.mjs`)
- **Layout:** `server/src/actions.ts` (4,445 lines — all 57 actions + all seed content constants), `client/src/App.tsx` (4,737 lines — whole UI, single file), `server/src/schema.ts` (348 lines — Drizzle schema), `drizzle/` (migrations `0001_initial.sql` … `0009_add_combined_sales_marketing_guide_kind.sql` + `drizzle/meta/`), `app.db`, `space.json`, `AGENTS.md`, `DATA-PLAN.md` ("No external data sources: the artifact is populated by user input and its own actions."), `audits/` (14 audit dirs, all 2026-12-02), `blobs/` (blob store), `client/dist/` + `server/dist/` (built bundles)
- **`space.json`:** `"runtime": "typescript"`, `"platformVersion": 31`, slug `facebook-groups`, name "Facebook Groups", entry `client/dist/index.html`, with **4 managed cron jobs** that only generate weekly recaps: `fb-groups-recap-global`, `fb-groups-recap-south-florida`, `fb-groups-recap-dfw`, `fb-groups-recap-michigan`. There is no cron or job for a midnight points tally.

**Version history:** `~/workspace/space-versions/facebook-groups/` holds versions **v4–v13 only (no v1–v3)** plus an empty `live/` dir and `digests.json`. All `version.json` are `origin: "build"`, `operation: "edit"`, `runtime: "typescript"`, `has_server_actions: true`. Timestamps all 2026-12-02. Notable: v4 (quality-growth point, global expert vs regional trade badges); v5 (how-to guide, saves the exact v1 scoring incl. 1-like / 10-per-100-invites); v6 (all four welcome guides); v7 (fast-track); v8 (mini-profiles); v9 (unlock 1 week + 75 pts, moderator-only link out, verification badge); v10 is a duplicate build of v9 (same build_id); v11 (My Dashboard tables; admins are "Dylan and Lexi Mead"); v12 (acronym-only rule, combined guide outline-only, sample posts → sample engagement templates, adds "sell more than you're not selling" rule); v13 near-duplicate of v12. Nafew should treat `live` as current and diff against v13 if the history matters.

## 12.3 Server actions (57, hub)

`seedStarterContent, listGroups, addGroup, updateGroup, deleteGroup, listRules, addRule, updateRule, deleteRule, listGuideSteps, addGuideStep, updateGuideStep, deleteGuideStep, listModSlots, addModSlot, updateModSlot, deleteModSlot, listSamplePosts, addSamplePost, updateSamplePost, deleteSamplePost, listLibraryGuides, addLibraryGuide, updateLibraryGuide, deleteLibraryGuide, listGuideSections, addGuideSection, updateGuideSection, deleteGuideSection, listModApplications, addModApplication, updateModApplication, deleteModApplication, listLeaderboard, addLeaderboardEntry, updateLeaderboardEntry, deleteLeaderboardEntry, listMemberProfiles, uploadProfileImage, addMemberProfile, updateMemberProfile, deleteMemberProfile, getMyDashboard, logMyActivity, deleteMyActivity, logMyInteraction, deleteMyInteraction, toggleMyChecklistItem, saveMyProfile, listWeeklyRecaps, generateWeeklyRecap, updateWeeklyRecap, deleteWeeklyRecap, listModCatalog, exportSamplePostsPdf, exportLibraryGuidePdf, exportGroupPdf`

Seed constants in `server/src/actions.ts` include: `GLOBAL_VISION`, `GLOBAL_SCOPE_NOTE`, `GLOBAL_EXPERT_BADGES`, `SHARED_RULES_SEED`, `ENGAGEMENT_SCORE_RULE`, `POINTS_SYSTEM_STEP`, `GAME_STEP`, `BADGE_TIERS_STEP`, `OPPORTUNITIES_STEP`, `WHY_STRICT_STEP`, `INCENTIVES_STEP`, `DOMINATE_STEP`, `SECONDARY_CHECKLIST_STEP`, `QUALITY_GROWTH_STEP`, `GLOBAL_WELCOME_OPENING_STEP`, `FB101_OVERVIEW_STEP`, `FB101_APP_STEP`, `FB101_PIN_STEP`, `FB101_CHECKLIST_STEP`, `FB101_RESOURCES_STEP`, `regionalLeagueStep()`, `PINNED_STEP`, `INTRO_STEP`, `FAST_TRACK_STEP`, `MINI_PROFILE_STEP`, `LINK_OUT_STEP`, `VERIFICATION_BADGE_STEP`, `MESSENGER_STEP`, `MEMBERSHIP_QUESTION_RULE`, `ANTI_BOT_RULE`, `COMBINED_GUIDE`, `COMBINED_GUIDE_OUTLINE`, `ENGAGEMENT_TEMPLATES`.

## 12.4 What works

- **Seeded content:** 4 groups, 8 rules, 89 guide steps, 29 mod slots, 52 sample templates, 1 library guide with 15 sections, 4 recap drafts — all live in the hub and readable.
- **Full CRUD** on every content table through the 57 actions.
- **Moderator application flow:** apply → review → approve → banner auto-created in the Mod catalog.
- **Leaderboard + weekly recap generation** (from whatever data is in the hub).
- **PDF export:** sample posts, library guide, and group PDFs (`pdf-lib`).
- **My Dashboard:** points/streak/leaderboard/checklist/connections views and the typed activity log.
- **CRM dashboard (separate):** daily refresh cron `crm-dashboard-daily-refresh` ~08:05 EST, confirmed running through run 10 on 2026-12-02.

## 12.5 What does NOT work / hard limits (decided, not bugs)

From the "What Muse Can Do in Facebook Groups" space (16 capability rows; headline: "Muse is not watching your group live."):

| # | Capability | Verdict |
|---|---|---|
| 1 | Live-monitor a Facebook group | **Cannot** — no live feed from a Facebook group into Muse |
| 2 | Watch the Facebook activity log in real time | **Cannot** — the log is not streamed |
| 3 | Auto-score likes and comments as they happen | **Cannot** — decided: only mod-verifiable activity counts; likes/invites dropped |
| 4 | Auto-remove members | **Cannot** — hub flags, a human removes inside Facebook |
| 5 | Auto-approve / auto-judge membership answers | **Cannot** — a human reads every answer |
| 6 | A member's own Muse live-monitoring the group | **Cannot** — applies to every Muse, not just Dylan's |
| 7 | Automate badges and scoring inside the hub — once activity is verified | **Can** — automatic after verified logging; bare claims score nothing |
| 8 | Track points, streaks, leaderboards in the Space | **Can** — midnight tally from verified activity logged before midnight |
| 9 | Generate the weekly recap from logged data | **Can** — plus a human read-through before posting |
| 10 | Adapt the guides and sales process to a member's own company | **Can** — member's own Muse, from guide content + what the member tells it |
| 11 | Run a daily check-in routine with a member | **Can** — evening nudge + claim help before 11:30pm; needs the member to answer |
| 12 | Draft posts and comments | **Can** — drafting only; a human reads, edits, and posts |
| 13 | Help moderators with review checklists and spot-checks | **Can** — Muse supplies the list and routine, not the eyes |
| 14 | Grok / computer-use automation | **Risky — ruled out by Dylan (closed decision)** — account risk |
| 15 | Optional member-owned CRM | **Can** — member's own Muse maintains it; house does not |
| 16 | End-of-day points claim (11:30pm screenshots) | **Can** — the decided route; proof, not a bare claim |

**Platform truth (from `facebook-groups-anticipated-bugs.md`):** Facebook Groups does not provide a live activity-log feed that an outside system can read to auto-score members. No native auto-scoring, auto-removal, auto-warning, auto-approval/rejection, native points, streaks, leaderboard, or personal dashboard. Every one of those has to be built outside Facebook, fed by hand, and enforced by hand — or it does not happen.

**Structural gaps in the hub as built (for Nafew — these are the important ones):**

1. **No auth, no roles, no multi-user accounts.** The hub is a single-workspace tool. `my_*` tables are single-user (owner) tables. Per-member private dashboards do not exist as accounts.
2. **No cross-group member identity.** No key links the same person across leagues.
3. **Claim form is typed input, not screenshot proof.** `logMyActivity` takes kind/quantity/note/personName. No screenshot upload, no proof field, no claim status. The screenshot-reading claim flow (Bug 40, capability 16) is designed, not built. Stronger: a grep for "11:30", "midnight", "Activity Log", and "claim" across `server/src` and `client/src` returns **nothing** except the words "How to claim it" inside a Promo post template (`actions.ts` line 264). No claim form, no screenshot submission, and no midnight-tally job exist in code; the 4 cron jobs only generate weekly recaps.
4. **Leaderboard is admin-entered, not computed.** `leaderboard_entries` are manual rows; no midnight-tally job exists in the hub. The tally is a described behaviour.
5. **Onboarding-kit unlock-by-submit (Bugs 38–39) is designed, not verified as built.** Per-page unlock gating was not confirmed in the code read for this export — mark as `[NOT VERIFIED]`.
6. **Photo validation has no workflow.** `verified` is a flag; no submission or validation action exists.
7. **No leads, messages, events, tags, QR, notifications, payments, or e-book tracking tables** (see `08_DATA_MODEL.md` §8.4).
8. **Guide wording vs code drift:** the seed constants in `server/src/actions.ts` still carry v1 scoring. **Correction (late verification, 2026-12-12):** a re-seed does **not** blindly restore v1 over fixed DB rows — `seedStarterContent` only upgrades the engagement-score rule if it looks like a placeholder, and the fixed rule body is treated as a deliberate edit and left alone; guide-step refresh uses old-marker matching with the same protective effect. The remaining live risk is rows that still match old markers/placeholder text (e.g. the "dominate" step) plus the code constants themselves, which are v1 regardless of the DB.
9. **Unlock bypass + two parallel profile systems (found 2026-12-12, not in the Bug register).** `saveMyProfile` (dashboard path) enforces the 1-week + 75-point lock, but `addMemberProfile` / `updateMemberProfile` (Members tab) have **no unlock check at all** — anyone can create a mini-profile in a regional league immediately. The Members-tab form also has a free "Verification badge — live photo sent in and validated" checkbox that sets `verified` directly, while `saveMyProfile`'s description says "The verification badge is set by validation, not by this action." And the two profile stores — public `member_profiles` (Members tab, unlocked) vs personal `my_profiles` (dashboard, locked) — hold the same fields in different tables with no sync between them. Nafew: enforce the lock in one place, on the server, for every profile write; verification must be set only by the validation workflow.
10. **The string "Bug 42" appears nowhere in `server/src` or `client/src`.** The bug number lives only in the Group Bugs register — the code carries no marker that it is known-bad.

## 12.6 Bugs — Group Bugs register (42 bugs, read 2026-12-12)

**Counts:** 42 total. **Open: 34. Mitigated: 2 (Bugs 9, 35). Watching: 6 (Bugs 36, 38, 39, 40, 41, 42).** Severities: 10 blockers (Bugs 1, 5, 8, 12, 17, 27, 28, 35, 36, 38), the rest major/minor.

| # | Title | Severity | Status |
|---|---|---|---|
| 1 | Facebook cannot judge an answer — every membership request needs a human read | blocker | open |
| 2 | Multiple-choice single-answer filter can be gamed and flattens real intent | major | open |
| 3 | The 7-day engage-or-remove promise has no enforcement mechanism behind it | major | open |
| 4 | Bot and spam accounts will learn the filter faster than it changes | major | open |
| 5 | There is no native automated welcome message — the first Messenger touch is manual | blocker | open |
| 6 | Messenger will throttle or flag high-volume outreach from a personal profile | major | open |
| 7 | Onboarding conversations scatter — no single record of who was welcomed, who replied, who gave an email | major | open |
| 8 | Facebook has no points system — every score in the hub is only as real as the logging behind it | blocker | open |
| 9 | Invite points (10 per 100 invited) can't be verified — Facebook doesn't say who invited whom at scale | major | **mitigated** |
| 10 | Streaks break on timezone, travel, and Facebook's own outages — and members will dispute them | minor | open |
| 11 | Leaderboard and badge posts depend on someone remembering to publish them | major | open |
| 12 | The week-one check is a manual audit of every new member, every week, forever | blocker | open |
| 13 | Removing 0-point members will hit people who engaged but never got logged | major | open |
| 14 | Warning-band members (10–25 points) are the easiest to lose track of | minor | open |
| 15 | The weekly recap needs numbers Facebook won't hand over cleanly | major | open |
| 16 | If the recap slips two weeks running, the whole points economy loses credibility | minor | open |
| 17 | The 'who engages with me' CRM has no data feed — relationships must be logged by hand | blocker | open |
| 18 | Members will expect the dashboard to update itself, and will distrust it when it doesn't | major | open |
| 19 | The unlock gate (one week + 75 points) is checked by hand, per member, in three groups | major | open |
| 20 | Photo validation is a trust promise the team has to keep consistently | minor | open |
| 21 | The moderator catalog promises promotion that depends on mods actually doing it | major | open |
| 22 | Moderator coverage is uneven — markets and groups with no active mod quietly decay | major | open |
| 23 | Inconsistent moderator judgment will be read as favouritism | minor | open |
| 24 | Guides go stale the moment any rule changes — and four groups means four copies | major | open |
| 25 | Most new members won't read a comprehensive guide — completion has to be designed, not hoped for | major | open |
| 26 | Members' Muse setups will vary wildly — version, device, and follow-through | major | open |
| 27 | Members will believe their Muse can live-monitor the group — it cannot, and neither can Dylan's | blocker | open |
| 28 | Self-logging is the load-bearing habit — and most members will stop doing it | blocker | open |
| 29 | Self-logging invites inflated claims, and punishing that clumsily is worse than the inflation | major | open |
| 30 | Spot-checks only work if they're random, small, and actually done | major | open |
| 31 | A bad spot-check experience can cost a good member | minor | open |
| 32 | The HONEST guides make claims members will test against their own results | major | open |
| 33 | Free resources will leak and be reshared outside the groups with no context | minor | open |
| 34 | Member-generated content from the guides can drift off-brand or into spam | major | open |
| 35 | DECIDED (Dylan, 2026-12-02): no automation that could get the accounts flagged — Grok computer-use is ruled out | blocker | **mitigated** |
| 36 | The nightly update counts only what was logged before midnight — unlogged activity scores zero that day | blocker | watching |
| 37 | The scoreboard is automatable; the feed is not — members will blur the two | major | open |
| 38 | DECIDED (Dylan, 2026-12-02): drop anything mods cannot verify; hub workflow is verified by submitted effort into a database | blocker | watching |
| 39 | DECIDED (Dylan, 2026-12-02): form inputs sync automatically into the hub by code — no manual copy from database to page, with automatic insufficient check | major | watching |
| 40 | DECIDED (Dylan, 2026-12-02): end-of-day points claim — member submits their own Activity Log proof via hub form by 11:30pm, instead of admins running the public feed | major | watching |
| 41 | DECIDED (Dylan, 2026-12-02): split the welcome guide — scoring is house/admin, CRM is optional and member-owned, maintained by their own Muse | major | watching |
| 42 | Regional groups still teach the old like/invite scoring — and the hub scorer still lists them | major | watching |

**Bug 42 — full current state (verified 2026-12-12, goes beyond the register's handling note):**

The register's handling note says "Guide text in all four groups is now fixed." That is **not fully true in the live database**:

- **Fixed in the live DB:** shared rule 7; guide steps "How the point system works" (ids 18/26/34/42), "Plenty of ways to earn" (24/32/40/48), "Finish the first checklist" (22/30/38/46), "Grow the group" (3/6/9/12).
- **NOT fixed in the live DB:** "How to dominate the group" (ESMG id 21, SFLBL id 29, DFWBL id 37, MIBL id 45) still says "a comment is 3 points against a like's 1" and "Invite quality people — 10 points for every 100 people you invite". Also "Respond to the pinned intro post" still says a reaction is a "Small thing — still counts" (ambiguous vs the final rule).
- **NOT fixed in code:** server `logMyActivity` still scores 1 per like (`points = quantity * 1`, line 3459) and 10 per full 100 invites (lines 3495–3501; activity kinds enum `ACTIVITY_KINDS = ["like", "comment", "first_comment", "post", "invite"]`); client `POINTS_ROWS`, `POINT_OPPORTUNITIES`, and `SECONDARY_CHECKLIST` item 4 still list like/invite points; server `GROWTH_CHECKLIST` (~line 577) item `invite` still reads "Invite quality people — 10 points for every 100 you invite"; `RECAP_CHALLENGES` (line 1094) still includes "Invite challenge: invite quality people this week — 10 points for every 100 you bring in."; dashboard copy (App.tsx line 1974) still says "1 per like, 3 per comment, 5 for your very first comment, posts at the streak rate, 10 per full 100 invites"; the fallback copy shown if the rule fails to load (line 3207) repeats the old wording; the incentives paragraph (line 3277) still says "comment (3 points) more than you like (1 point)… invite quality people (10 points per 100 invited)"; `loadMyDashboard` suggestions still include "+10 points per 100 invites" and "+1 point each" for likes. Seed constants `ENGAGEMENT_SCORE_RULE`, `POINTS_SYSTEM_STEP`, `OPPORTUNITIES_STEP`, `DOMINATE_STEP`, `QUALITY_GROWTH_STEP` ("even though invites earn points (10 for every 100 people)"), and `SECONDARY_CHECKLIST_STEP` ("Invite quality people — 10 points for every 100 invited") still carry v1 scoring. **Correction (late verification, 2026-12-12):** a re-seed does **not** blindly restore v1 over the fixed DB rows (see §12.5 gap 8) — the code constants are v1 regardless of the DB, and that is the live risk, not the re-seed.
- **Fix package (ready, unsent):** `~/workspace/goals/facebook-groups-creation/files/scout-handoff-bug42.zip` (brief + corrected `actions.ts` + corrected `App.tsx` + deduplicated corrected guide wording from the live hub DB). Dylan was asked twice (2026-12-04) whether to send it to Scout. No reply. **Nothing has been sent. Do not treat silence as yes.** The fix is also listed in `14_OPEN_QUESTIONS.md` (BLOCKER).

**Other notable bug details (from the register's full text):**

- **Bug 24:** four copies of every system drift apart — a fix made in SFLBL and not in MIBL. Keep one master version of shared rules; regional differences listed as explicit exceptions.
- **Bug 28:** self-logging is the load-bearing habit and most members will stop doing it — the whole scoring system depends on a habit with no enforcement.
- **Bug 12:** the week-one check is a manual audit of every new member, every week, forever — moderator capacity is the real system limit.
- **Bug 5–7:** Messenger onboarding is manual, scatter-prone, and throttlable from a personal profile.
- **Bug 35 (mitigated):** the Grok/computer-use ruling — closed decision, do not re-open.

## 12.7 What was scaled back and why

- **Original scope** (Nov 2026) was larger than Muse could build: a full community system with live scoring, auto-monitoring, in-Facebook dashboards, and automated onboarding. It was scaled back into separate workspaces because Facebook Groups accept only what Facebook provides (posts, comments, files, events, guides) — no custom code, database, form that writes back, or live dashboard inside the group.
- **The hub is the workaround:** everything that cannot live in Facebook lives in the hub website, tied to each group, with each member getting a private link.
- **The Facebook groups themselves:** Lexi was building the actual Facebook groups on her side; Muse could not see them in the recorded work. The hub's `groups.facebook_url` is empty and `member_count` is NULL for all four. Whether the four Facebook groups exist yet as live groups is `[NOT DISCUSSED]` in the export record — Nafew should confirm with Dylan before assuming any Facebook-side state.
- **The app is the next scale step:** PowerBase as a standalone web + mobile app removes the Facebook dependency for the feed, scoring, dashboards, and directory — but the export's content (rules, guides, scoring, profiles) is the spec for it.

## 12.8 Where the code lives and how to export it

- **Hub source:** `~/workspace/ts-spaces/facebook-groups/` — full source (server, client, drizzle migrations, `app.db`, `space.json`, `package.json`, `bun.lock`). Copy the whole directory. Nafew does not need Muse access to read it — it is plain TypeScript + SQLite.
- **Other spaces:** `~/workspace/ts-spaces/crm-dashboard/`, `~/workspace/ts-spaces/ebook-creation/`, `~/workspace/ts-spaces/group-bugs/`, `~/workspace/ts-spaces/what-muse-can-do-in-facebook-groups/`, `~/workspace/ts-spaces/michigan-p-c-insurance/` (static).
- **Version history:** `~/workspace/space-versions/facebook-groups/` (v4–v13, `live`, `digests.json`); same layout for the other spaces.
- **Scout handoff pattern (for future build work):** Muse gives Dylan a zip, Dylan drops it into Grok/Scout, Scout returns a zip, Dylan brings it back to Muse. There is no live Muse↔Grok link. Scout's charter: `~/workspace/your_files/grok-handoff/01-SETUP-PROMPT.md`. Scout is the one Grok build agent for the four groups only; Dylan owns it; its day-to-day partner is Rocky (Muse).
- **Hosting:** the hub is hosted as a Muse space. No custom domain is on any Muse space. The branded redirect `attitude.hnst.marketing` lives in Dylan's domain registrar, not in Muse. `[SENSITIVE – omitted]`: no credentials, logins, API keys, or tokens are included in this export, and none are needed to read the code.
- **No CI/CD, no tests, no staging:** none were set up for the hub. `[NOT DISCUSSED]`.

## 12.9 System architecture (diagram)

```mermaid
flowchart TD
    FB["Facebook groups\n(ESMG, SFLBL, DFWBL, MIBL)\nFeed · posts · comments · reactions\nPinned intro post · welcome post\nMembership questions · Messenger"]
    HUB["Hub website (Muse space)\nfacebook-groups\nReact 19 + Bun + SQLite\n57 server actions\nRules · guides · checklists\nLeaderboard · dashboards\nCatalogs · recaps · PDF export"]
    MUS["Member's own Muse\nGuide adaptation\nDaily check-in (11:30pm claim help)\nOptional personal CRM"]
    CRM["CRM dashboard (separate)\nDylan's own followers\nFacebook + Instagram scoring"]
    EB["eBook Creation workspace\nProjects · sources · tasks"]
    BUGS["Group Bugs register\n42 bugs"]
    CAP["What Muse Can Do\n16 capability rows"]
    SCOUT["Scout (Grok build agent)\nvia zip handoff through Dylan"]
    DYLAN["Dylan + Lexi (admins)\nHuman review, removal,\nrecaps, moderation"]
    FB ---|"posts/comments\n(manual log via claim)"| HUB
    FB ---|"Messenger onboarding"| DYLAN
    DYLAN ---|"CRUD, approve, flag"| HUB
    MUS ---|"adapt guides, log activity"| HUB
    MUS -.->|"no live feed"| FB
    HUB -.->|"no auto-score,\nno live feed"| FB
    SCOUT ---|"zip in / zip out\n(via Dylan)"| DYLAN
    CRM -.->|"separate product"| HUB
    EB -.->|"content pipeline"| HUB
    BUGS -.->|"tracks hub defects"| HUB
    CAP -.->|"states limits"| HUB
```

> The dashed lines are the important ones: there is no live data flow between Facebook and the hub. Everything crossing that boundary is carried by a person (a claim, a screenshot, a moderator check).

---
Source: `~/workspace/ts-spaces/facebook-groups/` (`package.json`, `server/src/actions.ts`, `client/src/App.tsx`, `app.db`) / `~/workspace/space-versions/facebook-groups/` / `~/workspace/ts-spaces/group-bugs/app.db` (42 bugs) / `~/workspace/ts-spaces/what-muse-can-do-in-facebook-groups/app.db` (16 capabilities) / `~/workspace/goals/facebook-groups-creation/files/facebook-groups-anticipated-bugs/facebook-groups-anticipated-bugs.md` / `~/workspace/goals/facebook-groups-creation/files/scout-job-bug42-scorer.md` / `~/MEMORY.md`
