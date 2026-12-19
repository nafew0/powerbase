# 02 — Audience and Personas: PowerBase

> **What this file is:** who PowerBase is for, per type, and how the four leagues relate to the one community. Personas are drawn from what Dylan actually said about his members and moderators. Where a persona's needs were never discussed, that is marked `[NOT DISCUSSED]`.

## 2.1 The one community and the four leagues

PowerBase is **one big community with the four leagues inside it**. A member can belong to more than one league; points, streaks, week-one status, and badges stay separate per league. `[UNDECIDED]`: how a single person's identity is keyed across leagues — the design note says one member record per person per group, linked by Facebook profile link first and email second, with points not transferring between groups — but that keying is not built in the hub (the hub has no cross-group member key; see `08_DATA_MODEL.md` §8.6 and `14_OPEN_QUESTIONS.md` Q30).

| League | Acronym | Kind | Scope | Focus |
|---|---|---|---|---|
| Entrepreneurial Sales and Marketing Group | ESMG | Global | Worldwide, open to anybody | Value and community first, **not** commerce per se — members across countries can't necessarily do business together |
| South Florida Business League | SFLBL | Regional | Palm Beach County, Broward County, Miami-Dade | Value + community **and** real local commerce |
| DFW Business League | DFWBL | Regional | Dallas–Fort Worth, from Fort Worth west to McKinney and the College Station area south | Value + community **and** real local commerce |
| Michigan Business League | MIBL | Regional | Statewide Michigan, centred on Detroit, Ann Arbor, and sometimes Kalamazoo | Value + community **and** real local commerce |

Source: Facebook Groups hub / groups table (`vision`, `scope_note`) / `~/MEMORY.md`

### ESMG — the global group

Verbatim from the hub (groups table, `vision`):

> "ESMG: 15 to 25 pretty well connected moderators and 25,000 members. Open worldwide — similar to the Entrepreneurial Networking Group on Facebook, but built around Dylan's leadership and his distinct approach to sales and marketing at mass scale. A place where people from third world countries can participate and engage honestly without being overly critical, and as useful as the Go High Level and marketing groups where people look for help with tech and services. ESMG is not tied to a single marketplace and members across countries can't necessarily do business together, so it is not about commerce per se — it is about value and community, while SFLBL, DFWBL, and MIBL run on both — the same value and community, plus actual local commerce through their trade-badge moderators."

- Membership question: "How are you going to add value to this community?" (1–2 sentences). Anti-bot screening method otherwise `[UNDECIDED]` (hub rule id 5 is a placeholder: "method to be decided").
- Global badges are **expert badges**, not regional trade badges. Mini-profile is open to everyone in ESMG — no gate.
- Country badges and a business-category identifier are kept in ESMG. `[NOT DISCUSSED]`: the country list, how country badges are displayed, and how they are verified.

### SFLBL — South Florida

- Positioned as "the Facebook group of Las Olas Boulevard" as a *feel* — a tight, walkable community feel across the three counties — with HONEST Marketing aiming to become South Florida's marketer and Las Olas Boulevard's marketer. Dylan corrected on 2026-12-02 that Las Olas is thematic, not the headline: putting it in the cover headline would alienate Miami and other markets outside Las Olas / Fort Lauderdale.
- About **48 larger markets** across the three counties. The 9 markets labelled on the locked SFLBL cover are: Palm Beach, Boca Raton, Fort Lauderdale, Las Olas, Hollywood, Miami, Brickell, Coral Gables, and Doral. Members pick one primary market plus 4–5 secondary markets. The full 48-market list was never written down in the workspaces — `[NOT DISCUSSED]` as a list. The SFLBL cover carries 9 labelled markets only, because Dylan said not to overload it with all 48 (it loses quality).
- Offline recruitment planned through the Chamber of Commerce, Toastmasters, downtown Las Olas, and Fort Lauderdale Beach content. No recruitment system was built.

### DFWBL — DFW

- A sprawling social hub bringing the region's massive geographic markets into a singular market — from as far west as Fort Worth to McKinney and the College Station area to the south.
- DFW has about the same population as the entire state of Michigan (Dylan's comparison).
- Cover: Dylan chose draft #2 (highway-network version); the fixed safe-zone version was made, but **lock-in is still outstanding** (`[UNDECIDED]`).

### MIBL — Michigan

- Michigan is Dylan's home state, where he spends the least time and will invest the least personally, but where he has about 1,000 people from his home-state network. Goal there: get as many people as possible signed up for the catalog and as many moderators as possible, so they have a place for commerce.
- Statewide hub, centred on Detroit, Ann Arbor, and sometimes Kalamazoo.

Source: `~/MEMORY.md` / Facebook Groups hub

## 2.2 Personas

### P1 — The Customer (member who buys)

- **Who:** anyone in a league who needs a service — e.g. needs a roofer, a videographer, an insurance agent. Customers are explicitly welcome in the regional leagues.
- **What they do:** join, post an intro, ask questions, comment, find a moderator by trade badge or a member by mini-profile (trade, markets, 5-image shop), buy.
- **What they need:** a directory they can trust (verified members, real businesses), a way to find who serves their market, and no spam.
- **What was decided for them:** mini-profiles are the discovery surface; moderators are the accountable person per trade badge; verification badge via live photo proves a real person.
- `[NOT DISCUSSED]`: reviews/ratings, payments, booking, or any transaction feature. The group is the meeting place; the transaction happens off-platform (see `04_LEAD_OWNERSHIP_AND_ROUTING.md`).

### P2 — The Business Owner (member who sells)

- **Who:** owners of small businesses in a league's markets — the core regional member.
- **What they do:** post offers (selling is welcome — see rule "Sell more than you're not selling"), build a streak, earn a badge, unlock a mini-profile at 1 week + 75 points, get listed in the business catalog.
- **What they need:** to be found (catalog + mini-profile), to be believed (verification badge), and to learn to sell and market the HONEST way (guides, sales process, Muse adaptation).
- **Dylan's promise to them:** he will market their businesses for them via the guides and by highlighting moderators' businesses.

### P3 — The Service Trades (contractor, builder, videographer, content creator, real estate)

- **Who:** the regional trade-badge categories. One moderator owns each trade badge per regional league, and it has to be their primary market.
- **Trade categories (regional leagues, 8 each):** Real Estate Agency / Brokerage, Videographer, Content Creator, P&C Insurance Agent, Life Insurance Agent, Health Insurance Agent, Contractor, Builder.
- **What they need:** to own their trade in their market — the badge means when a member needs that trade, there is a known, accountable person holding it, not a free-for-all of drive-by ads.
- `[NOT DISCUSSED]`: what happens when two tradespeople in the same market both want the badge (see `04_LEAD_OWNERSHIP_AND_ROUTING.md` §4.6).

### P4 — The Insurance Agent (P&C, life, health)

- **Who:** licensed insurance agents, one per line per regional league as moderator badge-holders. P&C Insurance Agent is a named moderator category in all three regional leagues.
- **What they do:** own the insurance badge in their market; own the insurance leads in that market (see `04_LEAD_OWNERSHIP_AND_ROUTING.md`); use the sales process and fact-finding questions adapted to insurance (the Hive reference is health insurance in DFW — but its fact-finding questions are still the painting-company version copied over, and the insurance version still needs to be written).
- **Connection to Dylan's other work:** Dylan sells P&C insurance for Farmers Insurance in Michigan and researches lead vendors (QuoteWizard, SmartFinancial). That work is separate from PowerBase; the leagues are the distribution and trust layer, not the insurance product. See `13_BUSINESS_MODEL_AND_ROADMAP.md` §13.7.

### P5 — The Moderator

- **Who:** handpicked by Dylan. Admins are handpicked and never marketed; only moderators are recruited. Moderators must have their primary place of business in the league's market and own that badge/location.
- **What they do:** hold a trade or expert badge; grow the group; review membership answers; check week-one scores; spot-check logged activity; assemble the weekly recap; verify mini-profile unlocks and photo validation; get a banner ad in the Mod catalog (one per moderator: social tags, website, brief bio) and an outbound link on their profile.
- **What they get:** the badge, the banner ad, the outbound link, their own guide in the group (each admin also has their own guide as an incentive), and Dylan marketing their business.
- **Capacity warning (from the anticipated-bugs review):** moderator capacity is the real system limit. Every system (joins, onboarding, week-one checks, spot-checks, recaps) needs moderator minutes every day, including weekends and the launch push. Cost each system in moderator minutes per 100 new members before launch; if the minutes do not exist, simplify the system. `[NOT DISCUSSED]`: who the moderators are — all 29 slots are open/unfilled in the hub.

### P6 — The Admin (Dylan and Lexi Mead)

- **Who:** Dylan Mead and his wife Lexi Mead, both admins of all four leagues.
- **What they do:** create the groups (only they can, in Facebook), set name/privacy/membership questions/cover/rules in Facebook, approve members and posts, handle spam, make the final call on removals and warnings, and run the hub.
- Lexi was building the actual Facebook groups on her side; Muse could not see them in the recorded work. Whether the four Facebook groups exist yet as live Facebook groups is `[NOT DISCUSSED]` in the export record — the hub was built ahead of them. See `12_TECHNICAL_BUILD_STATE.md` §12.7.

### P7 — Dylan as Super Admin

- **Who:** Dylan Mead, founder. Super admin of PowerBase.
- **What only he does:** sets the vision and the rules; handpicks admins and moderators; decides the scoring system, the week-one bands, and the brand rules; writes (by dictation) the sales process and guide copy; markets members' businesses; owns the HONEST Marketing brand and the e-books.
- **What he does not do:** he does not build the software (Muse built the hub; Nafew builds the app), and he does not do the daily moderation alone — that is the moderators' job, with Lexi as co-admin.
- **Role split, Dylan's words (2026-12-02):** Dylan is the vision, copy, and sales/marketing teacher; Muse is "master of groups" — implementing the software stack on top of the groups, not the creative language.

## 2.3 League relationship diagram

```mermaid
flowchart TD
    PB["PowerBase\nOne community — private\n(commerce community)"] --> ESMG["ESMG — global\n25,000 members target\n15–25 moderators\nValue + community\nNOT commerce per se"]
    PB --> SFLBL["SFLBL — South Florida\nPalm Beach / Broward / Miami-Dade\n~48 markets\nValue + community + local commerce"]
    PB --> DFWBL["DFWBL — DFW\nFort Worth → McKinney\n→ College Station area\nValue + community + local commerce"]
    PB --> MIBL["MIBL — Michigan\nStatewide\nDetroit / Ann Arbor / Kalamazoo\nValue + community + local commerce"]
    ESMG --> M1["Expert badges (5)\nMarketing / Sales / CRM /\nDigital Marketing / Website"]
    SFLBL --> T1["Trade badges (8)\nReal Estate, Videographer,\nContent Creator, P&C / Life /\nHealth Insurance, Contractor, Builder"]
    DFWBL --> T1
    MIBL --> T1
```

## 2.4 What was never personified

- `[NOT DISCUSSED]`: a persona for event/conference attendees (events were mentioned by Dylan in the export request but never designed); a persona for buyers browsing a storefront (storefront pages were described for regional guides but never built); a persona for the newsletter reader (newsletter exists only as a Messenger-collected email, no content plan).
- `[NOT DISCUSSED]`: age, language, or accessibility needs of any persona. ESMG is open worldwide including third-world countries, and the anticipated-bugs review notes the membership question will filter for writing skill rather than value — genuine contributors who write poorly or in a second language may fail it. No decision was made on this.

---
Source: Facebook Groups hub / groups table / guide steps / mod_slots / `~/MEMORY.md` / `~/workspace/goals/facebook-groups-creation/files/facebook-groups-anticipated-bugs/facebook-groups-anticipated-bugs.md`
