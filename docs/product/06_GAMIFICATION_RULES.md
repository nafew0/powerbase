# 06 — Gamification Rules: PowerBase

> **What this file is:** the exact, final gamification rules. All checklist items are quoted **word for word** from the live hub database (`guide_steps`, read 2026-12-12). Where the hub contradicts itself, the contradiction is shown, not hidden.

## 6.1 Points table (FINAL — decided 2026-12-02, Bugs 38–41)

Verbatim from hub rule id 7, "Engagement score — how points work and the week-one check":

> "Every member has a score, and this is exactly how it works. Only activity a moderator can verify from public group activity counts as official points. Likes do NOT earn points — they can't be tallied reliably at scale. Invites do NOT earn points — Facebook doesn't say who invited whom. 3 points for commenting on a post. 5 points for making a post. 5 points for your very first comment. Daily posting streak: the first day you post you get 5 points, the next day 6, then 7, 8, 9 and so on — 5 plus the streak day. As soon as the streak drops, it goes back down to 5. Claim your points by 11:30pm with a screenshot of your own Activity Log for that day, submitted through the hub claim form. At midnight the hub tallies everything logged — if it isn't logged by midnight, it doesn't count that day. After one week: 0 points = out. 10 to 25 points = warning. Around 50 points = the target — that shows you are really engaging and growing, and hitting the target earns you a badge — Gold for the #1 weekly winner, Silver for the rest of the top five (#2–#5), and Bronze for every other badge earner, the larger pool. Your tally runs on a leaderboard in this hub, and at the end of each week a post names the top winner and the top five. Completing the first checklist unlocks a secondary checklist for growing in the group. We are strict on purpose: we want quality people in here, so bad or wasted attention gets removed."

| Action | Points (FINAL) |
|---|---|
| Comment on a post | 3 |
| Make a post | 5 (see streak rule below — a post on a streak day pays the streak rate instead) |
| Your very first comment | 5, once only |
| Daily posting streak | Day 1: 5, day 2: 6, day 3: 7, day 4: 8, day 5: 9 … (5 + streak day, no cap stated) |
| Like / engaging (a like on a post) | **0 — earns NO points** |
| Invite people | **0 — earns NO points** |

### 6.2 Streak formula

- **Formula (code, `logMyActivity`):** a post pays `5 + (consecutive post days immediately before today)`. First post ever (or after a break): 5. Second consecutive day: 6. Third: 7. A second post on the same day pays a flat 5 (it does not advance the streak).
- **Reset:** miss a day and the streak resets to 5.
- **Cap:** none stated anywhere. "Climbing with no cap" (guide step "The game").
- **Worked example (rule 7 / seed):** one post a day for a week pays 5+6+7+8+9+10+11 = 56 points from the streak alone.
- **⚠️ Contradiction in the hub (flag for Nafew/Dylan):** guide step "Plenty of ways to earn — your daily point menu" (ESMG id 24, same in all groups) says "your daily post on a 4-day streak (5 + 4 = 9)" and totals that day at 20 points. Under the rule-7 formula a 4th consecutive day pays **8**, not 9, and that day totals 19. The step's arithmetic (5 + streak day where the 4th day counts as 4) conflicts with the rule (day 1 = 5, day 2 = 6, day 3 = 7, day 4 = 8). One of the two must be corrected. See `14_OPEN_QUESTIONS.md` Q25.
- **⚠️ Timezone/grace undefined:** a "day" is not defined in any named time zone, and there is no grace rule (one missed day a month, moderator restore for a Facebook outage). The anticipated-bugs review flags this as the dispute members will argue about most. See `14_OPEN_QUESTIONS.md` Q26.

### 6.3 How points get counted

Verbatim from guide step "How the point system works — read this first" (ESMG id 18):

> "HOW POINTS GET COUNTED — claim them by 11:30pm. Open your own Activity Log (Profile > three dots > Activity Log > Interactions), screenshot today's comments and posts, and submit them through the hub claim form before 11:30pm. At midnight the hub tallies everything logged that day — points, streaks, badges, leaderboard. If it isn't logged by midnight, it doesn't count that day. No screenshot, no points. That rule is what keeps the system honest."

- **Claim window:** closes 11:30pm daily.
- **Tally:** midnight. Points, streaks, badges, leaderboard update at the midnight tally.
- **Unlogged activity scores zero that day.** No exceptions in the rules.
- **Proof:** Activity Log screenshots (Likes and reactions / Comments / Posts for that day). Posts and comments can be cross-checked against the public group feed. Invites cannot be claimed — Activity Log does not say who invited whom.
- **Full Facebook export is NOT the daily route:** it takes time to prepare, expires in 4 days, and contains private messages. Do not ask members to upload it daily.
- **⚠️ Built vs designed:** the hub's `logMyActivity` action takes typed input (kind, quantity, note, person name). It has **no screenshot upload, no screenshot reading, and no automatic proof check**. The screenshot-reading claim form is the decided design (Bug 40), not the built feature. See `12_TECHNICAL_BUILD_STATE.md` §12.4.

### 6.4 Week-one check

| Points after 1 week | Outcome |
|---|---|
| 0 | **Out** — removed (by a human moderator/admin inside Facebook; the hub only flags) |
| 1–9 | `[UNDECIDED]` — the ladder has a gap. The anticipated-bugs review: "is 8 points a warning or a removal risk?" No answer was decided. |
| 10–25 | **Warning** |
| 26–49 | `[UNDECIDED]` — the ladder has a gap. "Is 35 a pass, a nudge, or nothing?" No answer was decided. |
| Around 50 | **Target** — earns a badge |

- **Check timing:** "after one week". `[UNDECIDED]`: whether the check runs as a weekly cohort (everyone who joined in a defined week checked on the same day) or per-member on their day 7. The anticipated-bugs review recommends the cohort version; no decision was made.
- **Code already defines the missing bands (member-facing text does not):** the hub's `loadMyDashboard` maps 0 → `out_risk`, ≤25 → `warning`, <50 → `building`, ≥50 → `target`. So in code, 1–9 falls in warning and 26–49 is "building" — but the guide text and rule 7 name only 0 / 10–25 / ~50, and "building" is never explained to members (no action, no wording). What "building" means operationally — pass, nudge, or nothing — is still `[UNDECIDED]`. See `14_OPEN_QUESTIONS.md` Q30.
- **Before a 0-point removal:** a moderator must look at the member's actual Facebook activity in the group. 0 points usually means 0 *logged*, not 0 *done*. If there is activity, the fix is a logging lesson, not removal. (Anticipated-bugs review; not a written rule.)
- **Warnings/removals log:** `[NOT DISCUSSED]` as a built feature — no warning/removal record exists in the hub. The anticipated-bugs review says: log every warning and removal, with date and moderator, in the member record.
- **Fast-tracked contacts:** `[UNDECIDED]` whether they face the same week-one rule (see `03_ROLES_AND_PERMISSIONS.md` §3.5).

### 6.5 Badges and levels

Verbatim from guide step "Badge levels: Gold, Silver, and Bronze" (ESMG id 25):

> "Hit the target — around 50 points — and you earn a badge. Your badge level comes from where you stand on the leaderboard when the week closes, and the levels are a pyramid, deliberately — so each level actually means something:
>
> • Gold — the top. The #1 member on the leaderboard: the weekly winner, named first in the weekly post. There's only one Gold each week, and everybody in the group sees who holds it.
>
> • Silver — the middle. Ranks #2 to #5 on the leaderboard: the rest of the top five, also named in the weekly top winner / top five post. Four seats. Close to the top five is not the top five — the line is the line.
>
> • Bronze — the larger pool. Every other member who hit the ~50-point target and earned a badge that week, below the top five. Bronze is deliberately the biggest group: it means you hit the target — a real achievement most members won't reach — and it's the pool that next week's Silver and Gold climbers come from.
>
> How to think about the chase: 50 points gets you on the board with a badge — Bronze. From there it's not about the target anymore, it's about the tally: out-earn the people above you for Silver, out-earn everyone for Gold. And because the tally is a running one and the weekly post names names every single week, no level is safe and no level is out of reach. Keep your streak alive and keep earning, or someone passes you — that's not a warning, that's the game working as designed."

- **Leaderboard:** running tally (not a weekly reset), visible to everyone in the hub. Weekly post names the top winner and top five.
- **Other badges:** country badges, business-category badges, regional primary + secondary market badges, trade badges, verification badge — these are identity/market badges, not points badges. Where each is visible (Facebook vs dashboard vs mini-profile) was never specified per badge — see `14_OPEN_QUESTIONS.md` Q27.
- **Prestige layer:** planned, not built. "Room is being left above Gold for a prestige layer — ranks for members who invite and engage at a whole other level and accumulate thousands of points. It's planned, not built: no prestige tiers or thresholds have been set, and Gold / Silver / Bronze stay as they are until they are." Dylan said it is "not really important right now".

### 6.6 Checklists — WORD FOR WORD

The Welcome checklist **is** the welcome guide: the guide's pages, in order, are the checklist items. ESMG has 20 steps; each regional league has 23 steps. The shared steps have **identical bodies** in all four groups (verified by direct diff of the live database, 2026-12-12) — only the three regional-only steps differ, and the league name differs in the regional "Community AND local business" step. Full bodies below are the ESMG text as the canonical version, plus the three regional-only steps verbatim.

**ESMG Welcome checklist (20 steps, titles in order):**

1. Welcome to ESMG
2. Facebook Groups 101 — how groups work, before the specifics
3. Get the forum app — where this group lives day to day
4. Set up Muse alongside the forum app — your assistant for everything in this group
5. Pin this group so it's always one tap away
6. Find your checklist — it's this guide
7. Where the resources live — and what each one is
8. Already know Dylan? Accept the invitation — fast track into the business catalog
9. Respond to the pinned intro post
10. Post your own intro post within your first 7 days
11. Grow the group — bring quality people only
12. Get the newsletter + a free trade secret on Messenger
13. How the point system works — read this first
14. Why we're strict — quality people only
15. The incentives — what your points get you
16. How to dominate the group
17. Finish the first checklist to unlock Level 2: Growing in the group
18. The game: streaks, a badge, and the weekly leaderboard
19. Plenty of ways to earn — your daily point menu
20. Badge levels: Gold, Silver, and Bronze

**Regional Welcome checklist (23 steps):** steps 1–6 as above (Facebook Groups 101 through Where the resources live), then step 7 "Community AND local business — how this league works", then steps 8–20 as ESMG steps 8–20 above, then three additional steps:

21. Your group mini-profile — unlocks after one week + 75 points
22. Links are earned — moderators get the link out
23. Get verified — the verification badge

**Full verbatim bodies — ESMG steps (canonical; shared bodies identical in all groups):**

#### Step 1 — Welcome to ESMG

> Welcome to ESMG — the Entrepreneurial Sales and Marketing Group. Let's be clear about what this is, because it is not just another group you join, look at for fifteen seconds, and forget.
>
> You're not here just to learn marketing, and you're not here just to join another group. You're here because you're hungry and you want to dominate sales and marketing — and with the HONEST Sales and Marketing approach behind you, you'll learn and actually start dominating the real HONEST way.
>
> Entrepreneur, business owner, future entrepreneur — whatever you are, it comes back to the same thing: marketing is what solves your problem. The customers you don't have yet, the sales that aren't closing, the business nobody knows about — marketing is the lever that moves all of it. That's what this group is built to teach you, and it's why the group is run the way it's run.
>
> So understand what you've actually joined. This is a real community with a real system: points, streaks, badges, a leaderboard, checklists, and — for the people who earn it — a real place to be found and do business. Think of it like a video game: there are pieces to learn, levels to unlock, and a score that shows whether you're actually playing. The pages after this one walk you through every single piece, one at a time, in plain language — what it is, where to find it, how to use it, and why it matters. Don't skim them. A member who understands the system in week one runs circles around a member who is still guessing in month two.
>
> Read the next page. Then do what it says. Then read the next one. That's how this starts.

#### Step 2 — Facebook Groups 101 — how groups work, before the specifics

> This guide teaches you two things, in order: first how groups work at all, then how THIS group works. One page per important piece — read the pages in order, one at a time, and do what each page says before you move to the next one.
>
> Here's the map of what's coming:
>
> • The forum app — where this group's space lives day to day. How to get it, sign in, and find this group inside it.
> • Muse, alongside the forum app — set up the Muse app at the same time. Muse is your assistant for everything in this group: take the guides, the sales process, the action plans, and have Muse adapt them to your company. There's a full page on this in the guide — do it in the basics, not later.
> • Pinning this group — so it's always one tap away.
> • Your checklist — this guide IS the checklist. How to work it, and what finishing it unlocks.
> • Where the resources live — every resource, where it sits, and what each one is for.
>
> After the basics, the guide gets into this group specifically: the pinned intro post, your own intro post (due inside your first 7 days), the point system, streaks, badges and the leaderboard, the incentives, and how to dominate here.
>
> Why so much detail? This group is run more like a game than a normal Facebook group. People who read this guide know exactly what's going on and how to use it. People who join, glance, and say "I'll come back later" never learn the pieces, and it shows in their score after week one.
>
> Already know your way around groups? Skim the basics if you must — but do not skip the point system pages. That's where most new members win or lose their first week.

#### Step 3 — Get the forum app — where this group lives day to day

> First things first — let's get you oriented, properly, because everything in this group runs through one place.
>
> You already have the Facebook app — that's how you got here. This page is about the forum app: the app where this group's space actually lives day to day — the posts, the discussion, your checklist, the resources, all of it in one place on your phone. If you only check in now and then from a browser, you will miss things: the welcome post when your batch is tagged, the replies to your posts, the daily rhythm that builds your streak. The forum app is how you stay in the room.
>
> Here's exactly how to get set up:
>
> 1. Open the App Store (iPhone) or Google Play (Android) on your phone.
> 2. Search for the forum app and download it. It takes about a minute.
> 3. Open it and sign in — or create your account if it's your first time. Use the name people here will know you by.
> 4. Find this group inside the app and open it once, so it lands in your recent spaces and is easy to get back to.
> 5. When the app asks about notifications, allow them. Then open the app's notification settings and make sure this group's activity is turned on. The welcome post tags new members by name — if notifications are off, you'll never see your tag, and that's free points and your first real conversation gone.
>
> Do the Muse setup page right after this one, before you move on — 'Set up Muse alongside the forum app.' Both apps, together, are the setup. From here on, when this guide says "open the group," it means open it in the forum app. One tap and you're in — and that one tap is the whole game, because showing up daily is how streaks, points, and badges happen.

#### Step 4 — Set up Muse alongside the forum app — your assistant for everything in this group

> Set up Muse right alongside the forum app — do both now, before you read another page. The forum app is where this group lives. Muse is how you actually use what this group gives you.
>
> Here's the idea: don't just read the guides. Take them into Muse and put them to work for your company. The sales process, the marketing action plan, the fact-finding questions, the sample posts — feed them to Muse and ask it to adapt them to what you sell, your market, your customers. A painter gets a painting version. A health insurance broker gets an insurance version. A mobile app builder gets an app version. Same system, built for your business.
>
> How to set it up:
>
> 1. Get the Muse app on your phone (App Store or Google Play) and sign in.
> 2. Bring the group's resources with you — the guides in this hub, the sales and marketing action plan, any post or template that matters to you.
> 3. Ask Muse to adapt it: 'Here's the fact-finding section — rewrite it for my company, my customers, my prices.' Then use what it gives you.
>
> That's the whole point of how these resources are built: they're made to be read by you, and then leveraged by Muse. Read the content, then let Muse help you build the system behind it. Every guide from here on assumes you have both apps set up — the forum app to show up in the group, and Muse to do the work with what you learn here.

#### Step 5 — Pin this group so it's always one tap away

> Right now, this group is one of dozens of things competing for your attention. Pinning it is how you make it the one you actually see. A pinned group sits at the top of your list, in front of you every time you open the app — no searching, no scrolling, no "I'll check it later." Later is where streaks go to die.
>
> Here's how to pin it, step by step:
>
> 1. Open the forum app and go to your list of groups / spaces.
> 2. Find this group in the list.
> 3. Open the group's options — the menu on the group; look for the settings or the ••• next to its name.
> 4. Choose Pin. It may be worded "Pin to top" or "Add to favorites" — same idea: it locks the group to the top of your list.
> 5. Go back to your list and confirm: this group should now be sitting at the top.
>
> The same principle applies on Facebook itself: the groups you visit and engage with most rise to the top of your Groups feed, so every visit here pushes this group up and buries the ones you ignore.
>
> Why does this matter so much? Because the value in this group — the points, the recognition, the relationships — sits in three recurring places: the pinned intro post at the top of the group, the regular welcome post that tags each new batch of members, and the weekly post that names the top winner and the top five. A pinned group means you see all three the moment they land, every time. Unpinned, you're relying on an algorithm to remember that you joined. Pin it now, before you read another page.

#### Step 6 — Find your checklist — it's this guide

> Your first-week checklist is not a separate document you have to go find — it's this guide. The pages of this guide ARE the checklist, in order, and they're collected on this group's Welcome checklist in the hub. Each page is one thing to do or one thing to understand. You read a page, you do the thing, you check it off, you move to the next page. That's the whole method — no guessing about what to do next, ever.
>
> Work it in this order:
>
> 1. The basics pages first — the forum app, pinning the group, this checklist, and where the resources live. These take minutes, and they set up everything else.
> 2. Then your first moves — respond to the pinned intro post, and post your own intro within your first 7 days. These have deadlines. Don't leave them for day six.
> 3. Then the system pages — how points work, the streak, badges and the leaderboard, the incentives, and how to dominate. Read these before your first week runs out, because your score is checked after one week, and this is the scoring system you'll be checked against.
>
> A few things worth knowing about the checklist itself:
>
> • Checking pages off matters. Your progress is visible, and finishing is what counts — a half-worked checklist is just a list of things you meant to do.
> • Finishing the whole first checklist unlocks the Level 2 secondary checklist: Growing in the group. Level 2 is where you go from proving you belong to actually building something here. It stays locked until the first checklist is done — there's no skipping ahead.
> • If you get lost at any point, come back to the Welcome checklist in the hub. It's the map. Everything else in this group hangs off it.
>
> Start at page one and work down. One page, one action, one checkmark at a time.

#### Step 7 — Where the resources live — and what each one is

> Here is every resource in this group: what it is, where it lives, and what you actually do with it. Learn this page and you'll never be lost in here.
>
> • The pinned intro post — WHERE: pinned at the very top of the group, in the Featured / pinned area, so it's the first post you see when you open the group. WHAT IT'S FOR: every new batch of members engages on this one post. It's your first move when you join — say hello, introduce yourself briefly, and reply to the others in your batch. Dylan engages there too. Full instructions are on the "Respond to the pinned intro post" page of this guide.
>
> • The welcome post — WHERE: posted in the group regularly — daily, every other day, or weekly, depending on how many people are joining — and it tags all the new members by name. WHAT IT'S FOR: when you're tagged, that's your cue: comment, react, say hello. It's a real first conversation with the whole group watching, and Dylan engages with it too.
>
> • This welcome guide & checklist — WHERE: here in the hub, on this group's Welcome checklist. WHAT IT'S FOR: one page per piece — the basics, the point system, the incentives, how to dominate. It's your onboarding and your map. If you're ever unsure what to do next, the answer is in here.
>
> • The rules — WHERE: the Rules tab in the hub — the shared network rules that apply to all four groups, plus this group's own rules. WHAT IT'S FOR: read them before you post. They cover how to post here (be real and be honest, every post unique with a real caption written for this group), how to treat people (kind and respectful, no rage baiting), and the minimum activity that keeps you in the group.
>
> • The leaderboard — WHERE: the Leaderboard tab in the hub. WHAT IT'S FOR: the running tally of every member's points and streaks, updated as people earn. Check it to see where you stand, who's climbing, and what the top five looks like this week. At the end of each week, a post names the top winner and the top five from this board.
>
> • The guides library — WHERE: the Guides library in the hub. WHAT IT'S FOR: the deep learning — the flagship HONEST Sales and Marketing guide, plus this group's own guides. This is where you learn how marketing and selling actually work the HONEST way in this network. The welcome guide gets you oriented; the library makes you dangerous.
>
> • The moderators — WHERE: the Moderators and Mod catalog tabs in the hub. WHAT IT'S FOR: who runs this group, the badge each moderator holds, their business, and how to follow them. These are the people to learn from and do business with — the suggested-follow list links their socials so you can connect with all of them.
>
> • The member mini-profiles — WHERE: the Members tab in the hub. WHAT IT'S FOR: in SFLBL, DFWBL, and MIBL, your group-specific bio unlocks once you've been in the group a week AND scored 75 points — contact info, your trade, what you sell, your markets, a group-only avatar, and up to 5 images, like a little shop inside the group. In ESMG, profiles are open to everyone — no gate.
>
> • Messenger — WHERE: your Messenger inbox. WHAT IT'S FOR: onboarding runs through Messenger, not email marketing. When our message arrives, reply to it with your email address — that gets you the newsletter and a free trade secret.
>
> When you're not sure where something is, remember the two anchors: the top of the group (the pinned posts) and the Welcome checklist here in the hub. Everything else hangs off those two.

#### Step 8 — Already know Dylan? Accept the invitation — fast track into the business catalog

> Hey — if you know me, if you're my friend from before all this, this page is for you. Read it instead of the standard onboarding, because your path in is different.
>
> The backstory: I already have an existing network in South Florida, in DFW, and in Michigan — real people and real businesses, built over years, long before these groups existed. If you're one of those people, you are not a cold join here. You don't start at the back of the line, and you don't have to wonder whether this applies to you. It does.
>
> Here's the move:
>
> 1. Watch for my invitation — when it comes, don't let it sit.
> 2. Accept it. That's the whole action: one acceptance.
> 3. Accepting fast tracks you into our business catalog — your business gets listed where this group can find it, learn what you do, and do business with you, from day one. No waiting period, no proving period.
>
> And be clear on this: you don't have to be a moderator to take it. The invitation isn't a job offer and it isn't a commitment to run anything. Even if you never want to moderate — even if all you want is your business listed and findable here — accept the invitation and get fast-tracked into the catalog. That's what it's for.
>
> The groups are new. The relationships aren't. Bring yours in with you.

#### Step 9 — Respond to the pinned intro post

> Step one — literally the first thing you do in this group. Here's the whole move, start to finish.
>
> What it is: at the top of the group, in the Featured / pinned area, sits the pinned intro post. Every time a new batch of people comes into this group, that batch engages on this one post. It's the group's front door: the first thing we look for, and the first place the group meets you.
>
> How to do it:
>
> 1. Open the group and go to the top — the pinned intro post is in the Featured / pinned area, above the regular feed.
> 2. Read it first. It tells you what to say.
> 3. Comment on it: say hello, give your name, say where you're based and what you do — briefly. A few honest sentences beat a paragraph of hype. (That comment can be your very first comment in the group — worth 5 points on its own.)
> 4. Don't stop at your own comment. Reply to two or three others in your batch — welcome them, ask what they do. Those replies are comments too: they're worth points, and they're how strangers in a batch become a community.
> 5. React to the post and to the comments you read. Small thing — still counts.
>
> Dylan engages on this post too, so your first comment here isn't shouting into the void — it's the start of an actual conversation with the people who run this group and the members who joined alongside you.
>
> Don't skip it, and don't "get to it later." It's step one because everything else — your intro post, your first week, your score — builds on the group actually knowing you showed up. Do it now, before you read the next page.

> ⚠️ Note for Nafew: point 5 ("React to the post … Small thing — still counts") is ambiguous against the final rule that likes earn NO points. It is quoted verbatim; whether a reaction "counts" needs Dylan's clarification. See `14_OPEN_QUESTIONS.md` Q28.

#### Step 10 — Post your own intro post within your first 7 days

> Your pinned-post comment was the hello. This is the introduction — your own post, in the group's feed, inside your first 7 days. Not day 8. Not "when you get around to it." Within 7 days of joining.
>
> What goes in it — four things, in your own words:
>
> 1. Who you are — your name, and where you're based.
> 2. What you do — your business, your trade, your work. Say it plainly, the way you'd say it out loud to a person standing in front of you.
> 3. What you're here for — what you want to learn, who you want to meet, what you're hoping this group does for you.
> 4. What you bring — what you know, what you've done, what you can help the next person with. Every member here has something. Name yours.
>
> How to write it: keep it real and honest. No hype, no pitch deck, no bio copied and pasted from your website. Write it for this group, like a person talking to people. A few solid paragraphs is plenty. This post earns points like any post, it starts or feeds your daily streak, and it's the post members will remember you by — so make it sound like you.
>
> One more thing — the welcome post: separately from your intro post, the group runs a regular welcome post — daily, every other day, or weekly depending on pacing and how many people are joining — that tags all new members by name. When you're tagged in it, engage: comment, react, say hello. Your intro post is you introducing yourself; the welcome post is the group welcoming you. Do both.

#### Step 11 — Grow the group — bring quality people only

> Growth is part of the culture here — invite people, share the group, bring new members in. A group that isn't growing is a group that's shrinking. But read the whole sentence: encourage growth AND be particular.
>
> Bring only quality users — people who will be real, honest, and active here: people who will answer the membership question like they mean it, post their intro, and actually engage. Before you invite somebody, ask yourself one question: will this person make the group better for the members already here? If the honest answer is yes, invite them today. If it's "probably not," don't. Invites earn no points — Facebook doesn't say who invited whom, so they can't be verified — but growing the group with the right people is still part of the job here, not a bounty for stuffing it.
>
> A smaller group of the right people is worth more than a big group of the wrong people — that principle runs this whole network, from the week-one score check to this page. This is guidance for how to grow, not a rule to police: nobody is auditing your invite list. Use judgment about who actually fits — you're vouching with your name every time you bring somebody in.

#### Step 12 — Get the newsletter + a free trade secret on Messenger

> We don't do email marketing here — onboarding runs through Messenger instead. Here's exactly how it works, so the message doesn't catch you off guard:
>
> 1. After you join, watch your Messenger inbox for a message from us. If it lands in your message requests instead of your main inbox, check there — first messages from new senders often do.
> 2. Open it and read it. It's short, and it tells you what to do.
> 3. Reply to that message with your email address. That reply is the whole sign-up: no forms, no landing pages, no funnel.
> 4. That email address is how you receive the newsletter — and you'll get a free trade secret for joining, sent because you answered.
>
> Why Messenger and not a sign-up form? Because this group is a real community, not a list. The first interaction is a conversation with a person, in the app you already use every day — and it stays that way. Reply when it arrives; don't let it sit, because the newsletter and the trade secret only go to the people who answered.

#### Step 13 — How the point system works — read this first

> This page is the scoring system — how you're scored, why it matters, and what happens at each line. Read it slowly, because your first week is graded by it.
>
> HOW YOU EARN — only what a moderator can verify from public group activity counts as official points. Likes and invites do NOT earn points: likes can't be tallied reliably at scale, and Facebook doesn't say who invited whom, so neither can support a warning or a removal.
>
> • 3 points for commenting on a post.
> • 5 points for making a post.
> • 5 points for your very first comment — a one-time bonus.
> • Daily posting streak: your first post is worth 5 points. Post again the next day: 6. Then 7, 8, 9 — 5 plus the streak day, climbing every consecutive day. Miss a day and it resets to 5.
>
> HOW POINTS GET COUNTED — claim them by 11:30pm. Open your own Activity Log (Profile > three dots > Activity Log > Interactions), screenshot today's comments and posts, and submit them through the hub claim form before 11:30pm. At midnight the hub tallies everything logged that day — points, streaks, badges, leaderboard. If it isn't logged by midnight, it doesn't count that day. No screenshot, no points. That rule is what keeps the system honest.
>
> THE WEEK-ONE CHECK — after one week: 0 points = out. 10 to 25 points = warning. Around 50 points = the target, and hitting it earns you a badge (Gold, Silver, Bronze — next pages explain the levels).
>
> Your tally lives on the leaderboard in this hub as a running total. Completing the first checklist unlocks a secondary checklist for growing in the group.

#### Step 14 — Why we're strict — quality people only

> Understand the WHY, not just the expectation — because a rule you understand is a rule you keep.
>
> We want quality people in here, so we're going to be very strict, and here's the reasoning: points are not busywork. They prove you showed up, added value, and helped other members instead of just watching. Every point in the system is tied to an action that makes the group better for somebody else — a comment that helped, a post that taught, a welcome that made a new member feel seen.
>
> Now run the alternative. A group full of silent or low-effort members helps nobody: questions sit unanswered, posts die with no comments, and the people who DO show up stop bothering — why post into a room that never answers? Groups don't usually die from bad people. They die from quiet ones.
>
> So the math is simple: a smaller group of real, honest, active people is worth more than a big group of the wrong people — more answers, more business, more trust. That's why 0 points after one week means you're out, why 10 to 25 earns a warning, and why we actually check. The strictness isn't the tax on being here. It's the reason being here is worth anything.

#### Step 15 — The incentives — what your points get you

> Points are how you earn your place and unlock more of the group. This is gamification, like Snapchat streaks — the rewards are built to keep you engaged and maximizing your points:
>
> • Stay in the group — clear the week-one check instead of being removed at 0 points or warned at 10 to 25 points.
> • Earn a badge — hit the target, around 50 points, and you earn a badge that shows you are really engaging and growing. Levels: Gold is the top (#1, the weekly winner), Silver is the middle (#2–#5, the rest of the top five), Bronze is the larger pool (every other badge earner).
> • Climb the leaderboard — your points are a running tally on the leaderboard in this hub, so everyone can see the climb.
> • Get named in the weekly post — at the end of each week, a post names the top winner and the top five. That's the recognition the whole group sees.
> • Protect your streak — every day you post, tomorrow's post is worth more. Breaking the streak costs you that climb.
> • Unlock the next level — completing the first checklist unlocks a secondary checklist for growing in the group.
> • Get seen — consistent posts, comments, and streaks put your name and your expertise in front of the whole community every day.
>
> The incentive is simple: engage for real, grow your streak, bring quality people in, chase the badge and the top five, and the group opens up for you. Coast, and it closes.

#### Step 16 — How to dominate the group

> ⚠️ **This step still teaches the OLD scoring in the live hub (all four groups) — Bug 42.** Quoted verbatim as it stands on 2026-12-12; do not build from it. The correct values are in §6.1.
>
> Want to dominate here? Don't guess — the points tell you exactly what dominating looks like. Play the game the way the scoring rewards it, every day:
>
> 1. Start fast — respond to the pinned intro post and drop your very first comment (+5, one time only) on day one. First impressions compound: the batch that meets you on day one is the network you have on day thirty.
> 2. Post daily and protect the streak — day 1 pays 5 points, day 2 pays 6, day 3 pays 7, and it keeps climbing at 5 plus the streak day. Miss a day and it resets to 5, so don't break the chain. Like a Snapchat streak, the streak itself becomes the motivation — you'll post on day twelve because day eleven is too expensive to waste.
> 3. Comment more than you like — a comment is 3 points against a like's 1, and the math isn't the real reason: real comments start real conversations, and conversations are where relationships — and business — come from. Answer questions. Congratulate wins. Add what you know.
> 4. Make your own posts — 5 points each, plus the streak pays on top. Ask a real question, share a win, teach a lesson you paid for. Posts are how the group learns your name.
> 5. Invite quality people — 10 points for every 100 people you invite, but stay particular: only invite people who will actually add value. Your invites reflect on you.
> 6. Finish the first checklist — that unlocks the secondary checklist for growing in the group, where the real growth happens. Members who stall on checklist one never see the rest of the game.
> 7. Chase the board — check the leaderboard running tally, aim for the badge at around 50 points, and push for the weekly top five so your name is in the winner post the whole group reads.
> 8. Build toward the unlocks — in SFLBL, DFWBL, and MIBL, a week in the group plus 75 points opens your mini-profile: your in-group shop, your markets, your verification badge. Every point above the badge line is a point toward being findable — and buyable — here.
>
> Aim for around 50 points in your first week. That's the line that shows you're not just present — you're dominating.

> **What is wrong in this step (for the fix list):** point 3 says "a comment is 3 points against a like's 1" — likes earn NO points under the final rules. Point 5 says "10 points for every 100 people you invite" — invites earn NO points. The corrected text (per the Bug 42 brief) keeps the structure but removes the like/invite point values. See `12_TECHNICAL_BUILD_STATE.md` §12.6.

#### Step 17 — Finish the first checklist to unlock Level 2: Growing in the group

> Completing the first checklist unlocks a secondary checklist for growing in the group — Level 2. Here's what that means, and what changes.
>
> Level 1 was proof: prove you can show up, learn the system, post your intro, and clear the week-one check. Level 2 is growth: you go from proving you belong to actually building something here.
>
> On the Level 2 checklist, expect the work to look like this:
>
> • Keep the streak alive — the daily posting habit you built in week one becomes your baseline, not your stretch goal. Every day the streak survives, tomorrow's post is worth more.
> • Post and comment consistently — not in bursts, but as a rhythm the group can set its watch by. Consistency is what turns a member into a regular, and regulars are who people buy from.
> • Invite quality people — no points for invites, but at Level 2, growing the group is part of your job here, and the standard stays the same: quality over quantity, always.
> • Hold your badge — keep pushing past the ~50-point target so your badge and your leaderboard position don't slip. Standing is rented; the tally collects daily.
> • Climb toward the top five — the weekly winner post names the top winner and the top five. Level 2 is where you stop admiring that list and start appearing on it.
> • Claim your points by 11:30pm every day — unlogged activity scores zero, even at Level 2.
>
> If you haven't finished the first checklist yet, Level 2 stays locked — finish step one first. The lock isn't bureaucracy; it's sequencing. The growth moves only work on top of the habits the first checklist builds.

#### Step 18 — The game: streaks, a badge, and the weekly leaderboard

> This group is gamified on purpose — points, streaks, badges, a leaderboard — because games are very good at the one thing a community needs: giving you a reason to come back tomorrow. Like Snapchat streaks, the mechanics are simple and the pull is real. Here's each piece, and how to play it:
>
> • The streak — post every day and your daily post is worth more each day: 5, then 6, then 7, 8, 9 — 5 plus the streak day, climbing with no cap. Miss a day and it resets to 5. The streak is the heartbeat of the game: protect it like it matters, because mathematically it does — a post on a 10-day streak pays nearly double what a fresh post pays.
>
> • The badge — hit the target, around 50 points, and you earn a badge that shows you're really engaging and growing. Badges come in levels — Gold, Silver, and Bronze — and there's a full page on what each level takes.
>
> • The leaderboard — every member's points are kept as a running tally on the leaderboard in this hub, visible to everyone. You can always see where you stand, who's ahead of you, and how far the top five is. That visibility is the point: standing you can see is standing you'll fight for.
>
> • The weekly spotlight — at the end of each week, a post names the top winner and the top five. That's the names-on-the-board moment, in front of the whole group.
>
> So don't just hit the minimum and coast. The minimum keeps you in the group; the game — the streak, the badge, the top five — is what makes you somebody in it.

#### Step 19 — Plenty of ways to earn — your daily point menu

> You never have to wonder how to earn points here. Every day is full of chances, all at the exact values from the point system page:
>
> • Engage with the pinned intro post and the regular welcome post when your batch is tagged — comments are 3 points each.
> • Drop your very first comment — 5 points, once, so make it count on day one.
> • Comment on other members' posts — 3 points each, and real comments help people, not just your score.
> • Make your own post — 5 points, and it starts or extends your daily streak.
> • Post again tomorrow — streak day 2 is 6 points, day 3 is 7, and it keeps climbing.
> • Post your intro post in your first 7 days, answer questions, and share a win or a lesson as its own post.
> • Invite quality people — no points for invites, but the right people make the group better for everyone.
> • Finish the first checklist — it unlocks the secondary checklist, where there are even more ways to keep earning.
> • Claim it all by 11:30pm — screenshot your Activity Log and submit it through the hub claim form. If it isn't logged by midnight, it doesn't count that day.
>
> Stack a day and see how fast it moves: your first comment (+5, one time only), two real comments on other members' posts (3 + 3), and your daily post on a 4-day streak (5 + 4 = 9). That's 20 points in one ordinary day. Do something like that all week and the target isn't a stretch; it's a formality.

> ⚠️ See §6.2: the "4-day streak (5 + 4 = 9)" arithmetic conflicts with the rule-7 formula (4th consecutive day = 8). Flagged for correction.

#### Step 20 — Badge levels: Gold, Silver, and Bronze

> (Full text quoted in §6.5 above.)

### Regional-only steps (verbatim)

#### Step 7 (regional) — Community AND local business — how this league works (SFLBL text; DFWBL/MIBL identical except the region name)

> This league runs on both tracks at once — not one or the other — and understanding that is understanding this group.
>
> TRACK ONE: VALUE AND COMMUNITY. The same culture as the global ESMG: real help, honest marketing, members showing up for each other — answering questions, sharing what works, engaging like people who intend to be here next year. That's the culture, and it's not optional. A member who only sells and never helps will feel out of place here fast, because they are.
>
> TRACK TWO: LOCAL COMMERCE. This league is rooted in South Florida, and local moderators own trade badges here — real estate, videographer, content creator, insurance, contractor, builder, and more. One moderator owns each trade badge, and it has to be their primary market: they own the badge and the location, and they help grow the group. That structure means when a member needs a roofer, a videographer, an insurance agent, there's a known, accountable person holding that badge — not a free-for-all of drive-by ads.
>
> HOW THE TWO TRACKS FIT TOGETHER: the community track is what makes the commerce track work. People buy from members they know, and they get to know members through the community — the comments, the posts, the streaks, the help given before any ask is made. And the commerce track gives the community its payoff: real customers, real referrals, real business moving between members in South Florida.
>
> Members based elsewhere can still join and do business here as a secondary market, and customers are welcome. So post to help and connect AND post to do business locally — in this league, both are the point, and neither one works without the other.

(DFWBL version: "rooted in DFW", "real business moving between members in DFW". MIBL version: "rooted in Michigan", "real business moving between members in Michigan". Otherwise identical.)

#### Step 21 (regional) — Your group mini-profile — unlocks after one week + 75 points

> Your Facebook profile doesn't say what you actually sell. Somebody can look at it and learn your name, your face, maybe your job title — but not what you offer, where you offer it, or how to buy it. This group fixes that with a mini-profile: a profile that lives right here in the group, specific to this group. A member taps your name and sees your profile — what you do, what you sell, how to reach you — without ever leaving for your Facebook page.
>
> But it's earned, not automatic. Your mini-profile unlocks only when BOTH of these are true:
>
> • You've been in the group for a full week, AND
> • You've scored 75 points.
>
> Not one or the other — both. (Note the two different lines in this group: around 50 points earns your badge; 75 points plus the full week unlocks the profile.) The gate is deliberate: the profile is for members who showed up, engaged, and proved they're real and active here first. A directory full of people who never post is worthless to everyone — including you.
>
> Once it unlocks, here's what goes on it — and how to fill in each piece:
>
> • Your contact info — how members reach you. Put the way you actually answer: if that's your phone, your Messenger, your email, say so. A profile nobody can act on is a poster, not a profile.
> • Your trade — what you do, in the plain words a customer would use to search for it.
> • What you sell — say it plainly, like you'd say it out loud. Not your mission statement — your offer. What does somebody hand you money for?
> • Your markets — pick ONE primary market: the market your business is primarily based in. Then add 4 to 5 secondary markets you also serve. This is how members in each market find you, so choose the places you genuinely cover — not everywhere you'd like to.
> • A group avatar — a separate profile picture just for this group. It doesn't touch your Facebook profile picture, so make it the face of your business here: clear, current, recognizably you or your brand.
> • Up to 5 images — your work, your products, your shop, your results. Treat these five slots like a storefront window: best work first.
>
> Think of the finished profile as a little Instagram shop inside the group: your picture, your offer, your markets, and your photos, all in one place where this group's members can find you and do business with you. Fill in every field — a complete profile gets contacted; a half-empty one gets scrolled past.

#### Step 22 (regional) — Links are earned — moderators get the link out

> A link that takes people OUT of this group is earned — it has value and stature, so it's not automatic, and it's worth understanding exactly where the line sits.
>
> • Moderators get the link. A moderator's profile can carry the link out — their website, their form, wherever their business lives. Moderators run this group, hold the trade badges, and grow it; the link out is part of what that responsibility earns.
> • Regular members can put social links on their profile — your socials are fine. Members can find and follow you; that stays open to everyone.
> • But a regular member does NOT get a link that takes people out of the group. That link belongs to moderators.
>
> Why draw the line there? Because attention inside this group is valuable — it's the thing every business in here wants — and the door out of the group should be held by the people accountable for what happens inside it. If every profile linked out, the group becomes a billboard farm and the members' attention — the asset — gets strip-mined. Want the link out? That's one more reason to become a moderator: earn a badge, own your market, help run the group, and the door is yours.

#### Step 23 (regional) — Get verified — the verification badge

> On top of the mini-profile, you can earn a verification badge — the mark on your profile that shows you're a real, validated person: not a bot, not a fake account, not a throwaway profile. In a group that does real business, that mark matters — it's the difference between "some account" and a person the group has checked.
>
> How it works, step by step:
>
> 1. Reach the gate first — verification waits behind the same gate as the mini-profile itself: a full week in the group AND 75 points. There's no applying early; the week and the points come first.
> 2. When you're eligible, submit your photo — taken right there, live, at the moment you submit it. Not an old photo from your camera roll, not your best headshot from three years ago: a live photo, taken on the spot.
> 3. The photo is validated — checked as the real, live person submitting it.
> 4. If it validates, the verification badge goes on your profile, where every member in the group can see it.
>
> Why live photo validation? Because it's the one thing a bot farm and a fake account can't fake at scale. Anyone can type a name and upload a picture; standing in front of the camera as yourself is the proof. Prove you belong here first — the week and the 75 points. Then prove you're really you — the photo. The badge shows every member in the group that you did both.

### Level 2 checklist — WORD FOR WORD (hub client `SECONDARY_CHECKLIST`)

The Level 2 checklist as implemented in the hub client (`client/src/App.tsx`), six items:

1. "Keep your daily posting streak alive — don't let it reset to 5"
2. "Post and comment consistently, past the ~50-point target to hold your badge"
3. "Climb the leaderboard — check your running tally and push for the weekly top five"
4. "Invite quality people — 10 points for every 100 you invite" — ⚠️ **OLD SCORING — Bug 42.** Invites earn NO points under the final rules. This item must be reworded.
5. "Help other members in the comments before you pitch anything"
6. "Keep bringing quality people in — particular, not just more"

Note: the Level 2 prose in guide step 17 (§6.6 above) describes the same level in six bullets that do not match these six items exactly (the prose adds "Claim your points by 11:30pm every day" and drops "Help other members in the comments before you pitch anything"). Both are live in the hub. Nafew should treat the client list as the checklist and the guide prose as the explanation — and reconcile them with Dylan.

**Levels beyond Level 2:** `[NOT DISCUSSED]`. No Level 3+ checklist, name, requirements, or rewards were ever defined. Completing Level 2 unlocks nothing specified.

## 6.7 Anti-abuse rules

Decided:

- **Only moderator-verifiable activity counts as official points.** Likes at scale and invite counts are OUT of the scored system (Bug 38, decided).
- **Proof required:** Activity Log screenshots by 11:30pm; insufficient, unreadable, or undated proof is rejected automatically (design — see §6.3 gap note).
- **No bare claims:** a bare click saying "I did it" unlocks nothing and scores nothing (capability 7). Hub form submissions are checked in code (required fields, minimum length, valid format, duplicate) and insufficient submissions are rejected automatically without unlocking the next page or awarding a point (Bug 39).
- **Spot-checks:** moderators spot-check a sample — compare a member's logged activity against what is visible in the public group. Spot-checks only work if random, small, and actually done (Bugs 30–31, open).
- **No automation that could get accounts flagged:** no Grok/computer-use scraping, no bot acting as Dylan (Bug 35, mitigated — closed decision).
- **Scoring is house/admin.** The personal CRM is separate and optional, member-owned, never used for scoring (Bug 41).

`[UNDECIDED]` (from the anticipated-bugs review — decide before launch):

- Whether a moderator can disallow points for low-value activity (farming points with short, empty, repetitive comments; splitting one thought into several; daily filler to protect a streak).
- Whether only a member's first few comments per day count (daily cap).
- Whether comments on your own post count.
- Whether the same action can be logged twice.
- What counts as "engaging" (the 1-point category was the worst case: most frequent, hardest to define, easiest to claim — now moot for points, but the word still appears in guide step 9, see §6.6 note).
- Streak timezone and grace (see §6.2).

## 6.8 Points engine (diagram)

```mermaid
flowchart TD
    A["Member acts in Facebook group\n(post, comment, first comment)"] --> B["Member opens own Activity Log\nProfile > ••• > Activity Log > Interactions"]
    B --> C["Screenshot today's Comments + Posts"]
    C --> D["Submit via hub claim form\nBEFORE 11:30pm"]
    D --> E{"Proof sufficient?\n(readable, dated, today)"}
    E -->|No| F["Rejected automatically\nNo points"]
    E -->|Yes| G["Server scores:\ncomment 3 · post 5 or 5+streak\nfirst comment 5 once"]
    G --> H["Midnight tally\npoints, streaks, badges, leaderboard"]
    H --> I["Leaderboard (running tally)\nWeekly top five"]
    I --> J{"Week-one check (day 7)"}
    J -->|0 pts| K["Flagged for removal\n(human removes in Facebook)"]
    J -->|10–25 pts| L["Warning"]
    J -->|~50 pts| M["Badge: Gold / Silver / Bronze"]
    M --> N["Level 2 unlocks\nMini-profile at 1 wk + 75 pts (regional)"]
```

> Note: the screenshot-reading step (E) is the decided design; the built `logMyActivity` accepts typed input with no screenshot. See §6.3.

## 6.9 Level progression (diagram)

```mermaid
stateDiagram-v2
    [*] --> Joined : approve + Messenger onboarding
    Joined --> WeekOne : respond to pinned intro post
    WeekOne --> WeekOne : post own intro (7 days)\nwork Welcome checklist\nclaim by 11:30pm daily
    WeekOne --> Removed : 0 points at day 7
    WeekOne --> Warned : 10–25 points at day 7
    WeekOne --> Level1Complete : ~50 points at day 7\nbadge earned
    Warned --> Level1Complete : improve after warning\n[second-check timing UNDECIDED]
    Warned --> Removed : still 0 / no improvement\n[UNDECIDED]
    Level1Complete --> Level2 : finish Welcome checklist
    Level2 --> MiniProfile : regional: 1 week + 75 points
    Level2 --> Prestige : [NOT DISCUSSED]\nplanned, no tiers set
    MiniProfile --> Verified : live photo validates
    Verified --> [*]
    Level1Complete --> [*]
```

## 6.10 Changed from: scoring history

| When | Version | What it said |
|---|---|---|
| Original design (Nov–Dec 1, 2026) | v1 | 1 point for engaging / a like; 3 per comment; 5 per post; 5 for first comment; streak starts at 5, +1 per consecutive day, resets to 5; **10 points for every 100 people invited**. |
| **Decided correction (2026-12-02, Bugs 38–41)** | **v2 — FINAL** | Likes and invites earn **NO** points. Only moderator-verifiable activity counts (posts, comments, intro). Members claim by 11:30pm with Activity Log screenshots; hub tallies at midnight; unlogged activity scores zero. Week-one bands unchanged (0 = out, 10–25 = warning, ~50 = target). |
| 2026-12-03 | Text fix | Guide text and shared rule 7 fixed in the live hub DB in all four groups — **except** the "How to dominate the group" step (ESMG id 21, SFLBL id 29, DFWBL id 37, MIBL id 45), which still teaches v1, and the ambiguous "still counts" line in "Respond to the pinned intro post". |
| 2026-12-12 (this export) | Still open | Bug 42: the server scorer (`logMyActivity`), the client constants (`POINTS_ROWS`, `POINT_OPPORTUNITIES`, `SECONDARY_CHECKLIST` item 4), the server `GROWTH_CHECKLIST` and `RECAP_CHALLENGES`, the dashboard copy/suggestions, and the seed constants in `server/src/actions.ts` still implement v1. **Correction to an earlier claim in this export (2026-12-12, late verification):** a re-seed does **not** blindly restore v1 over the fixed DB rows — `seedStarterContent` only upgrades the engagement-score rule if it looks like a placeholder, and the fixed rule body (containing "10 to 25", "leaderboard", "bronze") is treated as a deliberate edit and left alone; guide-step refresh uses old-marker matching with the same protective effect. The live risk is narrower: rows that still match old markers/placeholder text (e.g. the "dominate" step, which still teaches v1) and the code constants themselves, which are v1 regardless of the DB. See `12_TECHNICAL_BUILD_STATE.md` §12.6. |

**Why it changed (Bug 38):** self-reported Facebook activity can be fabricated click-click-click, and invites cannot be attributed — Facebook shows only total members added, not who invited whom. A scoring system built on self-claims loses integrity and cannot support removal or warnings.

---
Source: Facebook Groups hub / rules table (id 7) / guide_steps (all groups, read 2026-12-12) / `server/src/actions.ts` (`logMyActivity`, seed constants) / `client/src/App.tsx` (`POINTS_ROWS`, `POINT_OPPORTUNITIES`, `SECONDARY_CHECKLIST`, `TARGET_POINTS = 50`) / Group Bugs register (Bugs 8–9, 35–42) / "What Muse Can Do in Facebook Groups" space (capabilities 3, 7, 8, 16) / `facebook-groups-anticipated-bugs.md`
