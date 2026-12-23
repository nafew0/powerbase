# Testing PowerBase

Four kinds of tests. Each finds a different kind of mistake.

| Tests | What they protect | Command | Time |
| --- | --- | --- | --- |
| Unit | Small functions and components in `src/` | `npm run test:run` | Seconds |
| Database | Every rule and every "cannot": who reads what, points, requests, moderation | `scripts/dev/db-test.sh --alt` | Seconds, after a reset |
| Server | Emails, file deletion, phone notifications | `npm run build:server`, then `cd server && node --test test/*.cjs` | Seconds |
| Browser | The main flows, as members and admins do them | `npm run test:e2e:local` | 5 minutes on a quiet Mac, up to 10 on a busy one |

The phone app has its own checks in `mobile/` (docs/MOBILE_PLAN.md).

## What to run when

| Moment | Run |
| --- | --- |
| Before every commit | `npm run check` (types, lint, unit tests) |
| You changed a migration or `seed.sql` | A reset, then the database tests |
| You changed `server/` | The server tests |
| You changed a screen | The browser tests of that flow: `npm run test:e2e:local -- requests` |
| Before a merge and before every release | All four |

## Browser tests

```bash
npm run test:e2e:local                         # everything, on the alt stack (553xx)
npm run test:e2e:local -- --stack opus         # on the opus stack (563xx)
npm run test:e2e:local -- requests chat        # only these files
npm run test:e2e:local -- -g "badge holder"    # only tests with these words in their name
npm run test:e2e:local -- --project phone      # only the phone
```

`--stack`, `--keep-data` and `--keep-build` come first. Everything after them goes to Playwright.

The script (`scripts/dev/e2e.sh`) does all of this:

1. Starts the stack if it is off, and **resets its database once**. Everything you had in that stack is gone.
2. Builds the web app twice, as a release (`e2e/release.env`) and with the password screens on, and the API.
3. Starts them on ports of their own, so your dev servers can keep running.
4. Runs the tests in four browsers at a time.
5. Stops what it started, also after Ctrl+C.

It refuses the default stack (543xx) and anything that is not on this computer. Emails go to the stack's Mailpit. The test browser cannot reach the internet.

If the computer is busy with other work, use fewer browsers: `E2E_WORKERS=2 npm run test:e2e:local`. A step that takes more than 30 seconds fails.

### Where things are

| Place | What |
| --- | --- |
| `e2e/flows/` | One file per flow. Run on desktop (1440 px); tests with `@phone` in the name also run at 375 px |
| `e2e/support/` | Members, database, email and pictures for the tests |
| `e2e/password.spec.ts`, `auth`, `branding`, `local-admin` | Run against the build with password sign-in |
| `e2e/live-demo*.spec.ts` | Roost's tests of Roost's public demo. Not part of the run: they need that site, its members and its colours. Kept for the day we take changes from Roost |
| `e2e/posts.spec.ts` | For a staging site with a test account. `flows/feed.spec.ts` covers the same locally |
| `.e2e/` | Builds, logs and the report. Not in git |

### Write a test

```ts
import { expect, post, test, unique, writePost } from '../support/test';

test('a member finds a post by its title @phone', async ({ member, open }) => {
    const maya = await member({ name: 'Maya', leagues: ['sflbl'] });
    const title = `Opening day ${unique()}`;
    await writePost(maya, title);
    const page = await open(maya, '/');
    await expect(post(page, title)).toBeVisible();
});
```

- **Make your own people and things.** `member()` makes a new approved member; `member({ role: 'admin' })` an admin; `status: 'applicant'` someone who waits. `newTrade()` makes a trade and an area nobody else uses. Put `unique()` in every title. Tests run at the same time and in any order.
- **Never count everything.** Other tests add posts, applications and reports meanwhile. Look for yours. In a feed, `seePost()` scrolls to it.
- **Keep away from things that reach everyone**, such as an announcement or event for the whole community. Use a private classroom (see `calendar.spec.ts`).
- **Arrange with the database, act through the screen.** `maya.api` is the app's own connection, signed in as Maya. `sql()` may do anything, for example move a request back by a day. `job('run_request_jobs()')` runs a scheduled job now.
- **Find things by role and label**, as a member with a screen reader does. If something has no name, give it one in the app instead of a test id.
- **Never wait for a number of seconds.** `await expect(…)` waits until it is true. Use `expect.poll()` for the database.
- `open()` fails the test when the page throws an error or a server answers 500, even if the screen looks right.
- Pages open with reduced motion. For coins and confetti: `open(maya, '/', { motion: true })`.
- **See your test fail once.** Break the line it protects, run it, and put the line back.

While writing, skip the slow part: `npm run test:e2e:local -- --keep-data --keep-build requests`. After a change in `src/` leave out `--keep-build`. Add `--headed` or `--debug` to watch.

### Read a failure

1. The list ends with the failed tests, each with the line and what it waited for.
2. Open the report: `npx playwright show-report .e2e/report`. Each failure has one recording (trace) for every browser it used, with the member's name: every step with a picture before and after it, the requests and the console.
3. `errors in the page or from the server` means the steps passed but something behind them broke. The message says who, where and what.
4. `not ready to test`, or the script stops early: look in `.e2e/logs/` (`reset.log`, `build-web.log`, `api.log`).

| You see | Usually |
| --- | --- |
| One test fails, every time | The app changed. If on purpose, change the test in the same commit |
| Many tests wait for the first page | The computer is too busy, or Docker is. Look at `uptime` and use fewer workers |
| `Port 5185 is in use` | Another run is still going |
| Points or streaks are wrong around midnight in New York | The day changed during the test. Run it again |
| `first load stays under 235 kB` | A page now loads a library at the start. Load it with `lazy()` where it is used |
| An axe finding | The message has the rule and the element. Fix the app, not the test |

There are no automatic second tries. A test that fails now and then has a problem: find it.

## Database tests

One file per phase in `supabase/tests/`, written with pgTAP. They need a fresh reset and the local admin, and roll back everything they do.

```bash
export ALT_NAME=opus     # or leave it out for the alt stack
scripts/dev/alt-supabase.sh db reset
ADMIN_EMAIL=admin@example.test scripts/dev/create-local-admin.sh --alt
scripts/dev/db-test.sh --alt              # all of them, at the same time
scripts/dev/db-test.sh --alt p7_requests  # one
```

Run them **before** the browser tests, or after another reset: some look at exact lists of the demo members. A rule belongs here first, with every way around it. The browser tests only show that the screens use it.
