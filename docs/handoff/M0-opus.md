# M0: mobile setup and design kit (Opus, 23 December 2026)

## What changed

- `mobile/`: the Expo app (SDK 58, React Native 0.88) with its own `package.json`. It opens on a five-tab shell with the horizon tab bar.
- The approved design as native components: planets, arcs with the spark, badges, coin, flame, logo, sky, buttons, confetti and vibration, in Night and Day.
- `docs/design/mobile/`: the approved design's source and an overview picture.
- Brand icons for iOS and Android, and three app versions (development, preview, production) with temporary IDs.

## How to test

`cd mobile && npm install && npm run check && npm run ios`, then Me → Design kit.

Checked in the iOS 27.3 simulator (iPhone 18 Pro): Welcome, all five tabs, the design kit in both themes, confetti, screen reader labels. Tests keep the colours and logo equal to the web's and check text contrast in both themes.

![Day theme](M0/day.jpg)

## Moved from M0 to the phase that needs it

Email-code sign-in and photo upload (M1), a formatted web post (M2), a live chat message (M3), MP4, MOV and WebM playback (M4). Each is proven there with the real screen instead of a throwaway one.

## Known gaps

- Android is only checked by building its bundle. The emulator is not set up yet (Nafew chose to wait, 23 December).
- Not tried on a real phone.
