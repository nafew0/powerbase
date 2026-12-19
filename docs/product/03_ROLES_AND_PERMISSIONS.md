# 03 — Roles and Permissions: PowerBase

> **What this file is:** every role, how it is gained and lost, what each role can do, and the "owning a space/audience" rules. Exact wording is quoted where Dylan or the hub states it.

## 3.1 Roles

| Role | Who | Count |
|---|---|---|
| Super admin | Dylan Mead | 1 |
| Admin | Dylan Mead and Lexi Mead | 2 (both, all four leagues) |
| Moderator | Handpicked by Dylan; holds one badge | 15–25 in ESMG; 8 trade slots per regional league (29 slots total in hub, all open) |
| Member / user | Anyone admitted to a league | Target 25,000 in ESMG; first 1,000 per league |
| Fast-tracked contact | Person from Dylan's existing network who accepts his invitation | `[UNDECIDED]`: whether they are a separate role or just members with a catalog fast-track (see §3.5) |

Source: Facebook Groups hub / groups table / mod_slots / `~/MEMORY.md`

## 3.2 How each role is gained and lost

### Super admin — Dylan Mead
- **Gained:** founder. Not a role anyone applies for.
- **Lost:** `[NOT DISCUSSED]` — no succession, transfer, or removal process was ever discussed.

### Admin — Dylan and Lexi Mead
- **Gained:** Dylan and Lexi create the groups in Facebook and are both admins of all four. Admins are handpicked by Dylan and never marketed.
- **Lost:** `[NOT DISCUSSED]` — no admin removal process.
- **Note:** Muse cannot create the groups, and cannot set a group's name, privacy, membership questions, cover, or rules through its Facebook connection. Only Dylan and Lexi can do those things in Facebook.

### Moderator
- **Gained:** by application + approval. Flow (built in hub):
  1. Member opens the "Apply to moderate" tab and submits the Apply form: name, business name, primary market, bio, website, social tags, category (badge), and why they want the role. Stored in `mod_applications` with status `pending`.
  2. An admin reviews the application in the hub.
  3. Approving it fills the matching `mod_slots` row (category, person, business, bio, website, social tags) and **automatically creates the moderator's banner ad** in the Mod catalog from the form fields.
  4. The moderator gets: the badge, a banner ad (one per moderator), an outbound link on their profile, and their own guide in the group.
- **Requirements (decided):** regional moderators must have their primary place of business in that market and own that badge/location. ESMG moderators hold expert badges (no market requirement stated).
- **Lost:** `[NOT DISCUSSED]` — no moderator removal, demotion, term limit, or inactivity rule was ever decided. Bug 22 in the register ("Moderator coverage is uneven — markets and groups with no active mod quietly decay") is open with no handling decided.
- **Slots (hub `mod_slots`, all status `open`, no person assigned):**
  - ESMG (5 expert badges): Marketing Expert, Sales Expert, CRM Expert, Digital Marketing Expert, Website Expert.
  - SFLBL / DFWBL / MIBL (8 trade categories each): Real Estate Agency / Brokerage, Videographer, Content Creator, P&C Insurance Agent, Life Insurance Agent, Health Insurance Agent, Contractor, Builder.

### Member / user
- **Gained:** request to join → membership-question review (ESMG) or invitation (fast-track) → approval by a human → Messenger onboarding → pinned intro post (step 1) → own intro post within 7 days.
- **Lost:** removal after the week-one check at 0 points; removal for rule-breaking (spam, rage-baiting, fake account). Removal is always a human action inside Facebook — the hub can only flag. `[NOT DISCUSSED]`: any appeal or re-join process after removal; the anticipated-bugs review notes removal is irreversible in practice because removed members rarely reapply.
- **Week-one rule (verbatim, hub rule id 4):** "Step one for new members is responding to the pinned intro post: every time a new batch of people comes in, they all engage there. New members must also post their own intro post within their first 7 days. We run a regular welcome post — daily, every other day, or weekly depending on pacing and how many people are joining — that tags all new members. If you are tagged in the welcome post, you must engage with it (comment, react, and say hello). Dylan engages with the welcome post too, so it's a real first conversation, not a formality."

## 3.3 Permission matrix

"Hub" = the hub website (Muse space). "Facebook" = the Facebook group itself. "App" = the PowerBase app Nafew will build — permissions there are `[NOT DISCUSSED]` unless the hub already implements them.

| Capability | Super admin (Dylan) | Admin (Lexi) | Moderator | Member |
|---|---|---|---|---|
| Create the Facebook groups; set name, privacy, questions, cover, rules in Facebook | Yes | Yes | No | No |
| Change hub content (rules, guide steps, sample posts, library) | Yes | Yes (hub has no per-role login — see note below) | No | No |
| Approve / decline membership requests | Yes | Yes | `[UNDECIDED]`: moderators were expected to review joins, but who exactly reviews was never assigned | No |
| Judge membership-question answers | Yes | Yes | `[UNDECIDED]` — see above | No |
| Approve / decline moderator applications | Yes | Yes | No | No |
| Remove a member from a Facebook group | Yes (human action in Facebook) | Yes (human action in Facebook) | No — moderators flag; removal is admin/human in Facebook `[UNDECIDED]` whether moderators may remove | No |
| Warn a member (10–25 points) | Yes | Yes | `[UNDECIDED]` | No |
| Verify mini-profile unlock (1 week + 75 pts) | Yes | Yes | `[UNDECIDED]` | No |
| Validate verification photo | Yes | Yes | `[UNDECIDED]` | No |
| Spot-check logged activity vs public group | Yes | Yes | Yes (moderators do spot-checks) | No |
| Edit leaderboard / points | Yes (hub actions exist) | Yes | No | No — members log their own activity only |
| Generate / edit weekly recap | Yes | Yes | Yes (recap owner per group — `[UNDECIDED]` who) | No |
| Post in the group | Yes | Yes | Yes | Yes |
| Comment / react in the group | Yes | Yes | Yes | Yes |
| Outbound link on profile (link out of the group) | Yes | Yes | **Yes — moderators only** | **No** — regular members' social links stay inside the group |
| Social links on profile | Yes | Yes | Yes | Yes |
| Mini-profile (regional leagues) | Yes | Yes | Yes (after 1 week + 75 pts, same gate) | Yes — only after 1 week + 75 points |
| Mini-profile (ESMG) | Yes | Yes | Yes | Yes — open to everyone, no gate |
| Banner ad in Mod catalog | Yes | Yes | Yes — one per moderator, auto-created on approval | No |
| Apply to moderate | — | — | — | Yes |
| Own Muse adaptation of guides | Yes | Yes | Yes | Yes (optional, member-owned) |
| See other members' points / dashboard | Hub shows the leaderboard to everyone; a member's personal dashboard is private to them | Same | Same | Leaderboard only; own dashboard only |
| Access the hub admin actions | Yes | Yes | No | No |

**Critical note — the hub has no roles or login.** The hub as built (`~/workspace/ts-spaces/facebook-groups/`) is a single-workspace Muse space with 57 server actions and no authentication, no per-user accounts, and no role enforcement in code. "My Dashboard", "my_activity", "my_profiles", and "my_checklist" are single-user tables (one row per group) for the workspace owner — not per-member accounts. In the PowerBase app, roles and permissions must be implemented as a real auth + authorization layer; the hub's tables are the data model to start from, not a permission system. See `08_DATA_MODEL.md` §8.6 and `12_TECHNICAL_BUILD_STATE.md` §12.4.

Source: Facebook Groups hub / `server/src/actions.ts` (57 actions) / guide steps 77–79 / `~/MEMORY.md`

## 3.4 "Owning a space / audience" rules

Decided, verbatim from the regional welcome guide (step "Community AND local business — how this league works"):

> "One moderator owns each trade badge, and it has to be their primary market: they own the badge and the location, and they help grow the group. That structure means when a member needs a roofer, a videographer, an insurance agent, there's a known, accountable person holding that badge — not a free-for-all of drive-by ads."

Rules as built:

1. **One badge, one owner, per league.** Each trade category has exactly one moderator slot per regional league; each expert badge has exactly one slot in ESMG.
2. **Primary market is the owner condition.** A regional moderator must have their primary place of business in that market. Members based elsewhere can still join and do business there as a secondary market, and customers are welcome.
3. **The owner grows the group.** Owning a badge carries the job of helping grow the group — it is not a passive listing.
4. **The owner is the accountable person for that trade.** When a member needs that trade, the badge-holder is who they go to.
5. **The owner gets the outbound link.** Only moderators get a link that takes people out of the group. Regular members' social links stay inside the group.
6. **The owner gets a banner ad.** One banner ad per moderator in the Mod catalog, auto-created from the application form on approval.
7. **The owner gets their own guide.** Each admin also has their own guide in the group, as an incentive for admins, since the guides are among the most influential documents in the group. `[NOT DISCUSSED]`: whether moderators (not just admins) get their own guide — the memory note says "each admin", the hub has one combined library guide only.
8. **ESMG expert badges work the same way, without a market.** One owner per expert badge; no primary-market requirement was stated for ESMG.

`[NOT DISCUSSED]`: what happens to a badge when its owner goes inactive, leaves, or is removed; whether a badge can be shared, transferred, or inherited; whether an owner can hold badges in more than one league; whether a non-moderator member can ever "own" a lead category without the badge. See `14_OPEN_QUESTIONS.md` Q14–Q18 and `04_LEAD_OWNERSHIP_AND_ROUTING.md` §4.6.

## 3.5 Approval and verification process

### Membership approval (ESMG)
- **Question:** "How are you going to add value to this community?" Answer must be 1 to 2 sentences.
- **What counts as a good answer (decided):** 1–2 sentences showing real intent and something to work with — not just "I'm here to sell" or "I'm curious".
- **Who judges:** a human (moderator/admin) reads every answer at acceptance time. No automation judges intent. A multiple-choice version was discussed as a faster screen, but `[UNDECIDED]`: free-text vs multiple-choice vs both. Known risks if multiple-choice is used: it can be gamed instantly (pick the most acceptable option), real intent is usually multiple, options may omit the real answer, and a "just looking around" option becomes a self-fulfilling removal track.
- **Anti-bot screening:** hub rule id 5 is a placeholder — "Placeholder — Dylan hasn't picked the exact screening method yet. This group is open to anybody worldwide, but joining will include a screening step that eliminates bots before they get in. The exact method (the specific question, check, or threshold) is still to be chosen." `[UNDECIDED]`.
- **Regional leagues:** no membership question was specified for SFLBL, DFWBL, or MIBL. `[NOT DISCUSSED]`.

### Fast-track approval (Dylan's existing network)
- **Rule (verbatim, hub rule id 8):** "Dylan already has an existing network in South Florida, in DFW, and in Michigan — real people and real businesses from before these groups existed. Hey — if you know Dylan, if you're his friend from before all this, accept his invitation: it fast tracks you into our business catalog, so your business is listed and findable here from day one. You don't have to be a moderator to take it — even if you never want to moderate, accept the invitation and get fast-tracked into the catalog."
- **Mechanism:** a quick form with a button in the welcome guide/intro so they can get listed as soon as possible. `[NOT DISCUSSED]`: whether that form was ever built (no fast-track form exists in the hub's 57 actions).
- `[UNDECIDED]`: whether invited/fast-tracked contacts are subject to the same week-one rule. Strict enforcement at launch scale would remove a large share of people Dylan personally recruited. The anticipated-bugs review says: decide before launch and write it down — an unwritten exception becomes favouritism.

### Verification badge (photo validation)
Verbatim from guide step "Get verified — the verification badge" (id 79):

1. "Reach the gate first — verification waits behind the same gate as the mini-profile itself: a full week in the group AND 75 points. There's no applying early; the week and the points come first."
2. "When you're eligible, submit your photo — taken right there, live, at the moment you submit it. Not an old photo from your camera roll, not your best headshot from three years ago: a live photo, taken on the spot."
3. "The photo is validated — checked as the real, live person submitting it."
4. "If it validates, the verification badge goes on your profile, where every member in the group can see it."

`[NOT DISCUSSED]`: who validates the photo, what "validated" checks (face match to Facebook profile? liveness?), how long validation takes, and what happens on failure. The hub has a `verified` integer field on profiles but no photo-validation action or workflow. Bug 20 ("Photo validation is a trust promise the team has to keep consistently") is open.

## 3.6 Role hierarchy (diagram)

```mermaid
flowchart TD
    SA["Super admin — Dylan Mead\nFounder: vision, rules, brand,\nscoring, handpicks admins/mods"]
    AD["Admin — Dylan + Lexi Mead\nCreate groups in Facebook\nSet name/privacy/questions/cover/rules\nApprove members, posts, mods\nFinal call on removals/warnings"]
    MOD["Moderator — badge owner\n1 per trade badge (regional)\n1 per expert badge (ESMG)\nPrimary market = their market\nGrow group, review, spot-check\nBanner ad + outbound link"]
    MEM["Member / user\nJoin → intro in 7 days → points\nChecklist → Level 2 → mini-profile\n(regional: 1 week + 75 pts)"]
    FTC["Fast-tracked contact\nDylan's existing network\nAccept invite → catalog day 1\nWeek-one rule: UNDECIDED"]
    SA --> AD
    AD --> MOD
    AD --> MEM
    AD --> FTC
    MOD --> MEM
```

## 3.7 Onboarding / approval flowchart (diagram)

```mermaid
flowchart TD
    J["Join request / invitation"] --> Q{"League?"}
    Q -->|ESMG| MQ["Answer: 'How are you going to\nadd value to this community?'\n1–2 sentences"]
    Q -->|Regional| RQ["Membership question\n[NOT DISCUSSED]"]
    MQ --> H["Human review\n(moderator/admin reads answer)"]
    RQ --> H
    H -->|Decline| D["Not admitted"]
    H -->|Approve| M["Messenger onboarding\n(email → newsletter + free trade secret)"]
    M --> P1["Step 1: respond to pinned intro post"]
    P1 --> P2["Post own intro within 7 days"]
    P2 --> C["Work Welcome checklist\n(20 steps ESMG / 23 regional)"]
    C --> W{"Week-one check"}
    W -->|0 pts| RM["Removed (human, in Facebook)"]
    W -->|10–25 pts| WN["Warning"]
    W -->|~50 pts| B["Badge earned"]
    B --> L2["Level 2 unlocked"]
```

---
Source: Facebook Groups hub / rules table / guide steps 60/66/72/77/78/79 / mod_slots / mod_applications / `server/src/actions.ts` / `~/MEMORY.md` / Group Bugs register / `facebook-groups-anticipated-bugs.md`
