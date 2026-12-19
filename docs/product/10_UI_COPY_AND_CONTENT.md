# 10 — UI Copy and Content: PowerBase

> **What this file is:** all UI text as written — rules, button labels, empty states, onboarding messages, badge names. Exact wording is quoted; nothing is paraphrased where the hub states it. **Coverage note:** labels below are taken from the live hub database and the client source spots read for this export. A full string extraction of `client/src/App.tsx` was not done; if Nafew needs every button label, run a string pass over that file — see `16_EXPORT_CHECKLIST.md`.

## 10.1 Welcome opening (approved, verbatim)

Dylan approved this opening for the global group (ESMG). It is also seeded as the first step of the ESMG welcome guide (guide step id 17 — full text in `06_GAMIFICATION_RULES.md` §6.6, Step 1). The short form used in the hub client:

> "Welcome to ESMG — the Entrepreneurial Sales and Marketing Group. You're not here just to learn marketing or just to join another group. You're here because you're hungry and you want to dominate sales and marketing — and with the HONEST Sales and Marketing approach behind you, you'll learn and actually start dominating the real HONEST way. Whatever you are — entrepreneur, business owner, future entrepreneur — marketing is what solves your problem."

The approved ending, Dylan's words: **"marketing is what solves your problem"**, followed by learning and actually starting "dominating the real HONEST way".

## 10.2 Rules (verbatim, live hub)

### Shared rules (all four leagues)

**1. Be real and be honest**

> "Make every post unique to this group. No sharing from your other social media without a caption — every post needs a real caption written for this group. Don't just drop a promo or a Marketplace listing in here. If you share a listing, add something unique and specific for the people in this group. Posts are moderated so the group stays useful, not spammy."

**2. Be kind and respectful — no rage baiting**

> "Be kind and respectful to other members. No rage baiting just for the sake of rage baiting or stirring people up."

**3. New-member minimum activity: intro in 7 days + welcome post**

> "Step one for new members is responding to the pinned intro post: every time a new batch of people comes in, they all engage there. New members must also post their own intro post within their first 7 days. We run a regular welcome post — daily, every other day, or weekly depending on pacing and how many people are joining — that tags all new members. If you are tagged in the welcome post, you must engage with it (comment, react, and say hello). Dylan engages with the welcome post too, so it's a real first conversation, not a formality."

**4. Engagement score — how points work and the week-one check**

> (Full text in `06_GAMIFICATION_RULES.md` §6.1.)

**5. Already know Dylan? Accept the invitation — fast track into the business catalog**

> "Dylan already has an existing network in South Florida, in DFW, and in Michigan — real people and real businesses from before these groups existed. Hey — if you know Dylan, if you're his friend from before all this, accept his invitation: it fast tracks you into our business catalog, so your business is listed and findable here from day one. You don't have to be a moderator to take it — even if you never want to moderate, accept the invitation and get fast-tracked into the catalog."

**6. Sell more than you're not selling** — ⚠️ **PENDING Dylan's explicit confirm / revise / remove.** Wording came from tentative "I was thinking" language; do not expand it or build sample promos around it until he confirms.

> "Sell more than you're not selling. Selling creates an economy — valuable people sell constantly, and this group will not stop members from feeding their families. Make your offers, pitch your work, and close deals here: selling is welcome in this group, not something to hide."

### ESMG-only rules

**7. Anti-bot screening — method to be decided**

> "Placeholder — Dylan hasn't picked the exact screening method yet. This group is open to anybody worldwide, but joining will include a screening step that eliminates bots before they get in. The exact method (the specific question, check, or threshold) is still to be chosen — fill it in here once Dylan decides it. Don't guess a question or threshold."

**8. Membership question: How are you going to add value to this community?**

> "When you request to join, answer this membership question: "How are you going to add value to this community?" Your answer must be 1 to 2 sentences — at least 1 sentence, and no more than 2."

## 10.3 Tab and section labels (verbatim from hub client)

- Overview · Welcome checklist · My Dashboard · Rules · Guide · Sample engagement · Leaderboard · Members · Guides library · Weekly recap · Expert badges (ESMG) / Moderators (regional) · Mod catalog · Apply to moderate (shows "Apply (N pending)" when applications are pending)
- "Log my activity" (dashboard action)
- "No bios match that search — try a name, a trade like "insurance", or a place like "Texas"." (Members empty state)
- "Leaderboard: no tallies yet — the running tally lives in the Leaderboard tab, and the first week's top five will be named in the weekly post." (Leaderboard empty state)
- "No bio yet — add it in the Expert badges / Moderators tab." (Mod catalog empty bio)
- "One banner ad per moderator, filled from their Apply form. Approving a moderator application automatically creates their banner here from the form fields — name, business, badge, bio, website, and social tags. Edit a banner in the Expert badges / Moderators tab."
- "Room is being left above Gold for a prestige layer — ranks for members who invite and engage at a whole other level and accumulate thousands of points. It's planned, not built: no prestige tiers or thresholds have been set, and Gold / Silver / Bronze stay as they are until they are."

## 10.4 Points, badges, and level names (verbatim)

- **Points rows (hub client `POINTS_ROWS` — ⚠️ OLD SCORING, Bug 42):** "Engaging / a like on a post — 1 point" · "Commenting on a post — 3 points" · "Making a post — 5 points" · "Your very first comment — 5 points" · "Every 100 people you invite — 10 points". **Do not ship these values.** Final values are in `06_GAMIFICATION_RULES.md` §6.1.
- **Point opportunities (hub client `POINT_OPPORTUNITIES` — ⚠️ OLD SCORING, Bug 42):** "Engage with the pinned intro post & the welcome post when your batch is tagged — 1 per like · 3 per comment" · "Your very first comment (day one) — 5 points" · "Comment on other members' posts — help, answer, encourage — 3 points each" · "Like & engage as you read, all day — 1 point each" · "Make your own post — intro, question, win, or lesson — 5 points" · "Post again tomorrow to grow the streak (day 2, day 3…) — 6, 7, 8, 9… points" · "Invite quality people to join — 10 per 100 invited".
- **Badge levels:** Gold — "the top. The #1 member on the leaderboard: the weekly winner". Silver — "the middle. Ranks #2 to #5". Bronze — "the larger pool. Every other member who hit the ~50-point target".
- **Target:** `TARGET_POINTS = 50` (hub client constant). Week-one target is "around 50 points".
- **Levels:** Level 1 (Welcome checklist — "proof"); Level 2 ("Growing in the group" — "growth"). No Level 3+ names exist.
- **Streak language:** "like Snapchat streaks" (used throughout the guides). Daily post values: "5, then 6, then 7, 8, 9 — 5 plus the streak day, climbing with no cap."

## 10.5 Onboarding messages

- **Membership question (ESMG):** "How are you going to add value to this community?"
- **Messenger onboarding:** no fixed script exists in the hub. The guide describes it: after joining, the member watches Messenger for a message, opens it, and replies with their email address — "That reply is the whole sign-up: no forms, no landing pages, no funnel." The reply gets them the newsletter and a free trade secret. The actual message text was never written down — `[NOT DISCUSSED]`.
- **First step (identical in Messenger, pinned post, and guide):** "respond to the pinned intro post. Everything else is step two and later, in a fixed order."
- **Pinned intro post:** the post text itself lives in Facebook, not in the hub — `[NOT DISCUSSED]` as copy. The guide tells the member what to say: "say hello, give your name, say where you're based and what you do — briefly."

## 10.6 Weekly recap copy (verbatim, hub drafts)

Recap body template (all four groups, week of November 30, 2026 — placeholder drafts, not posted):

> "🎉 [LEAGUE] — Week of November 30, 2026 recap!
>
> What a week. Here's where the group stands:
>
> 👥 Membership is growing — the running total lands here once it's recorded in the hub.
> 🏆 The leaderboard is wide open — the first tallies land this week, and the top spot is there for the taking.
> 👤 Member mini-profiles live in the Members tab — that's where members find each other and do business.
>
> ⚡ This week's challenges:
> • Top-five challenge: check the leaderboard and make a run at the weekly top five — Gold is #1, Silver is #2–#5, and the winners get named.
> • Streak challenge: post every day this week — day 1 is 5 points, and every day after is worth one more (6, 7, 8, 9…). Miss a day and it resets to 5.
> • Comment challenge: leave 10 real comments on other members' posts this week — 3 points each, and real help beats small talk.
>
> Show up, add value, protect your streak. See you in the comments."

## 10.7 Sample engagement templates (titles + purposes, verbatim)

Same 13 in every league (52 rows total). Bodies are placeholders — Dylan writes the copy himself. Example body (Education post, id 1, verbatim from the hub): "[Template — Dylan writes the copy]

Structure:
• Hook: [the problem or the result, one line]
• The lesson: [3 short points]
• Proof: [a real example or story]
• Close: [one question for the comments]"

| Template | Purpose (verbatim) |
|---|---|
| Education post | Teach one useful thing — the education pillar |
| Lifestyle post | Show the life behind the business — the lifestyle pillar |
| Brand story post | Tell why your business exists — the brand story pillar |
| Life story post | Tell a personal story with a lesson — the life story pillar |
| Education carousel | Teach step by step, one slide at a time — the carousel pillar |
| Reel | Short video that teaches or shows — the reel pillar |
| Promo post | Make an offer clearly — the promo pillar |
| Meme post | Relatable humor members share — the meme pillar |
| Greeting post | Welcome and warm up the group — the greeting pillar |
| Sample comment | Show members what a real comment looks like — comments start conversations |
| Sample promo | The model promo — a clear offer, no hype |
| Cold email — template | First-touch outreach that gets replies — the cold email pillar |
| Sales script — template | A conversation outline for closing — the sales script pillar |

## 10.8 Profile form copy (hub placeholders)

- Bio placeholder: "Write it like you'd say it: I sell insurance — P&C, liability insurance. We cover small businesses in the state of Texas. We're a brokerage with access to these carriers…"
- These placeholders are **example text in the form**, not Dylan's copy. Treat as UI copy, not as a style guide.

## 10.9 Branding and voice rules (decided)

- **HONEST** is always ALL CAPS as a brand. **HNST** for handles. The ordinary word honest (meaning truthful) stays lowercase.
- Copyright on finished work: **© 2027 HONEST Marketing** (not Honest Media Group).
- Welcome guides use a **coaching tone**, one page per important piece, comprehensive and step-by-step — "explaining each piece in detail (app, pinning, points, badges, shop, bio) so a new member actually understands how the system works, rather than brushing over it."
- Dylan writes the creative copy himself — communication, sales, rhetoric, and copywriting are his strengths. Muse's role is master of groups and implementing the software stack, not doing the creative language.
- Dylan handles all graphics himself; Muse must not create anything off-brand. Exception: he explicitly asked Muse to create draft group cover photos (see `15_GLOSSARY.md` image list).

## 10.10 What has no copy yet

`[NOT DISCUSSED]`: the pinned intro post text; the Messenger onboarding message text; the welcome-post text; the weekly winner post text; the newsletter content; the free trade secret content; error messages for the claim form; the "report a missing activity" flow (does not exist); push-notification copy (no system); QR-code landing page copy (no page).

---
Source: Facebook Groups hub / rules table / guide_steps / sample_posts / weekly_recaps / `client/src/App.tsx` (tabs, constants, empty states, placeholders) / `~/MEMORY.md`
