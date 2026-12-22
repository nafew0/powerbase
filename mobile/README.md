# PowerBase mobile app

One Expo (React Native) app for iPhone and Android. Plan: `docs/MOBILE_PLAN.md`. Approved design: `docs/design/mobile/`.

```bash
npm install
npm run ios          # opens the app in the iOS simulator (Expo Go)
npm run check        # types and tests
npm run bundle       # proves that both platforms still build
npx expo run:ios     # the real app build, needed for push and the app icon
```

- `src/app/`: screens (Expo Router). `src/ui/`: the design kit. `src/game/`: rewards. `src/theme/`: Night and Day. `src/api/`: every database and server call.
- `/design-kit` shows every component (development only).
- Icons are added one by one in `src/ui/icons.ts`. Importing the whole package doubles the app's size.
- `APP_VARIANT` is `development`, `preview` or `production`. The app IDs in `app.config.ts` are temporary.
- `npm run icons` rebuilds the app icons from `scripts/brand/icon.svg`.
