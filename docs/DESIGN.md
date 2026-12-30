# PowerBase Design Rules

Every screen in PowerBase, on the web and in the mobile app, follows this file. Approved by Dylan on 19 December 2026. Opus owns it. Astra follows it and asks Opus (through the handoff note) when something is missing instead of inventing a new pattern.

The brand comes from HONEST (source of truth: `Honest Kingdom/hnst-web/brand.config.ts` and `Honest Kingdom/HONEST Style Guide/HONEST-Style-Guide.html`). The game layer is PowerBase's own.

## 1. The idea in one paragraph

**A calm night sky with loud rewards.** The everyday interface looks like HONEST: deep void, soft violet nebula, one warm champagne gold, big serif numbers, quiet text, smooth ease-out motion. When a member earns something, the calm breaks on purpose: coins fly, the counter rolls, the streak flame flares, gold confetti falls and a chime plays. The contrast is what makes a reward feel like a reward. If everything sparkles, nothing does.

**Rule of thumb:** chrome is calm, rewards are loud, losses are gentle.

> HONEST's own guide says "nothing bounces, flashes, spins or snaps". That rule stays for the chrome (navigation, pages, forms, lists). Only the celebration layer in section 7 may use springs, bursts, spins and overshoot.

## 2. Colour

Write colours only as tokens. Never put a hex value in a component. Tokens are CSS variables defined in `src/index.css` and mapped in `tailwind.config.js` (Opus owns both files). Canvas and SVG code that cannot use classes imports `HONEST` from `src/ui/tokens.ts`.

### 2.1 Palette (HONEST, exact values)

| Token | Hex | Use |
| --- | --- | --- |
| `void` | `#0e0e14` | Night page background |
| `void-2` | `#1a1a22` | Night cards and surfaces |
| `void-3` | `#2a2a32` | Night raised surfaces, borders, input outlines |
| `void-deep` | `#08080c` | Night deepest wells, bottom tab bar, overlays |
| `starlight` | `#f5f3ef` | Night main text; Day page background |
| `silver` | `#b0b0b8` | Night secondary text; Silver badge |
| `gold` | `#c1b38d` | The one warm light: points, main buttons, links, highlights |
| `gold-metal-1` | `#4f3921` | Metal shadow; Day-theme text accent (passes contrast on Starlight) |
| `gold-metal-2` | `#958464` | Metal mid |
| `gold-metal-4` | `#92805f` | Metal falloff |
| `gold-frontier` | `#b78f65` | Warmer gold: Bronze badge, SFLBL accent |
| `emberwood` | `#a2682c` | Bronze badge shadow (decorative only) |
| `nebula-glow` | `#8b6fc0` | Atmosphere, celebration glow, ESMG accent |
| `nebula-haze` | `#5a4a67` | Atmosphere mid haze |
| `nebula-deep` | `#2a1f3d` | Atmosphere shadow, overlay tint |
| `nebula-tint` | `#b8a4e3` | Rim light on badges and avatars |
| `nebula-teal` | `#2fa6c8` | Atmosphere wisps, DFWBL accent |
| `nebula-rose` | `#e8708c` | Atmosphere hot core, MIBL accent |
| `amber` | `#e07040` | Streak flame only (at most 5% of any screen) |
| `success` | `#7fb685` | Done, approved, connected |
| `warning` | `#e8a040` | Needs attention, first-week warning |
| `danger` | `#d9675b` | Errors, delete, report |

### 2.2 Two themes

| Role token | Night (default) | Day |
| --- | --- | --- |
| `bg` | `void` | `starlight` |
| `surface` | `void-2` | `#fbfaf7` |
| `surface-raised` | `void-3` | `#ffffff` at 70% over `starlight` |
| `border` | `void-3` | `#e4dfd4` |
| `text` | `starlight` | `void` |
| `text-muted` | `silver` | `#605f67` (5.2:1 on `surface-raised`; darkened in P9) |
| `accent` (fills: buttons, progress) | `gold` with `void` text (9.25:1) | deep gold `#7a6542` with Starlight text (5.0:1) |
| `accent-text` (links, highlighted words) | `gold` | `gold-metal-1` (9.8:1) |
| `atmosphere` | nebula gradient, 60–100% | nebula gradient at 8–12%, warm |

- **Night is the default**, because it is the HONEST look and glows read best on it. Day exists for members who want it (the theme toggle Roost already has). It is soft and warm, never pure white.
- **Never put gold text on Starlight.** Gold on Starlight fails contrast, and so does void text on a light-gold button, so Day uses deeper golds: `#7a6542` for fills and `gold-metal-1` for text. Coins, badges and the logo keep the full gold-metal gradient in both themes.
- Gold covers at most about 10% of a screen. Most of every screen is background and surface.

### 2.3 Fixed meaning colours

| Thing | Colour |
| --- | --- |
| Points, coins, the main button | `gold` |
| Streak flame | `amber` core, `gold` outer |
| Gold badge (#1 of the week) | gold-metal gradient |
| Silver badge (#2–5) | `silver` with `starlight` highlight |
| Bronze badge (50+ points that week) | `gold-frontier` into `emberwood` |
| Verified | `success` check inside a gold ring |
| Invited by Dylan | `nebula-tint` star |
| Badge holder (trade moderator) | gold-metal shield |
| League ESMG / SFLBL / DFWBL / MIBL | `nebula-glow` / `gold-frontier` / `nebula-teal` / `nebula-rose`, used only as a 3 px chip edge or dot, never as a fill |

### 2.4 Tokens in code

| Tailwind name | What it is |
| --- | --- |
| `pb-bg`, `pb-surface`, `pb-raised`, `pb-border`, `pb-text`, `pb-muted`, `pb-accent`, `pb-on-accent`, `pb-accent-text`, `pb-focus` | The theme roles in §2.2; they switch between Night and Day by themselves. Use these first. |
| `honest-void`, `honest-gold`, `honest-nebula-glow`, … | The fixed palette in §2.1, same in both themes. |
| `primary-*`, `surface-*`, `gray-*`, `success`, `warning`, `danger`, `error`, `info` | Roost's names, re-pointed at HONEST values so older screens follow the brand. New code should prefer `pb-*`. |
| `font-display`, `font-narrow`, `tracking-eyebrow`, `tracking-button`, `ease-out-expo`, `duration-420` … | Type and motion tokens. |
| `.eyebrow`, `.text-gold-metal`, `.glass`, `.num` | Helper classes in `src/index.css`. |

### 2.5 Gradients

| Name | Stops | Use |
| --- | --- | --- |
| `gold-metal` | `#4f3921` 3% → `#958464` 30% → `#c1b38d` 54% → `#92805f` 100% | Logo, badges, the big points number, primary button sheen |
| `nebula-gas` | `#2a1f3d` → `#5a4a67` → `#8b6fc0` | Page atmosphere, celebration backdrop |
| `nebula-sunset` | `#5a4a67` → `#e07040` | Streak screens only |

## 3. Type

Load from Google Fonts in `index.html`: Bodoni Moda (500, 600), Inter (400, 500, 600, 700), Archivo Narrow (500, 600). Remove Roost's Noto Nastaliq Urdu.

**Sizes are Roost's (Nafew, 19 December 2026).** Text uses the same Tailwind size steps Roost uses, so PowerBase reads at the same size as Roost. The HONEST fonts are scaled with `font-size-adjust` in `src/index.css` so their letters are as tall as Inter's at the same size (Bodoni Moda's lowercase is naturally 16% shorter, Archivo Narrow's capitals 6% shorter). Use the classes below; don't add sizes in pixels. The logo is exempt (`.pb-logo-type`).

| Style | Font | Size (Tailwind) | Use |
| --- | --- | --- | --- |
| Page title (`h1`) | Bodoni Moda 500, −0.015em | `text-2xl` (24px) | One per page |
| Section title (`h2`) | Bodoni Moda 500 | `text-lg` (18px); `text-xl` (20px) for a page's main sections | Section titles, dashboard card titles |
| Card title (`h3`) | Inter 600 | `text-lg` (18px) or `text-base` (16px) | Card titles in lists |
| Body | Inter 400 | `text-sm` (14px) for descriptions, comments and chat; `text-base` (16px) for the text of a post, as in Roost | Posts, descriptions |
| Small | Inter 400 | `text-xs` (12px) | Times, helper text |
| Eyebrow | Archivo Narrow 600, CAPS, +0.18em | `text-xs` (12px) | Labels above titles ("THIS WEEK") |
| Button | Archivo Narrow 600, CAPS, +0.06em | `text-sm` (14px); `text-base` for the large size | All buttons |
| Number (small) | Inter 600, `tabular-nums` | Same as the text around it | Counters in lists and tables, so digits don't jump |
| Display | Bodoni Moda 500, −0.025em | `text-4xl` to `text-6xl` | Game moments only: hero points on the Me page, rank, ceremony titles. Roost has no equivalent |

**Brand writing:** HONEST is always all caps. PowerBase is one word with a capital B. League names stay as acronyms (ESMG, SFLBL, DFWBL, MIBL) with the full name as a tooltip or subtitle.

## 4. Shape, space and depth

- Spacing on a 4 px grid. Page padding 16 px on phones, 24–32 px on desktop.
- Radius: 12 px for inputs and chips, 16 px for cards, 24 px for sheets and modals, full for avatars and pills.
- **Depth comes from borders and glow, not shadows.** Roost's rule stays: cards use a 1 px `border`, no `shadow-*`. Only gold elements may glow (a soft `gold` outer glow at 20–35%), for example the main button on hover or an unlocked badge.
- Glass: overlays and the top bar on Night may use `void-2` at 70% with backdrop blur 16 px.
- Atmosphere: a fixed, very soft nebula gradient sits behind the page (Night: visible; Day: barely there). Never behind long text without a solid surface.

## 5. Layout

- **Mobile first.** Design for 375 px, then widen.
- **Below 768 px:** top bar (logo, points coin, streak flame, avatar) and a bottom tab bar with five tabs: **Home, Directory, Requests, Alerts, Me**. The middle of the bar never holds a floating "create" button; posting starts from Home.
- **768–1023 px:** the same with wider content.
- **1024 px and up:** left side navigation with the same five destinations plus Classrooms, Calendar, Leaderboard and Library.
- **1280 px and up:** pages may add a right rail (20 rem, 24 rem from 1536 px). Home's rail holds this week's top five, your streak and your checklist.
- **One page width.** Every page, the top bar and the admin area use the same frame (`Page`, or `PAGE_FRAME`, in `src/ui/Page.tsx`), so the left and right edges never move between pages. The frame fills the space beside the menu and grows with the screen: `clamp(80rem, 72vw, 100rem)`. Do not set `max-w-*` with `mx-auto` on a page.
- A page with little to show gets a rail or more columns of cards, not a narrow column in the middle. Only long text is limited (guides 46 rem, lesson notes 56 rem), inside its own card.
- Page titles use `PageHead`: title, one line of text, buttons on the right.
- Messages fills the whole area beside the menu.
- The admin area keeps a desktop sidebar layout and does not need the game layer.

## 6. Components

Opus builds these in `src/ui/` (plain components) and `src/game/` (reward and motion pieces). Astra composes pages from them and does not restyle them locally. If a page needs a variant, request it.

| Component | Notes |
| --- | --- |
| `Button` | `primary` (gold fill, void text, sheen sweep on hover), `secondary` (border, gold text), `ghost`, `danger`. Press scales to 0.97 in 120 ms. |
| `Card` | Border, 16 px radius, optional `interactive` (border turns gold-metal-2 on hover). |
| `Chip` | League chip (coloured edge), trade chip, market chip. |
| `Avatar` | Ring colour shows the member's best badge this week; optional verified and invited marks. |
| `Badge` | Gold, Silver, Bronze, verified, invited, badge holder. SVG in gold metal, with a `locked` state (grey, with a shimmer). |
| `StatCounter` | Rolling digits (each digit slides), Bodoni for big numbers, Inter tabular for small ones. |
| `ProgressRing` / `ProgressBar` | Gold fill on `void-3` track; animates from the old value to the new one; small burst when it reaches 100%. |
| `StreakFlame` | Flame icon whose size and flicker grow with the streak day; grey when today's post is still missing. |
| `PointsPill` | Coin icon plus number in the top bar; the target for flying coins. |
| `Countdown` | Ring that empties over time (the 24-hour request window). |
| `EmptyState` | Small nebula illustration, one line of copy, one action. |
| `Skeleton` | `void-2` block with a slow gold sheen. |
| `Tabs`, `Sheet`, `Modal`, `Toast`, `BottomTabBar`, `TopBar`, `SideNav` | Shell pieces. |
| `CelebrationOverlay`, `Confetti`, `CoinBurst`, `PointsToast`, `BadgeReveal`, `PodiumReveal` | The reward layer (section 7). |

**Posts and chat** (P9).

- A post card has one row of actions: React, comments, and who reacted at the end. The time and the title lead to the post's page. There the title is the page title and the comments are open.
- Pinned and welcome posts are one line each in a "Pinned" card above the feed, so new posts stay near the top.
- Reactions use the palette: like gold, love `nebula-rose`, fire `amber`, clap `gold-frontier`, think `nebula-glow`, haha `success`. The word beside the icon stays `pb-text`.
- Chat bubbles: mine `pb-accent` at 15% with a gold edge, theirs `pb-surface` with a border. Never a gold fill, because a long chat would be more than 10% gold (§2.2). One time under messages that stand together, and Sending, Sent or Read under my newest one.
- On a phone an open chat takes the whole screen, and the field stays above the keyboard.
- `MoreMenu` (`src/features/moderation`) is the three dots everywhere: arrow keys, Escape, and it opens upwards when there is no room. `Lightbox` (`src/components/common`) shows photos on `void-deep` in both themes.

**Questions and messages.** Never use `window.confirm()` or `window.alert()`. `if (!await askFirst({ title, text, action, danger })) return;` asks in a dialog, and `tell('Saved.')` or `tell('That was not saved.', { bad: true })` shows a short message. Both come from `@/ui` and work anywhere; `DialogHost` in `App.tsx` draws them. `Modal` stands in `<body>`, so it also works inside a card that moves, and Escape closes only the newest dialog.

A dev-only page at `/design-kit` shows every component and lets you fire every celebration. Check it before building a screen. Import components from `@/ui` and the reward API from `@/game`.

**Rewards from screens.** Points come from the database (docs/REWARD_CONTRACT.md); screens never add points themselves. When the member presses a button that will earn points (post, comment), call `rememberOrigin(event.currentTarget)` from `useRewardContext()`: the coins then fly from that button when the points arrive. Call `celebrate()` directly only for moments the database does not send.

## 7. The game layer

### 7.1 Reward tiers

| Tier | When | What the member sees | Sound | Length |
| --- | --- | --- | --- | --- |
| **1. Tick** | Any points earned (comment +3, post +5 and up, first comment +5) | "+3" floats up from the button; one to three gold coins arc into the top-bar `PointsPill`; the counter rolls up and the pill pulses once | Short coin chime | 0.6–0.9 s |
| **2. Streak** | First post of a new day that grows the streak | The top-bar flame flares, the day number flips over, a toast says "Day 4 streak, +8" | Rising two-note chime | 1.2 s |
| **3. Milestone** | Checklist step done, first post, full profile unlocked, first saved contact, a request gets its first interested provider | Gold burst behind the item, light confetti (40 pieces, gold and violet), the checklist tick draws itself | Short three-note arpeggio | 2 s |
| **4. Achievement** | Week-one target (50 points), streak 7 / 14 / 30, any weekly badge, full checklist complete | Full-screen overlay: nebula backdrop dims the app, light rays turn slowly behind the badge, the badge flips in with a spring, heavy confetti (150 pieces), the title in Bodoni, then "Share" and "Continue" | Fanfare (about 1.5 s) | 3–4 s, tap to skip |
| **5. Ceremony** | First visit after the week closes (Monday, Eastern Time) | A short sequence: "Week 12 results", the podium rises with places 5 to 1, then the member's own place and badge | Drum roll into fanfare | 6–8 s, skippable, once per week |

Rules:

- Only one tier 4 or 5 on screen at a time; others wait in a queue.
- Several tier 1 events within one second merge into one ("+9"). Everything the database sends at the same moment plays as one: coins, then the flame, then one card with all milestones, then one screen with all badges.
- A full-screen moment waits while the member is typing.
- Rewards from while the member was away play once, on the next visit, marked "While you were away".
- **Losses are gentle.** A broken streak shows a grey flame and "New streak starts with your next post". No sad sound, no red.
- Warnings (the first-week check) are calm and specific: what to do next, not a scolding.
- Every reward also appears in the member's point history, so nothing is only a flash.

### 7.2 Live feel

- Counters, leaderboards and request statuses update in real time through Supabase Realtime. Changed rows slide to their new place (FLIP animation, 420 ms) and show a small up or down arrow for 5 seconds.
- Online members show a soft pulsing dot.
- New posts arrive as a "3 new posts" pill at the top of the feed, not by jumping the list.

### 7.3 Motion tokens

| Token | Value | Use |
| --- | --- | --- |
| `ease-out` (default) | `cubic-bezier(0.19, 1, 0.22, 1)` | Page and sheet transitions, reveals |
| `ease-out-soft` | `cubic-bezier(0.33, 1, 0.68, 1)` | Scroll-linked moves |
| `ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Things that start and stop on screen |
| `spring-reward` | stiffness 400, damping 18 | Celebration layer only (badge flip, coin landing) |
| Durations | 120 press, 200 hover, 300 small, 420 open, 700 reveal, 1400 big | |
| Stagger | 80 ms between list items, 60 ms between text blocks | |
| Reveal | Fade in while rising 12–16 px, 700 ms | |

### 7.4 Libraries

- `motion` (Framer Motion) for components, layout and FLIP animations.
- `canvas-confetti` for confetti, with HONEST colours only (gold, gold-frontier, nebula-glow, nebula-tint, starlight).
- Sounds are synthesised with the Web Audio API in `src/game/sound.ts` (no audio files, no licences). If real audio files are added later, they must be CC0.
- In the mobile app (iOS and Android): Reanimated for animation and confetti, `expo-haptics` for a haptic on every tier (light for 1, medium for 2–3, a heavy pattern for 4–5), and the same sounds, exported from `src/game/sound.ts`.

### 7.5 Sound and motion settings

- Sound is on by default. It plays only after the member's first tap on the page (browser rule). A speaker toggle sits in the account menu (and on the Me page from P6); the choice is saved in the browser. The Me page also has "Less motion", which does the same as the device setting below.
- Keep volumes low (peak around −14 dB); nothing should startle someone in an office.
- **Reduced motion:** if the device asks for reduced motion, tiers 1–3 become simple fades and number changes, tiers 4–5 become a static card with the badge, and there is no confetti.
- Every sound has a visual equivalent, so nothing is lost with sound off.

### 7.6 The night sky (P6)

The points hero on Me and the podium on the Leaderboard sit on a piece of night sky, `NightPanel` in `src/ui/`: void with a violet nebula and faint stars. It stays Night on the Day theme, so the big gold numbers keep their contrast. Reward cards and full-screen moments are Night in both themes for the same reason. Use it for game moments only, once per page.

Bodoni numbers use the letterforms for small text (`opsz` 6, set in `src/index.css` for `font-display` with `num`), because the hairlines of "1", "4" and "#" vanish on dark surfaces otherwise.

## 8. Screens

These are the layouts to build to. Page owners follow them; Opus does a polish pass after each phase merges.

- **Join (apply):** full-screen nebula backdrop, the PowerBase logo, one question per step (email → code → name and photo → "Find services / Offer services / Both" → leagues → trade and area → the value question → how you heard about us). A gold progress bar at the top. Finishing plays a tier 3 milestone and shows the waiting screen.
- **Waiting for approval:** calm card, "Dylan or Lexi will review your application", links to the rules and the library.
- **Home:** composer card, league filter chips, feed. Right rail on desktop: top five this week, your streak, your checklist. Below 1280 px one slim line instead: streak, rank, checklist.
- **Directory:** search field, trade and area filters, results as cards (avatar, name, trade, primary area, one-line offer, badges, a "Save" star). Badge holders first.
- **Profile:** header with avatar ring, name, badges, league chips; contact buttons; offer; areas; photos. When the full profile is locked, the locked sections show a blurred preview and "Unlocks at 7 days and 75 points: 18 points to go" with a progress bar.
- **Requests:** three tabs: New, Mine, For me. A request card shows the trade, area, status, the 24-hour countdown ring while it is with the badge holder, and interested providers as avatars.
- **Classrooms:** cards with a cover, a gold progress bar and the lesson count. Inside: Modules, Discussion and Members tabs; a module lists its lessons and files; a lesson shows the video, the notes with pictures, Previous / Mark complete / Next, then the comments. Finishing a module plays a tier 3 milestone (no points).
- **Calendar:** "Coming up" cards with a date tile, then month, week, day and list views (phones start on the list). An event I am going to is filled gold; the others are outlined; past ones fade. Times show in the reader's own time zone, with its name.
- **Me:** big Bodoni points number, this week's points, the streak flame, rank this week, week-one progress ring (until day 7), checklist, full-profile progress, saved contacts, point history, settings.
- **Leaderboard:** This week and All time tabs; podium for the top three; rows with rank change arrows (since midnight, New York time); your own row pinned at the bottom if you are off screen.
- **Admin:** plain, fast, desktop-first tables. No celebrations.

## 9. Voice and copy

- Short, warm, direct. Speak to the member ("You earned…").
- Game words are fine: "streak", "level up", "unlocked", "your rank".
- Numbers are always exact: "+8 points (Day 4 streak)", never "some points".
- Never shame. "0 points this week, here are two ways to start" instead of "You are inactive".

## 10. Brand assets (rebrand plan)

| Asset | Plan | Status |
| --- | --- | --- |
| Logo | Draft built (P1): the mark (a Didone-style gold "P" drawn as paths, wrapped by HONEST's arc and starburst from `hnst-web/components/ui/logo/paths.ts`) plus "PowerBase" in Bodoni Moda with the gold-metal gradient, and optional "POWERED BY HONEST". Components: `Logo`, `LogoMark`, `LogoTile` in `src/ui/Logo.tsx`. On Day the mark sits on a void tile. | **Approved by Dylan** (19 Dec 2026) |
| App icon and favicon | Draft built: the mark on a `nebula-deep` → `void` rounded tile. Source `scripts/brand/icon.svg`; `scripts/brand/build-icons.sh` regenerates every size. | **Approved by Dylan** (19 Dec 2026) |
| Favicon set | `favicon.ico` (16, 32, 48), PNG 16–96, `apple-touch-icon.png` 180, `android-chrome` 192 and 512, `site.webmanifest` (name, short name, `theme_color` `#0e0e14`, `background_color` `#0e0e14`) | Replace every file in `public/` that Roost ships |
| Social image | `public/og-image.jpg`, 1200 × 630: the mark on the nebula. No text yet (the name comes from the page title); add the wordmark once the logo is approved. | Built (draft) |
| Email header | Logo on `void`, gold button style, used by every email the server sends | Opus (`server/src/services/email-theme.ts`) |
| Site settings | `site_name` PowerBase, tagline, `primary_color` `#c1b38d`, logo URLs | Seeded by migration |
| Mobile app | iOS icon (1024), Android adaptive icon and splash screen, generated from the same artwork | Opus, M0 |

Remove Roost's own logos (`public/logo-*.png`, `public/demo/`, `public/guide-screenshots/`) once replacements are in.

## 11. Accessibility

- Text contrast at least 4.5:1 (gold on void is 9.25:1; never gold on starlight).
- On Day, the words `text-success`, `text-warning` and `text-danger` use a deeper step of the same hue (`src/index.css`), because the palette values are 2 to 3:1 on Starlight. Icons, edges and fills keep the palette.
- A visible gold focus ring (2 px, offset 2 px) on every focusable element.
- Tap targets at least 44 × 44 px.
- Celebrations never block the keyboard: Escape closes, focus returns to where it was.
- Screen readers hear rewards as a polite announcement ("You earned 3 points").

## 12. Don'ts

- No hex values in components; tokens only.
- No shadows on cards; borders and gold glow only.
- No bright saturated colours outside the palette, and no rainbow confetti.
- No celebration for admin actions or for things the member did not do.
- No sound without a visual equivalent, and no autoplaying sound before the first tap.
- No Apple logos, Apple icons or the words "App Store" inside the app's own artwork.
