# PowerBase Mobile App Plan (iOS and Android)

Written 23 December 2026. Expo for both platforms was confirmed by Nafew the same day; `DEV_PLAN.md` §6 points here. Product decisions still come from `docs/product/17_PowerBase_Plan_BN.md`, design from `docs/DESIGN.md`, and points from `docs/REWARD_CONTRACT.md`.

## 1. Summary

- **What:** one member app for iPhone and Android, using the same accounts, database and rules as the web app. Dylan and Lexi keep doing admin work on the web.
- **How:** Expo (React Native) with TypeScript, one codebase in `mobile/`.
- **When:** ten phases, M0 to M9. M0 to M4 can start now, because the web work they need is merged. M5 to M8 each wait for a web phase (P4 to P8). The stores come after the web launch (P11).
- **Start this week:** the Apple and Google developer accounts. A company account needs a D-U-N-S number, which can take up to 30 days.
- **Decided:** both platforms in Expo, replacing the 19 December choice of iOS only in SwiftUI. Section 2 explains why.

## 2. Platform and technology

SwiftUI was the right choice for an iPhone-only app. It cannot run on Android, so adding Android reopens the question.

| Option | For | Against |
| --- | --- | --- |
| **Expo / React Native (chosen)** | One codebase for both stores. Same language and Supabase library as the web. Shares the generated database types and the reward contract. Small fixes can ship without a store review. | Not quite as native as SwiftUI. One framework upgrade every few months. |
| SwiftUI plus Kotlin | The most native result on each platform | Two apps to build, test and fix for about 100 members |
| Web app in a wrapper (Capacitor) | Quickest | Weak game feel. Apple's guideline 4.2 expects more than a repackaged website. |

## 3. Scope

### In the first release

Everything a member does on the web in v1:

- Email-code sign-in, application, invites, waiting screen
- Feed, posts, comments, reactions, photos, announcements
- Direct chat
- Classrooms and calendar
- Directory, profiles, saved contacts with private notes
- Points, streaks, leaderboard, checklist, celebrations, Monday ceremony
- Service requests
- Alerts list and push notifications
- Library, settings, report, block, account deletion

### Not in the first release

| Left out | Why |
| --- | --- |
| Admin screens | Desktop work. An admin who taps an admin alert is sent to the web. |
| Creating or editing classrooms and events | Managers do this on the web |
| Google and Apple sign-in, group chat, payments | Already set for version 2 |
| Tablet layouts, landscape, home screen widgets | Little value for 100 members |
| Posting offline | The app shows the last loaded feed and keeps drafts, but sending needs a connection |

### Rules

1. **No business rules in the app.** Points, limits, unlocks and permissions stay in the database.
2. **Nobody has to install the app.** A QR code opens the app if it is installed, and the web join page if not.
3. **Same account everywhere.** Changing phones or using the browser shows the same leagues, points and requests.

## 4. Screens

The five tabs match the web: **Home, Directory, Requests, Alerts, Me**. The top bar has the points pill, streak flame and a message icon. Classrooms, Calendar, Leaderboard and Library open from Me, with shortcuts on Home.

| Area | Screens | Web address it opens from | Phase |
| --- | --- | --- | --- |
| Entry | Welcome, email, code, two-factor code, update required, suspended | `/login` | M1 |
| Join | Application steps, invite welcome, waiting, declined | `/join`, `/join?src=…` | M1 |
| Home | Feed with league filter, post with comments, new post, edit post, photo viewer | `/`, `/post/:id` | M2 |
| Leagues | League list, league feed, members | `/leagues/:slug` | M2 |
| Messages | Conversations, chat, new chat | `/messages`, `/messages/:userId` | M3 |
| Alerts | List grouped by day, notification settings | `/alerts` | M3 |
| Classrooms | List, classroom (Modules, Discussion, Members), lesson with video | `/classrooms/:slug` | M4 |
| Calendar | Coming up, event, who is going, add to phone calendar | `/calendar` | M4 |
| Directory | Search and filters, results | `/directory` | M5 |
| Profile | Basic and full profile, locked preview, edit my profile | `/profile/:username` | M5 |
| Contacts | Saved contacts, private note | under Me | M5 |
| Me | Points, streak, rank, week-one ring, checklist, history | `/me` | M6 |
| Leaderboard | This week, all time, podium, ceremony | `/leaderboard` | M6 |
| Requests | New, Mine, For me, request detail, follow-up answer | `/requests` | M7 |
| Library | Rules, guides, How PowerBase works | `/library` | M8 |
| Settings | Theme, sound, vibration, notifications, blocked members, terms, support, sign out, delete account | `/settings` | M8 |

Every screen needs a loading, empty, error and no-connection state, in Night and Day.

## 5. Technical design

### 5.1 Building blocks

| Need | Choice |
| --- | --- |
| Framework | Expo SDK 58 (React Native 0.88), moving to SDK 59 when it is stable (expected early January 2027) |
| Navigation and links | Expo Router |
| Backend | `supabase-js` for data, sign-in and live updates; the existing Express API for uploads, private files and account deletion |
| Loading and caching | TanStack Query, with the last feed saved on the phone |
| Session | Encrypted on the device; refresh runs only while the app is open |
| Styling | React Native styles from a token file that mirrors `DESIGN.md`. No hex values in components. |
| Animation, confetti | Reanimated, with one confetti and coin component |
| Sound, vibration | `expo-audio`, `expo-haptics`. Sounds are exported once from `src/game/sound.ts` to audio files, so both apps sound the same. |
| Photos | `expo-image-picker`, then resized and converted to JPEG. iPhone photos are often HEIC, which the upload API rejects. |
| Video | `expo-video` for uploaded lessons, an embedded player for YouTube and Vimeo |
| Push | Expo push service, which passes messages to Apple and Google |
| Builds | Local builds day to day, Expo's build service for testers and stores |

Support iOS 17 and later, and Android 10 and later. Confirm both against the Expo SDK in M0.

### 5.2 Code layout

```text
mobile/
  app/            screens and routes (Expo Router)
  src/api/        every database and API call
  src/ui/         buttons, cards, chips, avatars, sheets
  src/game/       celebrations, sounds, vibration
  src/features/   feed, chat, directory, requests …
  src/theme/      Night and Day tokens
  assets/         icons, fonts, sounds
  e2e/            Maestro test flows
```

- `mobile/` has its own `package.json`, like `server/`. This keeps its React version separate from the web's.
- It imports two web files directly: `src/types/database.ts` and `src/game/contract.ts`. Neither imports React or browser code. Nothing else is shared, because the web services depend on Vite settings.
- A test compares the app's colours with `src/ui/tokens.ts`, so the two cannot drift.

### 5.3 Decisions that are easy to get wrong

- **Post text is HTML.** The web editor saves formatted HTML. The app draws the same allowed tags with native text, drops everything else, and saves its own posts as escaped paragraphs. Formatting buttons can come later.
- **Private photos.** Photos in league posts and chat need the sign-in token. The app requests them with the token and clears them from the cache at sign-out.
- **Live updates** run only while the app is open. On return it reloads what it missed. Push covers the rest.
- **Rewards queue.** Points earned while the app was closed play as one merged moment on opening, not a string of pop-ups.
- **Two-factor.** Accounts with two-factor on are asked for their code, as on the web.

### 5.4 Old app versions

People do not update at once, so a database change can break an installed app. From the first store release:

- Migrations only add. Renaming or removing something the app uses waits until no supported version needs it.
- The app reads a minimum supported version at launch and shows an update screen below it.
- `mobile/src/api/` is the single list of what the app calls, and a test runs those calls against the local database in every review.

## 6. Backend work the app needs

These came from reading the current code. They belong to the web and database side.

| # | Work | Why | Owner | Before |
| --- | --- | --- | --- | --- |
| B1 | Fix reaction alert links: they use `/posts/<id>`, but the page is `/post/<id>` | Tapping the alert fails, on the web too | Opus | M3 |
| B2 | Exempt image reads from the general API limit, with their own higher limit | All `/api` calls share 300 requests per 15 minutes per address. A photo feed can use that up, and phones on one mobile network can share an address. | Opus | M2 |
| B3 | Database functions `feed_page` and `conversation_list` | The web makes several calls and counts comments in the browser. One stable call is faster on mobile data and safer for old versions. | Opus | M2, M3 |
| B4 | Record acceptance of the terms, required before applying; ask existing members once | Google requires it before a member posts. Nothing records it today. | Opus | M1 |
| B5 | Minimum app version in site settings | Section 5.4 | Opus | M1 |
| B6 | Push: device table, sender, preferences | Section 7 | Opus | M3 |
| B7 | Account deletion: keep old posts as "Former member", delete stored files, add a public web page for deletion requests | Deleting an account today also deletes the member's posts and comments, which contradicts the product plan. Google also requires a web link. | Astra, P8 | M8 |
| B8 | Blocking hides posts, comments, profiles and chat both ways | P8 currently describes blocking for chat only | Astra, P8 | M8 |
| B9 | A blocked-words filter on posts, comments and messages | Apple requires a way to filter objectionable content, besides report and block | Astra, P8 | M8 |
| B10 | Link files on the live domain (`apple-app-site-association`, `assetlinks.json`) | Lets QR codes and web links open the app | Opus, P11 | M9 |
| B11 | Done: new lesson videos are MP4 or MOV, not WebM | WebM does not play on iPhones (tested). MOV plays on iPhones; test it on Android | Opus | M4 |
| B12 | A sign-in for store reviewers | They cannot read our email codes. One ordinary test account gets a password, and we explain it in the review notes. | Opus | M9 |

## 7. Push notifications

**Path:** a row is added to `notifications` → the database adds a job to `push_jobs` → the Express server collects the queue every 5 seconds → the server sends to Expo → Apple or Google delivers. A failed job is tried again, with a longer wait each time. Fifteen minutes later the server checks receipts and deletes devices that no longer exist. Sending is off unless `PUSH_ENABLED=true` on the server.

(The first plan had the database call the server. The queue needs no shared secret and catches up after a restart.)

**What is pushed:** the table `push_rules`. A new alert type is pushed only when its migration adds a row there. **What a member turned off:** `push_muted`.

**New table `device_tokens`:** member, push token, platform, app version, last seen. A member can touch only their own rows. Pending applicants can register too, so they hear about their approval. Signing out removes the token.

| Sent as push | Can be turned off | Opens |
| --- | --- | --- |
| Application approved or declined | No | Home or waiting screen |
| New chat message | Yes | The chat |
| Reply to my post or comment, or a mention | Yes | The post |
| Request sent to me, interest in my request, recommendation | Yes | The request |
| Follow-up on day 3 and day 7 | Yes | The request |
| Week-one message | No | Me |
| Pinned announcement, event reminder | Yes | The post or event |
| Streak about to break, 8 pm Eastern | Yes | New post |

- Reactions and new followers appear in Alerts only.
- **Lock-screen privacy:** chat and request pushes show who and what kind, never the text.
- **When we ask:** after the application is sent ("We'll tell you when you're approved"), or at the first chat for existing members. Never on first launch. The app works fully without permission.
- The icon badge shows unread alerts plus unread chats.

## 8. Phases

### 8.1 Order

```mermaid
flowchart LR
  M0["M0 Setup and proof"] --> M1["M1 Sign-in and join"]
  M1 --> M2["M2 Feed"]
  M2 --> M3["M3 Chat and push"]
  M3 --> M4["M4 Classrooms and calendar"]
  M4 --> M5["M5 Directory and profiles"]
  M5 --> M6["M6 Game"]
  M6 --> M7["M7 Requests"]
  M7 --> M8["M8 Safety and polish"]
  M8 --> M9["M9 Beta and stores"]
  P4["Web P4"] --> M5
  P6["Web P5, P6"] --> M6
  P7["Web P7"] --> M7
  P8["Web P8"] --> M8
  P11["Web P11 launch"] --> M9
```

| Phase | Needs on `main` | Status | Size |
| --- | --- | --- | --- |
| M0 Setup and proof | P1, P3 | Ready | S |
| M1 Sign-in and join | P3 | Ready | M |
| M2 Feed | P2 | Ready | L |
| M3 Chat and push | P3 | Ready. Push on a real iPhone needs the Apple account. | L |
| M4 Classrooms and calendar | Both merged | Ready | M |
| M5 Directory and profiles | P4 | Waiting | M |
| M6 Game | P5, P6 | Waiting | L |
| M7 Requests | P7 | Waiting | M |
| M8 Safety and polish | P8 (Library text: P9) | Waiting | M |
| M9 Beta and stores | P11 | Waiting | S, plus waiting time |

If M5 is still blocked after M4, start on M6's celebrations using the design kit and sample data.

### 8.2 Time

**Agent work: roughly 13 to 24 hours in total.** S is about 1 hour, M is 1 to 2, L is 2 to 4. This follows the pace so far: P0 to P3 went from start to handoff in one afternoon on 19 December. Phone builds and device problems could push it higher.

**The calendar is set by waiting, not coding:**

| Wait | Length |
| --- | --- |
| D-U-N-S number for a company account | Up to 30 days |
| Web phases P4 to P8, then P11 | Depends on Astra, reviews and your testing |
| Your check on real phones | After each phase |
| Beta with Dylan, Lexi and members | 2 weeks |
| Google's closed test, if the account is personal | At least 14 days with 12 testers (can be the same beta) |
| Store reviews | Google says usually 7 days or less for production access. Allow a week for Apple, including one rejection. |

### M0 Setup and proof (S)

1. Create `mobile/`, the app name, icons, splash screen, fonts and Night/Day tokens.
2. Install the missing tools (section 9.3) and run on the iPhone simulator and an Android emulator.
3. Set up three versions that can sit side by side on one phone: Development, Preview, Production.
4. Prove the risky parts in throwaway screens: email-code sign-in, photo upload, one live chat message, uploaded MP4, MOV and WebM playback, a formatted web post, confetti on a cheap Android phone.
5. Add type check, lint and unit tests to the review checklist.

**Done when:** the app opens on both platforms with the right brand, and each proof has a written pass or a workaround.

### M1 Sign-in, joining and app shell (M)

1. Email, code and two-factor screens. Session survives closing the app.
2. The application, one question per step, with photo and terms. Keeps the QR source.
3. Invite welcome, waiting, declined and suspended screens. Waiting moves to Home on approval.
4. Five tabs, top bar, light and dark, update-required screen, link handling.

**Done when:** a new person applies on an iPhone and another on Android, you approve both on the web, and both land in the app without restarting. An invited email goes straight in.

### M2 Feed (L)

1. Feed with pinned posts, league filter, pull to refresh, endless scroll and the "3 new posts" pill.
2. Post page, comments and replies, reactions, edit, delete, follow.
3. New post with league, text and up to 4 photos, upload progress, retry and saved draft.
4. League pages, announcements, member search.
5. Tier 1 coin moment, ready for the points engine.

**Done when:** a post from the iPhone gets a reply from Android and the web, all live; a formatted web post looks right; 200 posts scroll smoothly on a mid-range Android phone.

### M3 Chat and push (L)

1. Conversation list, chat with photos, unread counts, online dot, new chat.
2. The push pipeline (section 7), permission screen and preferences.
3. Alerts tab. Every alert and push opens the right screen, whether the app was open, in the background or closed.

**Done when:** a message reaches a locked iPhone and a locked Android phone within about 10 seconds, tapping it opens that chat, and signing out stops it.

### M4 Classrooms and calendar (M)

1. Classrooms with progress, modules, lessons, files, comments, mark complete.
2. Video with full screen, seeking, and a fresh link when the 3-hour one expires.
3. Coming up list, month view, Going / Maybe / Can't go, join online, add to phone calendar.

**Done when:** a member finishes a lesson on the phone and the web shows it, and a non-member cannot open a private classroom through a link.

### M5 Directory, profiles and contacts (M, needs P4)

1. Search by name, trade, area and league, in the same order as the web.
2. Basic and full profiles, locked preview with progress, badges.
3. Contact buttons: message, call, email, WhatsApp, Messenger.
4. Edit profile and work photos. Save a contact with a private note.

**Done when:** Maya finds Arif by "videographer" and "Miami", saves him with a note, and calls or messages him in one tap.

### M6 Game (L, needs P5 and P6)

1. Me page, checklist, point history, "points look wrong" report.
2. Leaderboards with podium, live movement and your own row pinned.
3. All five reward tiers with sound and vibration, the merged queue, and the Monday ceremony.
4. Reduced motion, silent mode and the sound switch all respected.

**Done when:** every event in `REWARD_CONTRACT.md` plays the right tier once on both platforms, and never twice when phone and web are both open on one account.

### M7 Service requests (M, needs P7)

1. New request, showing who sees it first. Mine and For me lists with the 24-hour ring.
2. "Interested" with a note, provider list, contact and message buttons, recommendations.
3. Follow-up answers on days 3 and 7.

**Done when:** the Maya and Arif story works between an iPhone and an Android phone, including the 24-hour hand-off, and the buyer's contact details never reach the provider.

### M8 Safety, settings and polish (M, needs P8)

1. Report a post, comment, message or member. Block and unblock.
2. Settings, Library, terms, privacy policy, support contact, delete account.
3. Crash reporting, using the service chosen for the web in P11.
4. A pass over every screen: large text, screen readers, slow network, no connection, small phones.

**Done when:** a blocked member disappears everywhere, account deletion works from the app and the web page, and the test list in section 10 passes on both platforms.

### M9 Beta and store release (S, needs P11)

1. Turn on QR and web links for the live domain.
2. Beta through TestFlight and Google Play: Dylan, Lexi and 5 trusted people first, then at least 12 Android testers.
3. Store listings, privacy forms, age ratings, reviewer account (section 9.2).
4. Submit both. Release on Android in stages. Watch crashes daily for the first week.

**Done when:** both stores approve the app, and a QR code opens the app on a phone that has it and the web page on one that does not.

## 9. Accounts, stores and tools

### 9.1 Developer accounts

**Recommendation: company accounts in HONEST's name, with you as an added user.** The stores then show the company's name, and ownership stays with the business.

| | Apple | Google Play |
| --- | --- | --- |
| Cost (confirm at sign-up) | US$99 a year | US$25 once |
| Company account needs | Legal entity, D-U-N-S number, website | D-U-N-S number, website, verified phone and email. Developer email and phone are public. |
| Personal account catch | The store shows your own name | Must run a closed test with 12 testers for 14 days in a row |

Google's testing page names only personal accounts. It does not say outright that company accounts are exempt, so confirm this in Play Console.

### 9.2 Store checklist

| Requirement | Apple | Google |
| --- | --- | --- |
| Report content, block members | Yes | Yes |
| Filter for objectionable content | Yes | Moderation required |
| Terms accepted before posting | Recommended | Yes |
| Published contact details | Yes | Yes |
| Delete account in the app | Yes | Yes, plus a web link |
| Privacy policy and data form | App privacy labels | Data safety form |
| Age or content rating form | Yes | Yes |
| Working sign-in for reviewers, servers running | Yes | Yes |
| Built with current tools | Xcode 26 or later. This Mac has 27.3. | Must target Android 16 (API 36) or later |

- Sign in with Apple is not required, because PowerBase uses only its own sign-in.
- Push must stay optional and carry no private text.
- Someone must act on reports promptly. That is Dylan and Lexi, so agree on who checks them.

### 9.3 What this Mac still needs

| Item | Status on 23 December |
| --- | --- |
| Xcode 27.3, iOS 27.3 simulator | Ready |
| Android SDK | Installed, but only platform 36.1 |
| Java (JDK) | Missing, needed for Android builds |
| Android emulator device | None created |
| CocoaPods | Missing, needed for local iOS builds |
| Apple signing certificate | None, comes with the Apple account |
| Free disk space | About 32 GB. Tight for both toolchains, so clear some first. |
| Test phones | One real iPhone and one mid-range Android |

### 9.4 Running costs

The Expo free plan lists up to 15 builds per platform and over-the-air updates for 1,000 monthly users, which is enough for v1. The first paid plan is US$19 a month.

## 10. Testing

| Kind | Covers |
| --- | --- |
| Unit tests | HTML rendering, dates in Eastern Time, reward queue, link handling |
| API tests | Every call in `mobile/src/api/` against a fresh local database, as pending, approved, blocked and banned members |
| Automated flows (Maestro, both platforms) | Join, post and reply, chat, find and save a provider, send a request, delete account |
| By hand on real phones, each phase | Push on a locked phone, camera, calls, QR scan, sound with silent mode, weak signal |

**Speed targets on a mid-range Android phone:** opens in under 3 seconds, feed visible within 2 seconds on 4G, smooth scrolling, crash-free sessions above 99.5%.

## 11. How we work

- **Owner:** Opus builds the app and backend items marked Opus. Astra adds B7, B8 and B9 to P8.
- **Branch:** `opus`, as now. App commits stay inside `mobile/`, apart from the backend items.
- **Review:** Astra gives each phase a second look, and you test it on a real phone before it merges.
- **Handoff:** `docs/handoff/M<n>-opus.md` with screenshots from both platforms.
- **Releases:** store releases for new features. Over-the-air updates only for small fixes that need no new phone permissions or native code.

## 12. Risks

| Risk | What we do |
| --- | --- |
| Account paperwork delays launch | Start now. Everything through M8 can be built without it, except push on a real iPhone. |
| Apple rejects the first version | Follow 9.2, clear review notes, allow a week |
| Celebrations stutter on cheap Android phones | Test in M0. Use fewer particles on slow devices. |
| The app and web drift apart | Shared types, contract and colours, and one design file |
| Reviews of web and app pile up on you | One app phase at a time. The web comes first if they compete. |
| Too few Android testers | Ask Dylan for 15 names early |

## 13. Decisions for Nafew

| # | Decision | Recommendation | Needed by |
| --- | --- | --- | --- |
| 1 | Both platforms in Expo, replacing iOS only in SwiftUI | **Confirmed, 23 December 2026** | Done |
| 2 | Company or personal store accounts | Company, HONEST | This week |
| 3 | App ID, such as `com.<your-domain>.powerbase` | Use a domain you own. It cannot change after release. | M0 |
| 4 | An online test server, so Dylan can try builds before launch | Yes, from M3 | M3 |
| 5 | Store name, if "PowerBase" is taken | Check both stores now. Fallback: "PowerBase by HONEST" | M0 |
| 6 | Who answers reports, and how fast | Dylan or Lexi, within 24 hours | M8 |
| 7 | Terms, privacy policy, support email | Same documents as the web | P11 |

## 14. Sources

Checked on 23 December 2026. Check them again before M9.

- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) and [upcoming requirements](https://developer.apple.com/news/upcoming-requirements/)
- Google Play: [testing for personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en), [account types](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en), [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en), [user content](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en), [target API level](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)
- Expo: [SDK 58](https://expo.dev/changelog/sdk-58), [SDK 59 beta](https://expo.dev/changelog/sdk-59-beta), [push sending](https://docs.expo.dev/push-notifications/sending-notifications/), [pricing](https://expo.dev/pricing), [Supabase guide](https://docs.expo.dev/guides/using-supabase/)
