# 04 — Lead Ownership and Routing: PowerBase

> **What this file is:** how a lead (a customer need) finds its owner in PowerBase, and what happens at the edges. Honest scope note: **no lead-routing system was ever built.** What exists is a set of ownership rules (one badge, one owner), a directory (mini-profiles + Mod catalog), and Dylan's stated intent. Everything that is a designed mechanism is quoted; everything else is marked `[NOT DISCUSSED]` and listed in `14_OPEN_QUESTIONS.md`.

## 4.1 What a "lead" is in PowerBase

`[NOT DISCUSSED]` as a defined object. No lead form, lead record, lead status, or lead assignment exists in the hub database (there is no `leads` table; see `08_DATA_MODEL.md`). In practice, a "lead" in the Dec 1–7 work means one of:

- A member posting that they need a service (e.g. "need a roofer", "need a videographer", "need an insurance agent") — a post or comment in the group.
- A customer finding a member through the business catalog / mini-profile and contacting them.
- Dylan referring someone he meets to a member's business.

No record of any of these is captured by the hub as a lead. The hub captures posts/comments only as *points* (via member logging), not as leads.

## 4.2 Creation

| Step | Decided? | Detail |
|---|---|---|
| Customer states a need in the group (post/comment) | Yes, as normal group activity | Posts and comments are the feed; no lead form exists |
| Customer finds a business in the catalog / mini-profile | Yes, as discovery | Catalog = fast-track listings + mini-profiles; Mod catalog = moderator banners |
| Dylan refers a person to a member | Yes, as intent | Dylan's USP is marketing members' businesses; no referral record or tracking exists |
| Lead form / intake form in the app | `[NOT DISCUSSED]` | No form, no fields, no routing rule for form leads |
| Lead imported from elsewhere (e.g. QuoteWizard / SmartFinancial) | `[NOT DISCUSSED]` | QuoteWizard/SmartFinancial are Dylan's own insurance lead vendors, not a PowerBase lead source; no integration was discussed |

## 4.3 Category + market matching (the decided rule)

The matching rule is the badge-ownership rule (see `03_ROLES_AND_PERMISSIONS.md` §3.4):

1. **Category = the trade badge.** Regional leagues have 8 trade categories: Real Estate Agency / Brokerage, Videographer, Content Creator, P&C Insurance Agent, Life Insurance Agent, Health Insurance Agent, Contractor, Builder. ESMG has 5 expert badges (Marketing, Sales, CRM, Digital Marketing, Website) — these are expertise badges, not lead categories.
2. **Market = the moderator's primary market.** One moderator owns each trade badge, and it has to be their primary market: they own the badge and the location.
3. **Match:** a customer need in category X in market Y goes to the moderator who owns badge X with primary market Y.
4. **Secondary markets:** members (including moderators) can do business in secondary markets — members pick one primary market plus 4–5 secondary markets on their mini-profile. A moderator whose secondary market matches may also serve the lead. `[UNDECIDED]`: whether a secondary-market holder or the primary-market badge owner gets priority when both could serve it.
5. **Customers welcome:** customers (non-sellers) are welcome in the regional leagues and may post needs.

Verbatim from the regional guide (step "Community AND local business"):

> "That structure means when a member needs a roofer, a videographer, an insurance agent, there's a known, accountable person holding that badge — not a free-for-all of drive-by ads."

## 4.4 Assignment and pass-down

Dylan's stated rule (export request, 2026-12-12):

> An insurance agent owns the insurance leads in his market; leads outside an admin's market get routed down through moderators.

As built, the "routing" is social, not systematic:

| Situation | What happens (decided) |
|---|---|
| Lead in a moderator's category + primary market | Goes to that moderator (the badge owner) — by member referral, tag, or direct contact. No automated assignment exists. |
| Lead outside an admin's market | Routed down through moderators — i.e. passed to the moderator who owns that category in that market. No routing table, queue, or handoff record exists. |
| Lead in a category with no moderator yet | `[NOT DISCUSSED]` — all 29 moderator slots are open; no fallback owner was named. |
| Lead in a market with no coverage | `[NOT DISCUSSED]` |
| Lead claimed by two members | `[NOT DISCUSSED]` — no claim, lock, or first-come rule. |
| Lead goes stale / unanswered | `[NOT DISCUSSED]` — no SLA, no re-assignment, no expiry. |
| Lead quality / qualification | `[NOT DISCUSSED]` — no qualification step, no handoff criteria. The sales process (fact-finding) is the member's own job once they have the lead. |

## 4.5 The directory as the routing surface

Because there is no lead-assignment system, the **directory is the routing mechanism**:

- **Members tab (hub):** member mini-profiles — display name, business, headline, bio, coverage area, trade category, primary market, secondary markets, contact info, link, avatar, up to 5 images, verified flag. Searchable by name/trade/place (hub empty state: "No bios match that search — try a name, a trade like "insurance", or a place like "Texas"").
- **Mod catalog (hub):** one banner ad per moderator — name, business, badge, bio, website, social tags. Auto-created when a moderator application is approved.
- **Business catalog (fast-track):** Dylan's existing network, listed from day one on accepting his invitation. `[NOT DISCUSSED]`: the catalog's data model — in the hub it is the same `member_profiles` table; no separate catalog table exists.
- **Storefronts:** each regional guide was to get a dedicated storefront page with templates for members to bring their store, products, and services into the group, plus a beginner appendix (migrating a CSV, creating a shop front, getting reviews). **Not built.** `[NOT DISCUSSED]` as a build spec beyond that sentence.

## 4.6 Edge cases

| Edge case | Status | Notes |
|---|---|---|
| Two admins/moderators, same market + same category | `[NOT DISCUSSED]` | Rule says one moderator owns each trade badge per league, so this should not happen — but no conflict rule exists for when it does (e.g. two applicants, or an admin who also holds a trade badge). |
| No owner for a category/market | `[NOT DISCUSSED]` | All slots open; no interim owner, no waitlist, no "unclaimed leads" pool. |
| Member leaves / moderator leaves | `[NOT DISCUSSED]` | No handover rule; their mini-profile and catalog listing removal process was never specified. |
| Lead outside all three regional markets | `[NOT DISCUSSED]` | ESMG is global but "not about commerce per se"; no rule for where a non-regional commercial lead goes. |
| Lead in ESMG (global, no market) | `[NOT DISCUSSED]` | Expert badges are not lead categories; no ESMG lead rule exists. |
| Member misrepresents category/market | `[NOT DISCUSSED]` | Moderators spot-check; no verification of trade claims beyond photo validation of identity. |
| Lead disputes (two members, one customer) | `[NOT DISCUSSED]` | No dispute process. |
| Dylan's own leads (insurance) | Partially discussed | Dylan sells P&C insurance for Farmers in Michigan; his leads come from his own activity and vendors (QuoteWizard/SmartFinancial), not from PowerBase routing. Whether Dylan's insurance leads ever flow through the leagues is `[NOT DISCUSSED]`. |

## 4.7 Lead routing flowchart (diagram)

```mermaid
flowchart TD
    L["Customer need appears\n(post, comment, catalog search,\nDylan referral)"] --> C{"Category known?\n(trade badge)"}
    C -->|No| U1["[NOT DISCUSSED]\nNo lead form, no intake,\nno uncategorised queue"]
    C -->|Yes| M{"Market known?"}
    M -->|No| U2["[NOT DISCUSSED]\nNo rule for market-less leads"]
    M -->|Yes| O{"Badge owner exists\nfor category + primary market?"}
    O -->|No| U3["[NOT DISCUSSED]\nAll 29 slots open;\nno fallback owner named"]
    O -->|Yes| A["Lead goes to badge owner\n(the accountable person)\nvia tag / referral / direct contact\n— human routing, no automation"]
    A --> S{"Owner serves it?"}
    S -->|Yes, in primary market| D1["Owner handles it\n(sales process is theirs)"]
    S -->|Secondary market only| D2["[UNDECIDED]\nSecondary holder vs\nprimary owner priority"]
    S -->|Outside owner's market| P["Routed down through moderators\nto the owner in that market\n— no routing table exists"]
    P --> D1
```

## 4.8 What Nafew needs to decide with Dylan (summary)

These are in `14_OPEN_QUESTIONS.md` (Q12–Q18). The short list: define a lead object; decide whether leads are a form, a post type, or a referral record; decide assignment (automatic vs human), priority (primary vs secondary market), fallback when no owner exists, handover when an owner leaves, and whether Dylan's own insurance leads flow through the system at all. **None of this can be built from the export alone** — it needs Dylan's decisions first.

---
Source: PowerBase export request (Dylan, 2026-12-12) / Facebook Groups hub / guide step "Community AND local business" (ids 60/66/72) / mod_slots / member_profiles / `~/MEMORY.md`
