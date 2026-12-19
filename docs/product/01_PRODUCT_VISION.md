# 01 — Product Vision: PowerBase

> **What this file is:** the product definition of PowerBase, for a developer (Nafew) who has not seen any of the prior conversations or workspaces. Everything in this export is drawn from what Dylan and Rocky actually built and decided between 2026-11-15 and 2026-12-12. Nothing is invented. Where something was discussed but not decided it is marked `[UNDECIDED]`; where it was never discussed it is marked `[NOT DISCUSSED]`. Both kinds are collected in `14_OPEN_QUESTIONS.md`.
>
> **Branding rule (applies to the whole export):** HONEST is always ALL CAPS as a brand. Handles are HNST. The ordinary word honest (meaning truthful) stays lowercase.

## 1.1 One-sentence pitch

PowerBase is a private "commerce community" app that works like a Facebook group: one big community with four leagues inside it, where people Dylan meets get a place to do business with him and with the people he knows — replacing his personal contact book.

Source: PowerBase export request (Dylan, 2026-12-12) / `~/MEMORY.md`

## 1.2 The problem for members

People Dylan meets — customers, business owners, tradespeople, insurance agents — have no single place to find each other and do business. Their Facebook profile does not say what they actually sell. As the regional welcome guide puts it, verbatim:

> "Your Facebook profile doesn't say what you actually sell. Somebody can look at it and learn your name, your face, maybe your job title — but not what you offer, where you offer it, or how to buy it."

Members also have no trusted filter: most groups are spammy, full of drive-by promos and silent members. PowerBase answers with a strict, game-like system — points, streaks, badges, a leaderboard, checklists — that proves who actually shows up, and a mini-profile that makes each member findable and buyable in their market.

Source: Facebook Groups hub / guide step "Your group mini-profile — unlocks after one week + 75 points" (id 77)

## 1.3 The problem for Dylan

Dylan's personal contact book does not scale. He meets people constantly — in South Florida, DFW, and Michigan — and has no system that keeps them, qualifies them, and lets them do business with each other. The four Facebook groups were the first version of that system; PowerBase is the product that replaces the contact book entirely:

- Everyone he meets gets a place (a mini-profile, a market badge, a catalog listing) instead of a phone number in a list.
- People join mostly through him — for example a QR code, possibly printed on a t-shirt, that leads to sign-up. `[NOT DISCUSSED]` in the Dec 1–7 work record: no QR design, no sign-up flow, and no t-shirt was ever specified or built. See `14_OPEN_QUESTIONS.md` Q1–Q3.
- Admins "own their space" and their audience: for example, an insurance agent owns the insurance leads in his market; leads outside an admin's market get routed down through moderators. See `04_LEAD_OWNERSHIP_AND_ROUTING.md`.
- Dylan markets members' businesses for them. His stated USP, verbatim from the plan: he will market members' businesses via the HONEST Marketing and HONEST Sales guides, highlighting moderators' businesses and stimulating their audience — because most people are terrible at sales and marketing and he is great at both and at conducting commerce.

Source: PowerBase export request (Dylan, 2026-12-12) / `~/MEMORY.md` / Facebook Groups hub

## 1.4 What PowerBase is

- **One big community, not many separate groups.** The four leagues live inside it: ESMG (global), SFLBL, DFWBL, MIBL. See `02_AUDIENCE_AND_PERSONAS.md`.
- **Private, not a fully open public network.** People join mostly through Dylan (invitation, QR code, direct networking). ESMG is the one league described as "open to anybody worldwide" — with a screening question at the door. The regional leagues are rooted in their markets.
- **Commerce + community, in that order for the regions.** ESMG is value and community first, not commerce. SFLBL, DFWBL, and MIBL run on both tracks: the same value and community, plus actual local commerce through trade-badge moderators.
- **A game members can win.** Points, daily streaks, levels, checklists, badges (Gold / Silver / Bronze), a leaderboard, and a weekly winner post. See `06_GAMIFICATION_RULES.md`.
- **A personal dashboard / CRM for every member.** Points, streak, week-one status, badges, leaderboard position and weekly top five, a "what to do next" list, an activity logger, and tracking of who each member has connected with. See `05_FEATURES_FULL_SPEC.md` and `09_SCREENS_AND_NAVIGATION.md`.
- **A resource library.** The flagship HONEST Sales and Marketing guide, the 22 Traits e-book, Reasons We Market, and the sales process. See `11_RESOURCES_AND_EBOOKS.md`.
- **Roles: super admin, admins, moderators, users.** See `03_ROLES_AND_PERMISSIONS.md`.

## 1.5 What PowerBase is not

- **Not a public social network.** It is not open to the whole internet with no gate. Joining runs through Dylan, an invitation, or a membership question. `[UNDECIDED]`: whether the QR-code sign-up is open or invite-gated.
- **Not a Facebook replacement yet.** The system as built lives in two places: Facebook groups (where members post, comment, and meet) and the hub website (where the rules, guides, scoring, leaderboard, and dashboards live). Facebook cannot host custom code, a database, a form that writes back, or a live dashboard inside a group. PowerBase as a standalone app — web + mobile (iOS and Android), built by Nafew — is the step that removes the Facebook dependency. No mobile app was built as of 2026-12-12. See `12_TECHNICAL_BUILD_STATE.md`.
- **Not a CRM for Dylan's own followers.** Dylan has a separate CRM dashboard for his own Dylan Mead Facebook and Instagram followers. That is a different product with different scoring, described in one paragraph at the end of `13_BUSINESS_MODEL_AND_ROADMAP.md`. Do not merge the two.
- **Not an automated surveillance system.** There is no live monitoring of members, no auto-scoring from Facebook, and no auto-removal. Every point, warning, and removal depends on a person logging, verifying, or acting. See `12_TECHNICAL_BUILD_STATE.md` §12.5.
- **Not a lead-vendor or insurance product.** Dylan's Michigan P&C insurance work (ad research, QuoteWizard, SmartFinancial) is related marketing work, not part of PowerBase. See `13_BUSINESS_MODEL_AND_ROADMAP.md` §13.7.

## 1.6 Goals and success criteria

Decided goals, in Dylan's words where given:

| Goal | Target | Status |
|---|---|---|
| ESMG size | 25,000 members, 15–25 well-connected moderators | Not started (0 members in hub) |
| First campaign, every league | First 1,000 members in each group, through Dylan's direct selling and direct networking | Not started |
| Week-one quality bar | ~50 points = target; 0 points = removal; 10–25 points = warning | Rules written; no members yet |
| Moderator coverage | Every trade badge owned in each regional league (8 per league); 5 expert badges in ESMG | All 29 slots open/unfilled in hub |
| Member quality | "A smaller group of the right people is worth more than a big group of the wrong people" — enforced by the week-one check | Rule written |
| Guides | Welcome guides for all four leagues, then the combined HONEST Sales and Marketing guide | Welcome guides built in hub; combined guide is outline only |
| E-books | 22 Traits of an HONEST Attitude; Reasons We Market | Reasons filled; 22 Traits NOT publish-ready (see §11) |

`[NOT DISCUSSED]`: revenue targets, pricing, a launch date, a definition of "done" for the PowerBase app itself, and any success metric beyond member counts (e.g. deals closed, catalog listings, retention). See `14_OPEN_QUESTIONS.md`.

Source: Facebook Groups hub / groups table / `~/MEMORY.md`

## 1.7 User journey (diagram)

```mermaid
flowchart TD
    A["Person meets Dylan\n(in person, online, referral)"] --> B{"Knows Dylan already?"}
    B -->|Yes| C["Accept Dylan's invitation\nFast-track into business catalog"]
    B -->|No| D["Join via QR code / link / invite\n[NOT DISCUSSED: QR flow not specified]"]
    C --> E["Request to join the league"]
    D --> E
    E --> F["Answer membership question\n'How are you going to add value\nto this community?' (1–2 sentences)\nESMG only — regional question [UNDECIDED]"]
    F --> G["Human review: moderator/admin\nreads the answer"]
    G -->|Decline| H["Not admitted"]
    G -->|Approve| I["Messenger onboarding\n+ pinned intro post (step 1)"]
    I --> J["Post own intro within 7 days\nWork the Welcome checklist"]
    J --> K["Earn points: comments 3, posts 5,\nfirst comment 5, streak 5+day"]
    K --> L["Claim by 11:30pm with\nActivity Log screenshots\nMidnight tally"]
    L --> M{"Week-one check\n(day 7)"}
    M -->|0 points| N["Removed by moderator\n(human action in Facebook)"]
    M -->|10–25 points| O["Warning"]
    M -->|~50 points| P["Badge: Gold #1 / Silver #2–#5 /\nBronze all other earners"]
    P --> Q["Level 2 checklist unlocks\n(Growing in the group)"]
    Q --> R{"Regional league?"}
    R -->|Yes, 1 week + 75 points| S["Mini-profile unlocks\n(bio, markets, avatar, 5 images)\n+ verification badge via live photo"]
    R -->|No — ESMG| T["Profiles open to everyone\n(no gate)"]
    S --> U["Do business: catalog, directory,\nmoderator trade badges, referrals"]
    T --> U
```

> Note: this diagram shows the system as designed. The hub as built implements the checklist, scoring log, leaderboard, and dashboards; the Facebook-side steps (join, membership question, Messenger, removal) are human actions in Facebook, not app functions. See `12_TECHNICAL_BUILD_STATE.md`.

## 1.8 Scope history (how we got here)

- **2026-11-15 – 2026-12-02:** Dylan and Rocky designed four Facebook groups with a hub website, gamification, guides, and a CRM dashboard. The original scope was larger than Muse could build, so it was scaled back into separate workspaces (hub, CRM dashboard, e-book creation, bugs register, capability page).
- **2026-12-02 (evening):** scoring was redesigned after the "anticipated bugs" review: likes and invites were dropped from scored points; only moderator-verifiable activity counts; members claim by 11:30pm; midnight tally. See `06_GAMIFICATION_RULES.md` §6.9 for the "Changed from:" record.
- **2026-12-03 – 2026-12-06:** bug fixes to guide text in the hub; weekly recap drafts generated; Scout (Grok build agent) returned the 22 Traits clean edit + cover.
- **2026-12-07 – 2026-12-09:** Michigan P&C insurance research space (separate workstream, not PowerBase).
- **2026-12-12:** Dylan named the product PowerBase and asked for this full export for Nafew, his developer partner, to build it as a web app and a mobile app (iOS and Android).

Source: `~/MEMORY.md` / Facebook Groups hub / Group Bugs register

---
Source: PowerBase export request (Dylan, 2026-12-12) / Facebook Groups hub (`facebook-groups` space, groups table) / `~/MEMORY.md` / Group Bugs register (`group-bugs` space)
