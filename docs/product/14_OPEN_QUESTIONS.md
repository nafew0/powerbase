# 14 — Open Questions: PowerBase

> **What this file is:** every `[UNDECIDED]` and `[NOT DISCUSSED]` item in the export, as numbered questions grouped by topic. **BLOCKER** means building cannot proceed correctly without the answer. Everything else can be built around, but still needs Dylan's call. Counts: **100 questions (Q1–Q100), 9 of them flagged BLOCKER.** (Marker occurrences across files 01–13 and 15: 32 `[UNDECIDED]`, 100 `[NOT DISCUSSED]` — see file 16 §17 for the per-file table. File 14 consolidates those markers into these 100 questions; a question can carry both a status and a BLOCKER flag.)

## A. Joining and onboarding

1. **(BLOCKER) QR-code sign-up: what does the QR code point to, and what is the sign-up flow?** Dylan (2026-12-12): people join mostly through him, e.g. a QR code possibly printed on a t-shirt that leads to sign-up. No QR design, destination URL, sign-up screens, or t-shirt spec exists. `[NOT DISCUSSED]` in the Dec 1–7 record.
2. **Is QR sign-up open, or invite-gated?** PowerBase is private, not fully open — but whether a QR scan lets anyone in or must be approved is `[UNDECIDED]`.
3. **T-shirt: is there a shirt, what does it say, and who prints it?** `[NOT DISCUSSED]`.
4. **Membership question for regional leagues: same question as ESMG, a different one, or none?** ESMG's question is decided. SFLBL/DFWBL/MIBL have no question specified. `[NOT DISCUSSED]`.
5. **Membership question format: free-text (1–2 sentences), multiple-choice, or both?** `[UNDECIDED]` — multiple-choice was discussed as faster to scan, with known risks (gamed instantly, flattens real intent, omits real answers, "just looking around" becomes a removal track). No decision made.
6. **Anti-bot screening method: what is it?** Hub rule id 5 is a placeholder: "method to be decided". `[UNDECIDED]`.
7. **Who reviews membership answers — admins only, or moderators too?** `[UNDECIDED]` — moderators were expected to review joins, but the assignment was never made.
8. **What is "a good answer" in writing, for moderators to match against?** A short shared definition with 2–3 examples was recommended (anticipated-bugs review). `[NOT DISCUSSED]` as a written standard.
9. **(BLOCKER) Are invited / fast-tracked contacts subject to the same week-one rule?** Strict enforcement at launch would remove many people Dylan personally recruited. `[UNDECIDED]` — decide before launch and write it down; an unwritten exception becomes favouritism.
10. **Fast-track form: what are its fields, and where does it live?** Described as "a quick form with a button in the welcome guide/intro". No form was built. `[NOT DISCUSSED]`.
11. **Messenger onboarding message: what does it actually say?** The flow is described; the message text was never written. `[NOT DISCUSSED]`.
12. **Newsletter: what is it, how often, who sends it, and what is the "free trade secret"?** Email is collected via Messenger; no content, cadence, or sender was decided. `[NOT DISCUSSED]`.

## B. Identity, accounts, and privacy

13. **(BLOCKER) How does a member log in to PowerBase, and what is a member account?** The hub has no auth and no users table. The app needs login, roles, and per-member private dashboards. `[NOT DISCUSSED]`.
14. **(BLOCKER) How is one person keyed across four leagues?** Design note: one member record per person per group, linked by Facebook profile link first, email second; points do not transfer between groups. Not built. `[UNDECIDED]` whether that keying is the final design.
15. **What happens when a member changes their Facebook name, or two members share a name?** Privacy failure risk (wrong dashboard). `[NOT DISCUSSED]` as a rule.
16. **What personal data does the app store, and for how long?** Emails, phone numbers, photo-validation images, Activity Log screenshots — no privacy or retention rule was ever discussed. `[NOT DISCUSSED]`.
17. **Who can see what?** The leaderboard is public to members; personal dashboards are private. Beyond that (who sees contact info, who sees warnings), no visibility matrix was decided. `[UNDECIDED]`.
18. **What happens to a member's data when they leave or are removed?** `[NOT DISCUSSED]`.

## C. Leads and routing

19. **(BLOCKER) What is a lead in PowerBase — a form, a post type, or a referral record?** No lead object exists. Nothing in §04 can be built without this. `[NOT DISCUSSED]`.
20. **How are leads assigned — automatically, or by human referral/tag?** `[NOT DISCUSSED]`.
21. **When a moderator's secondary market matches but another moderator owns it as primary, who gets the lead?** `[UNDECIDED]`.
22. **What happens when no moderator owns a category/market — who is the fallback?** All 29 slots are open. `[NOT DISCUSSED]`.
23. **Two moderators, same market + same category: who wins?** `[NOT DISCUSSED]`.
24. **What happens when a badge owner leaves, goes inactive, or is removed — who inherits the leads?** `[NOT DISCUSSED]`.
25. **Do Dylan's own insurance leads flow through the leagues at all?** `[NOT DISCUSSED]`.
26. **Lead quality: is there a qualification step, an SLA, an expiry, or a re-assignment rule?** `[NOT DISCUSSED]`.
27. **Lead disputes: two members, one customer — who decides?** `[NOT DISCUSSED]`.

## D. Gamification

28. **(BLOCKER) Fix the "How to dominate the group" step in all four groups (Bug 42, text part)?** Live DB steps 21/29/37/45 still teach 1 point per like and 10 points per 100 invites. The register says the text fix is done; the live DB says otherwise. Needs the fix + a check that it stays fixed (the code constants are v1 regardless of the DB; re-seed guards protect already-edited rows, so the risk is the code, not a re-seed).
29. **(BLOCKER) Send the Bug 42 fix to Scout?** The packaged handoff (`scout-handoff-bug42.zip`) is ready. Dylan was asked twice (2026-12-04) and has not replied. **Do not treat silence as yes.** Awaiting Dylan's go-ahead.
30. **Week-one ladder gaps: what happens at 1–9 points, and at 26–49 points — in the member-facing rules?** The ladder as written to members has two holes (0 = out, 10–25 = warning, ~50 = target). Note: the hub code already defines the missing bands (`loadMyDashboard`: 0 → out_risk, ≤25 → warning, <50 → building, ≥50 → target) — so 1–9 is warning and 26–49 is "building" in code, but "building" is never explained to members. `[UNDECIDED]` — write the full member-facing ladder (0, 1–9, 10–25, 26–49, 50+) with the exact action for each, including what a warning says, what "building" means, and how long the member has to improve.
31. **Week-one check timing: per-member on day 7, or a weekly cohort check?** `[UNDECIDED]` — the anticipated-bugs review recommends a weekly cohort (everyone who joined in a defined week checked on the same day).
32. **Streak math: is a 4th consecutive day worth 8 or 9 points?** Rule 7 and the scorer code say 8 (5 + 3 prior days). Guide step "Plenty of ways to earn" says 9 ("5 + 4 = 9") and totals that day at 20, not 19. One must be corrected. `[UNDECIDED]` — flag as a data inconsistency, not a design choice.
33. **Streak timezone: what is a "day"?** No named time zone; members span the world in ESMG. `[UNDECIDED]`.
34. **Streak grace: any grace for a missed day (illness, travel, Facebook outage), or a moderator restore?** `[UNDECIDED]` — decide before the first dispute, not during it.
35. **Quality gate: can a moderator disallow points for low-value activity?** Farming (short empty comments, split thoughts, daily filler) directly conflicts with the "well moderated, not spammy" rule. `[UNDECIDED]`.
36. **Daily caps: do only a member's first few comments per day count? Do comments on your own post count? Can the same action be logged twice?** `[NOT DISCUSSED]` — publish exact definitions before launch.
37. **Reactions: does "React to the post … Small thing — still counts" (guide step 9) mean reactions earn something?** Likes earn NO points under the final rules, but the step's wording is ambiguous. `[UNDECIDED]` — clarify or reword.
38. **Second-check timing after a warning: when is a warned member re-checked, and what happens then?** `[UNDECIDED]`.
39. **Prestige ranks: what are the tiers and thresholds (thousands of points)?** Future-only; Dylan said not important right now. `[NOT DISCUSSED]`.

## E. Profiles, verification, and links

40. **Photo validation: who validates, what is checked, how long does it take, what happens on failure?** The hub has a `verified` flag and no workflow. `[NOT DISCUSSED]`.
41. **Verification badge in ESMG: is there a gate, or is it open like profiles?** `[NOT DISCUSSED]`.
42. **"Social links stay inside the group": how is that enforced technically?** What counts as a social link vs an outbound link? `[NOT DISCUSSED]`.
43. **Profile validation: any length/format rules for headline, bio, markets, contact info?** None in code. `[NOT DISCUSSED]`.
44. **What happens to a mini-profile and catalog listing when a member leaves?** `[NOT DISCUSSED]`.
45. **Can a member hold badges in more than one league? Can a badge be transferred or shared?** `[NOT DISCUSSED]`.

## F. Dashboard and CRM

46. **Claim form: is screenshot reading actually built, or is the typed log the final design?** The decided design (Bug 40) is screenshot upload + automatic reading/counting + automatic rejection of insufficient proof. The built form is typed input with no screenshot. `[UNDECIDED]` — build the screenshot flow, or change the rule to match the typed log.
47. **"Report a missing activity" route + visible "last updated" time on the dashboard: build them?** Recommended by the anticipated-bugs review; neither exists. `[UNDECIDED]`.
48. **Moderator capacity: how many moderator-minutes per 100 new members does each system cost, and do the minutes exist?** The review says to cost it before launch; it was never costed. `[NOT DISCUSSED]`.
49. **Who owns each system per group (joins, onboarding, week-one checks, spot-checks, recap) and who is the backup?** No rota exists. `[NOT DISCUSSED]`.
50. **Member-owned CRM branch: is it built as software, or does it stay a member's-own-Muse practice?** Designed (Bug 41), not built. `[UNDECIDED]`.
51. **Warnings/removals log: build a record (date, moderator, reason) in the member record?** Recommended; no table exists. `[UNDECIDED]`.

## G. Content and e-books

52. **22 Traits: dictate the Trait 3 opening, or approve Scout's ellipsis version as final?** Awaiting Dylan. Only he has the opening (it is in no draft).
53. **22 Traits: write the endings for Traits 6, 21, and 22?** All three end mid-sentence. Do not publish until done.
54. **22 Traits: approve the page-2 group intro (Scout's new writing)?** Awaiting Dylan.
55. **22 Traits: confirm the title — "22 Traits of an HONEST Attitude" (PDF) or "22 Traits of an HONEST Marketer" (hub section 14 + earlier conversation)?** `[UNDECIDED]`.
56. **22 Traits: confirm the logo file Scout used is the approved artwork, or send the original from the brand library?** Scout assumed a wordmark vector was approved. Awaiting Dylan.
57. **22 Traits: "Whiteboards" as a visible subheading in Trait 8 — yes or no?** `[UNDECIDED]`.
58. **22 Traits: yes or no on the unfixed wording ("the chances that you're maximize your opportunity", "every synapsis", "take everyday", "I take this very serious", "make $1m dollars") and the voice items (profanity, Alpha/Beta, "Only losers complain", Trait 2 hyperbole)?** `[UNDECIDED]`.
59. **Combined guide outline: 15 sections (live hub) or 14 sections (Scout charter)?** The two versions differ (Reasons We Market as §11 vs §15; "How to market in ESMG" vs "in this group"). `[UNDECIDED]` — confirm which governs.
60. **Framing: "marketing is senior to sales" (draft §1.2) or "marketing is sales at scale" (Dylan's current framing) — which leads?** `[UNDECIDED]`.
61. **"Win. By Any Means Necessary." vs "tell the TRUTH, always" — resolve?** `[UNDECIDED]`.
62. **Clarify "Overpromise" before it goes in a group-facing e-book?** `[UNDECIDED]`.
63. **Confirm the numbers: June 6, 2019 (100 calls / 15 leads / 3 closes); Ann Arbor ($14k→$63k, $24k, 28 days); $2.1T / $1.92T spend and top-4 budgets; "$25k+ secrets"?** All unverified in the drafts. `[UNDECIDED]`.
64. **Volcano Insurance: real story anonymised, or parable? Decide how to tell it, if at all.** `[UNDECIDED]`.
65. **"HONEST vs AI Challenge": what is it?** Listed as an objective, never explained. `[NOT DISCUSSED]`.
66. **Page 1 of `to_believe_or_not_to_be_draft.pdf`: what is it?** Image-only, rendered blank; content unknown. `[NOT DISCUSSED]` — do not invent it.
67. **"Reasons We Market" vs the earlier "Reasons We Market" e-book Dylan mentioned — the draft's §2.2 chapter and Dylan's standalone e-book of the same name: same thing, or two versions?** `[UNDECIDED]`.
68. **Team section (§2.2 #2): write the real one — the draft repeats #1's text verbatim (copy-paste error)?** `[UNDECIDED]`.
69. **"See(z)" spelling: confirm?** `[UNDECIDED]`.
70. **Voice decisions for the group e-book: profanity, Alpha/Beta, "only losers complain", "entitled little brat", "You Are Him" religious framing, "Bum Budda Ba-Bum Bum Bum" — what stays, what stays private, what gets cut?** `[UNDECIDED]`.
71. **Sales process: Trial Close — keep as its own stage, or fold into Demonstration / Proposal?** `[UNDECIDED]`.
72. **Sales process: upsells in fact-finding — in or out of the core list?** Dylan was unsure ("I don't know necessarily about that one"). `[UNDECIDED]`.
73. **Sales process: dictate stages 3–8 in Dylan's words, one at a time, starting with Qualifying?** Awaiting Dylan.
74. **Sales process: Dylan's exact general greeting line (the 15-second principle is his; the wording is not)?** `[UNDECIDED]`.
75. **The Hive fact-finding questions: rewrite for insurance (not copied from painting)?** `[NOT DISCUSSED]` as a task.
76. **eBook read tracking: add per-member read tracking, progress bar, and finished mark to the 22 Traits page?** Offered; no approval. `[UNDECIDED]`.
77. **Branded redirect: where is attitude.hnst.marketing registered, what is Dylan's access route, and what is the exact destination URL?** `[NOT DISCUSSED]` — no redirect created. Do not point it at the unfinished book as final without explicit approval.

## H. Covers and brand

78. **DFWBL cover: lock in the fixed safe-zone draft #2?** Dylan chose draft #2; the fixed version was made; lock-in not confirmed. `[UNDECIDED]`.
79. **Cover photos for the groups (Dylan's creative work): confirmed finished?** Handover item from 2026-12-02; no confirmation recorded. `[UNDECIDED]`.
80. **Dylan's posts as style guide for later graphics: received?** Not yet received. `[NOT DISCUSSED]`.
81. **"Sell more than you're not selling": confirm, revise, or remove?** Wording came from tentative language; it is live as hub rule id 9. **Pending Dylan's explicit call — do not expand it before then.** `[UNDECIDED]`.

## I. Moderation and operations

82. **Weekly recap owner + backup per group: who?** If a group cannot sustain both a weekly post and a weekly event, choose the post. `[NOT DISCUSSED]`.
83. **Weekly recap cut-off: fixed weekly cut-off after which points count to next week?** Recommended; not set. `[UNDECIDED]`.
84. **Weekly recaps (week of Nov 30, 2026 drafts): review/fill the top-post slot and decide whether to post them?** Awaiting Dylan.
85. **Moderator removal / demotion / inactivity: any rule?** `[NOT DISCUSSED]`.
86. **Group Bugs / What Muse Can Do read-through with Dylan (starting at Bug 1): when?** Dylan asked Muse to read them to him one by one. Not started. `[NOT DISCUSSED]` as a schedule.
87. **Welcome-guide veto pass: continue reading the guides aloud page by page for Dylan's line-item vetoes?** ESMG page 1 delivered 2026-12-09; awaiting his call on continuing. `[UNDECIDED]`.
88. **Facebook groups: do the four Facebook groups exist yet as live groups, and what are their URLs?** Hub `facebook_url` is empty for all four. `[NOT DISCUSSED]` in the export record — confirm with Dylan.

## J. Business model, roadmap, and the app

89. **(BLOCKER) Monetization: what is the business model?** Pricing, fees, commission, ads, paid listings, e-book price, revenue target — all `[NOT DISCUSSED]`.
90. **(BLOCKER) Does the native app replace the Facebook groups, or sit alongside them?** Does the feed move into the app or stay in Facebook? `[NOT DISCUSSED]` — this decides the whole app architecture.
91. **Launch: date, and order across leagues (all at once vs one first)?** `[NOT DISCUSSED]`.
92. **Launch: does the PowerBase app launch before, with, or after the Facebook groups?** `[NOT DISCUSSED]`.
93. **Events and conferences: what are they (in-app events? real conferences?), and who runs them?** Mentioned once; never designed. `[NOT DISCUSSED]`.
94. **Tags: what are they (content tags? member tags? market tags?), and what do they do?** Mentioned once; never designed. `[NOT DISCUSSED]`.
95. **In-app messaging: member-to-member messaging, DMs, group chat — in or out?** Never discussed. `[NOT DISCUSSED]`.
96. **Notifications: in-app notification system, preferences, digest — in or out?** `[NOT DISCUSSED]`.
97. **"Qualo": what is it?** Dylan said "Qualo" (2026-12-07) after asking about QuoteWizard/SmartFinancial market caps. No insurance lead vendor called Qualo turned up. Awaiting Dylan's answer. (Unrelated to PowerBase; recorded here so it is not lost.)
98. **Farmers Michigan launch section for the Michigan P&C space: add it (budget, own-ads vs vendor math, ad drafts)?** Asked 2026-12-07; no answer. (Unrelated to PowerBase.)
99. **Michigan P&C podcast briefings: make them whenever research updates, one-off only, or stick to text?** Asked 2026-12-08; no answer. (Unrelated to PowerBase.)
100. **Mini-profile unlock bypass: should the Members-tab profile creation enforce the same 1-week + 75-point lock as the dashboard, and should the free "Verification badge" checkbox be removed?** Found 2026-12-12: `addMemberProfile` / `updateMemberProfile` enforce no lock, and the Members-tab form has a checkbox that sets `verified` directly — contradicting `saveMyProfile` ("The verification badge is set by validation, not by this action"). The two profile stores (`member_profiles` vs `my_profiles`) also have no sync. This is a build defect to fix, not a content decision — but Dylan should confirm the lock applies to every profile write path, with no exceptions. See file 12 §12.5 gap 9.

---
Source: `~/workspace/goals/facebook-groups-creation/files/ebook-source-analysis.md` §11 / `~/workspace/goals/facebook-groups-creation/files/sales-process-filled.md` / `~/workspace/goals/facebook-groups-creation/files/today-dec-2-veto-checklist.md` / `~/workspace/goals/hnst-ebook-creation/files/grok-handoff/01-SETUP-PROMPT.md` / `~/workspace/your_files/grok-returns/22-traits/CHANGELOG.txt` / `~/workspace/goals/facebook-groups-creation/files/facebook-groups-anticipated-bugs/facebook-groups-anticipated-bugs.md` / Group Bugs register / Facebook Groups hub (live DB read 2026-12-12) / PowerBase export request (Dylan, 2026-12-12) / `~/MEMORY.md`
