# 13 — Business Model and Roadmap: PowerBase

> **What this file is:** monetization, launch plan, phases, and how the insurance-agency marketing connects — plus the three unrelated workspaces, one paragraph each, at the end. Honest scope note: **monetization was never discussed.** Almost everything in §13.1–§13.3 is `[NOT DISCUSSED]`.

## 13.1 Monetization

`[NOT DISCUSSED]` — in full. No pricing, no subscription, no membership fee, no commission, no ad model, no moderator revenue share, no paid catalog listing, no e-book price, and no revenue target appears anywhere in the Dec 1–7 work record or in Dylan's 2026-12-12 export request. The following are therefore **not** business-model facts — they are the only money-adjacent statements that exist:

- Selling is welcome in the groups ("Sell more than you're not selling" — pending Dylan's confirm/revise/remove). Members sell constantly; the group does not stop members from feeding their families.
- Moderators get a banner ad (one per moderator) in the Mod catalog — described as promotion, not as a paid placement. No price was set.
- The welcome checklist/dashboard design includes "banner ads for moderators" — again, no price.
- Dylan markets members' businesses for them — no fee for that service was stated.
- The e-books exist as free resources inside the groups (22 Traits is the first thing a new member is told to read; the newsletter comes with "a free trade secret"). No e-book price was set.
- Dylan has two premium X/Grok accounts with unused usage — a cost note about build tooling, not a revenue line.

**For Nafew:** do not invent a pricing model. Monetization is decision #1 in `14_OPEN_QUESTIONS.md` (Q7–Q11).

## 13.2 Launch plan

Decided (from `~/MEMORY.md` and the hub):

1. **First campaign, every league: get the first 1,000 members in each group**, through Dylan's direct selling and direct networking. The named theme for the campaign is "Obscurity is the only fear". No events, newsletter, or dedicated posting days exist yet; the guides are version one, a basis of value to start driving people in.
2. **Order of work:** all four welcome guides built first, then read to Dylan line by line for line-item vetoes (he hears them from Muse, he does not read them himself). The veto pass is still outstanding (ESMG page 1 was read aloud on 2026-12-09; the rest awaits his call).
3. **Recruit moderators** (handpicked by Dylan; only moderators are recruited, admins never marketed) to fill the 29 badge slots.
4. **Recruit offline businesses** in South Florida through the Chamber of Commerce, Toastmasters, downtown Las Olas, and Fort Lauderdale Beach content.
5. **Fast-track Dylan's existing network** into the business catalog on invitation acceptance.
6. **Weekly rhythm once live:** weekly recap + winner/top-five post; regular welcome post tagging new members; week-one checks; spot-checks.

`[NOT DISCUSSED]`: a launch date; launch order across the four leagues (all at once vs one first); whether the PowerBase app launches before, with, or after the Facebook groups; any paid promotion; the QR-code/t-shirt rollout (see §13.3).

## 13.3 Roadmap

### MVP (what exists / what is decided for launch)
- Four leagues with rules, welcome guides, and checklists (built in hub).
- Gamification: points, streaks, badges, leaderboard, weekly recap (built; Bug 42 fix outstanding).
- Mini-profiles + catalogs + moderator applications (built).
- My Dashboard (built, single-user — needs the multi-user rebuild for the app).
- Combined guide outline + Reasons We Market + sales process stages 1–2 (content partial).
- Messenger onboarding (human process).
- QR-code sign-up — **named by Dylan as the join path, but `[NOT DISCUSSED]` as a design.** It belongs in MVP only if Dylan confirms the flow (see `14_OPEN_QUESTIONS.md` Q1–Q3).

### v2 (decided, explicitly future / not now)
- **Prestige ranking** above Gold (thousands of points) — future-only, no tiers set, "not really important right now".
- **Storefront pages** per regional guide (templates + beginner appendix: CSV migration, shop front, reviews) — designed in one sentence, not built.
- **Each admin's own guide** in the group — incentive, not built.
- **Member-owned CRM branch** (optional, member's Muse) — designed (Bug 41), not built as software.
- **Per-member e-book read tracking** — offered, `[UNDECIDED]`.

### Later / undecided
- Events and conferences (mentioned once by Dylan; never designed).
- Tags (mentioned once; never designed).
- In-app messaging (never discussed).
- Any monetization (never discussed).
- Native mobile app — **this is Nafew's build**, not a later phase: Dylan's instruction (2026-12-12, recorded in `~/MEMORY.md`) is that Nafew builds PowerBase as a web app and a mobile app (iOS and Android).

```mermaid
quadrantChart
    title Roadmap — certainty vs effort
    x-axis Uncertain --> Decided
    y-axis Small effort --> Large effort
    quadrant-1 Build now
    quadrant-2 Big decided builds
    quadrant-3 Park it
    quadrant-4 Decide first
    "Hub content (guides/rules)": [0.9, 0.3]
    "Bug 42 scorer fix": [0.95, 0.25]
    "Multi-user app rebuild": [0.85, 0.9]
    "QR sign-up": [0.2, 0.4]
    "Monetization": [0.1, 0.5]
    "Storefronts": [0.6, 0.7]
    "Prestige ranks": [0.5, 0.3]
    "Events/conferences": [0.15, 0.6]
    "E-book tracking": [0.4, 0.35]
```

## 13.4 How insurance-agency marketing connects

- Dylan sells P&C insurance for Farmers Insurance in Michigan. That is his own agency work, not a PowerBase product.
- **P&C Insurance Agent is a named moderator trade category in all three regional leagues.** A P&C agent who moderates owns the insurance badge — and, per Dylan's lead rule, the insurance leads — in their market.
- The leagues are the **trust and distribution layer** for that: members find the agent through the mini-profile/catalog, see the verification badge, and do business. The sale itself (fact-finding, proposal, close) is the agent's own sales process — the general sales process in §11.4 is the shared teaching, adapted per trade by each member's own Muse.
- Dylan's stated USP applies here directly: he markets members' businesses for them, including insurance agents, via the guides and by highlighting moderators.
- Lead vendors (QuoteWizard, SmartFinancial) are **Dylan's own insurance lead sources**, not PowerBase features. No integration between PowerBase and any lead vendor was discussed. Whether Dylan's insurance leads ever flow through the leagues is `[NOT DISCUSSED]`.
- The Hive (Megan, health-insurance client, DFW) is a client marketing strategy that reuses the Worthy sales process. Its fact-finding questions still need to be written for insurance rather than copied from painting.

## 13.5 Assumptions and dependencies (for Nafew)

- Dylan remains the content author (dictation) for all guide/e-book copy. Nafew should not write guide copy.
- Dylan and Lexi remain the Facebook-side admins. Nafew cannot create or configure the Facebook groups.
- Scout (Grok) remains the build agent for self-contained group builds via zip handoff through Dylan — Nafew's work and Scout's work must not collide; Dylan is the bridge for both.
- The hub stays the source of truth for rules/guide text until the app replaces it. The seed constants in `server/src/actions.ts` must be fixed (Bug 42) because the code itself still implements v1 scoring — re-seed guards protect already-edited DB rows, so the live risk is the code, not a re-seed.
- Facebook's limits are permanent constraints, not bugs: no live feed, no auto-scoring, no in-group custom code. The app must not be designed as if Facebook will provide them.

## 13.6 Unrelated workspaces (one paragraph each)

### Michigan P&C Insurance ad research space
A research dossier (Muse static space, slug `michigan-p-c-insurance`, space_id 621b73dd-b238-4980-9664-8a8e-a2e0456b397a), not part of PowerBase. Dylan asked on 2026-12-07 for the top 10 publicly available converting adverts in Michigan P&C, having no ads of his own. The space ranks 10 ads by longevity in the public Meta Ad Library (Vozza Agency 2,134 days, Pagel 1,998, Harnish Bundle 1,998, Lemonade 426, Allstate 365, Nationwide 257, USAA 242, State Farm 177×2, plus Progressive and GEICO as campaign systems), with hook/format/CTA/offer breakdowns, winning patterns, Michigan translations (PIP choice, Detroit vs rest of state, deer/ice/water), and a launch playbook — and is explicit that the Ad Library publishes no conversion rates, so longevity/volume is the honest public proxy, not conversion. A lead-vendor section compares SmartFinancial and QuoteWizard side by side. A Farmers Michigan launch section (budget, own-ads vs vendor math, ad drafts) was offered and is pending Dylan's answer; a 7-minute podcast briefing ("Michigan P&C in Ten Minutes", 2026-12-08) was also made and is pending his call on whether briefings should recur. Nothing in this space is a PowerBase feature; the only connection is Dylan himself and the P&C moderator category.

### Dylan's own follower CRM dashboard
A separate CRM dashboard (Muse fullstack space, slug `crm-dashboard`) for Dylan's own Dylan Mead accounts — his Facebook creator profile (facebook.com/dylanjmead) and Instagram @dylanjmead — tracking every follower's engagement on posts and stories and assigning scores, with a daily refresh cron (~08:05 EST). Its scoring is different from PowerBase's: Instagram 3 per like + 10 per comment + 1 per story viewed; Facebook 10 per comment + 1 per story viewed. At the 2026-11-24 check it held 1,091 contacts (933 Facebook, 158 Instagram), 93 engagements, 39 posts, 4 stories. Known gaps: only ~101 of 1,044 Facebook followers were obtainable by name via the connector (the rest need a Facebook export Dylan has not sent); ~58 Facebook friends at the end of an 887-name list were never shown; expired story-viewer sets (Nov 23, Nov 28, Nov 30, Dec 1) are gaps, not zeros; 45 Facebook story viewers captured Dec 3 are saved but not scored. It is Dylan's personal audience tool, not a PowerBase member feature, and its scores must never be confused with PowerBase points.

### eBook creation as its own workspace
The eBook Creation workspace (Muse fullstack space, slug `ebook-creation`) is the project tracker for Dylan's e-books — 3 projects, 7 sources, 11 tasks, 14 outline items at build time — built from a full read of the 7 draft PDFs of "Think Like A Marketer: See(z) All Opportunity" (57 pages). It is the workshop where the books are planned and tracked (including the verdict that 22 Traits was already written and the HNST Guide was ~70% written across draft chapters, and an 11-step phased MVP plan); the reader-facing home for the finished books is the hub's Guides library and, for 22 Traits, the branded redirect attitude.hnst.marketing. It is not a PowerBase runtime system, and its task/outlines tables are project data, not member data.

---
Source: `~/MEMORY.md` / Facebook Groups hub / PowerBase export request (Dylan, 2026-12-12) / Michigan P&C Insurance space (`michigan-p-c-insurance`) / CRM dashboard (`crm-dashboard`, `~/workspace/crm-data/`) / eBook Creation space (`ebook-creation`)
