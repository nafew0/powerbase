# 07 — Profile Schema: PowerBase

> **What this file is:** every field of a member mini-profile, with name, type, required/optional, visibility, validation, and example values. Fields come from the live hub tables (`member_profiles` and `my_profiles` — identical field sets) plus the welcome guide's mini-profile step (id 77). Where validation was never specified, that is marked `[NOT DISCUSSED]`.

## 7.1 Mini-profile (regional leagues — gated; ESMG — open)

The mini-profile is the member's group-specific profile. Verbatim from guide step 77:

> "Think of the finished profile as a little Instagram shop inside the group: your picture, your offer, your markets, and your photos, all in one place where this group's members can find you and do business with you. Fill in every field — a complete profile gets contacted; a half-empty one gets scrolled past."

### Field table

| Field | Hub column | Type | Required? | Visibility | Validation | Example |
|---|---|---|---|---|---|---|
| Display name | `display_name` | text | Yes (`NOT NULL`, default `''`) | All members in the league | `[NOT DISCUSSED]` — no length/format rule in code | "Dylan Mead" |
| Business name | `business_name` | text | No (default `''`) | All members in the league | `[NOT DISCUSSED]` | "HONEST Marketing" |
| Headline ("what do you sell in one line") | `headline` | text | No (default `''`) | All members in the league | `[NOT DISCUSSED]` | "I sell insurance — P&C, liability insurance. We cover small businesses in the state of Texas." (hub placeholder text) |
| Bio | `bio` | text | No (default `''`) | All members in the league | `[NOT DISCUSSED]` | "We're a brokerage with access to these carriers…" (hub placeholder text, truncated) |
| Trade / what you do | `trade_category` | text | No (default `''`) | All members in the league | Must be one of the league's categories for moderators; for members `[NOT DISCUSSED]` whether free text or list | "P&C Insurance Agent" / "Plumber" / "Marketing Expert" |
| Coverage area | `coverage_area` | text | No (default `''`) | All members in the league | `[NOT DISCUSSED]` | "South Florida" / "DFW" / "State of Texas" |
| Primary market | `primary_market` | text | No in code; **yes in the guide** — "pick ONE primary market: the market your business is primarily based in" | All members in the league | Must be a real market the business is based in | "Las Olas" / "Fort Lauderdale" / "Dallas" / "Detroit" |
| Secondary markets | `secondary_markets` | text (stored as text; `member_profiles` column is `text`, `my_profiles` is `TEXT NOT NULL`) | No in code; **yes in the guide** — "add 4 to 5 secondary markets you also serve" | All members in the league | 4–5 markets, places genuinely covered — "not everywhere you'd like to" | "Brickell, Palm Beach, Coral Gables, Doral" |
| Contact info | `contact_info` | text | No (default `''`) | All members in the league | Guide: "Put the way you actually answer: if that's your phone, your Messenger, your email, say so." No format validation in code. `[SENSITIVE – omitted]`: actual phone numbers/emails are never in the export. | "Messenger — fastest" / "Email" |
| Social links | `link_url` + `link_label` | text + text | No (default `''`) | **Members: links stay inside the group** (social links fine; no outbound link). **Moderators: outbound link allowed** (website, form). See §7.3. | `[NOT DISCUSSED]` — no URL validation in code | label: "Website", url: `[SENSITIVE – omitted]` |
| Avatar (group-specific) | `avatar_blob_key` | text (blob key) | No (default `''`) | All members in the league | Separate from Facebook profile picture; "clear, current, recognizably you or your brand". Upload via `uploadProfileImage`. | — |
| Shop / portfolio images | `image_blob_keys` | text (blob keys) | No (default `''`) | All members in the league | **Up to 5 images.** "Your work, your products, your shop, your results. Treat these five slots like a storefront window: best work first." | — |
| Verified | `verified` | integer 0/1 (default 0) | System-set | All members in the league (badge on profile) | Set only after live-photo validation (see §7.4) | 0 / 1 |
| Join date | `joined_date` | text (only in `my_profiles`) | System-set | `[NOT DISCUSSED]` | `[NOT DISCUSSED]` — format not specified | — |
| Group | `group_id` | integer FK → groups(id) | Yes | — | One profile per member per group. `my_profiles` has a UNIQUE index on `group_id` (one "my profile" per group in the single-user hub). | 1 (ESMG) / 2 / 3 / 4 |

### What the guide says to put on the profile (verbatim, step 77)

> • Your contact info — how members reach you. Put the way you actually answer: if that's your phone, your Messenger, your email, say so. A profile nobody can act on is a poster, not a profile.
> • Your trade — what you do, in the plain words a customer would use to search for it.
> • What you sell — say it plainly, like you'd say it out loud. Not your mission statement — your offer. What does somebody hand you money for?
> • Your markets — pick ONE primary market: the market your business is primarily based in. Then add 4 to 5 secondary markets you also serve. This is how members in each market find you, so choose the places you genuinely cover — not everywhere you'd like to.
> • A group avatar — a separate profile picture just for this group. It doesn't touch your Facebook profile picture, so make it the face of your business here: clear, current, recognizably you or your brand.
> • Up to 5 images — your work, your products, your shop, your results. Treat these five slots like a storefront window: best work first.

## 7.2 Moderator profile (extra fields)

Moderator slots (`mod_slots`) carry the same profile fields plus:

| Field | Hub column | Type | Notes |
|---|---|---|---|
| Category (badge) | `category` | text | The badge: one of the 5 expert badges (ESMG) or 8 trade categories (regional) |
| Person name | `person_name` | text | Empty in hub — all slots open |
| Business name | `business_name` | text | Empty in hub |
| Bio | `bio` | text | Empty in hub |
| Website | `website` | text | Empty in hub |
| Social tags | `social_tags` | text | Empty in hub |
| Banner headline | `banner_headline` | text | For the Mod catalog banner ad; default `''` |
| Status | `status` | text, default `'open'` | `open` for all 29 slots; filled values `[NOT DISCUSSED]` (e.g. "filled" was never specified as a status value) |
| Notes | `notes` | text | Empty in hub |

Moderator applications (`mod_applications`) add: `applicant_name`, `business_name`, `primary_market`, `bio`, `website`, `social_tags`, `why` (why they want the role), `status` (default `'pending'`).

## 7.3 Link rules (visibility)

Verbatim from guide step 78 ("Links are earned — moderators get the link out"):

- "Moderators get the link. A moderator's profile can carry the link out — their website, their form, wherever their business lives."
- "Regular members can put social links on their profile — your socials are fine. Members can find and follow you; that stays open to everyone."
- "But a regular member does NOT get a link that takes people out of the group. That link belongs to moderators."

`[NOT DISCUSSED]`: how "social links stay inside the group" is enforced technically (are they plain text? do they open in-app?); what counts as a "social link" vs an "outbound link".

## 7.4 Verification

- Gate: 1 week in the group AND 75 points (regional leagues). ESMG: profiles open, no gate — but whether the verification badge has a gate in ESMG is `[NOT DISCUSSED]`.
- Method: live photo taken at submission, validated as the real live person. See `03_ROLES_AND_PERMISSIONS.md` §3.5.
- Field: `verified` integer 0/1. No validation workflow exists in the hub.

## 7.5 What is NOT in the profile

`[NOT DISCUSSED]` — none of these were ever specified as profile fields: pronouns, languages, years in business, licenses/certifications, price range, availability/hours, reviews/ratings, follower counts, or a "what I'm looking for" field. The "Who We Market For" / "I market to…" lines from the drafts are e-book content, not profile fields.

## 7.6 Dylan's own profile (super admin)

`[NOT DISCUSSED]` as a schema question: Dylan's profile in PowerBase was never specified separately from a member profile. In the hub, Dylan is the workspace owner, not a `member_profiles` row (0 rows exist). His public identity in the system is: Dylan Mead, HONEST Marketing, admin of all four leagues. No super-admin profile fields were defined.

---
Source: Facebook Groups hub / `member_profiles`, `my_profiles`, `mod_slots`, `mod_applications` tables (schema + 0 rows) / guide steps 77–79 / `client/src/App.tsx` (profile form placeholders) / `~/MEMORY.md`
