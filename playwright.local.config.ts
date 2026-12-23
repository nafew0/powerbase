import { defineConfig, devices } from '@playwright/test';
import './e2e/support/stack';

// The suite of scripts/dev/e2e.sh: `npm run test:e2e:local`. docs/TESTING.md explains it.
// Start it through the script. It prepares the database, the builds and the servers.

const run = process.env.E2E_RUN!;
// Nothing outside this Mac is asked for, so a test cannot depend on the internet.
const launchOptions = { args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1'] };

export default defineConfig({
    testDir: './e2e',
    // live-demo*: Roost's own tests. They need Roost's public demo site, its sample members and
    // its colours, which PowerBase does not have. They stay for the day we take changes from Roost.
    testIgnore: ['**/live-demo*.spec.ts'],
    outputDir: `${run}/results`,
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    // A test that passes the second time has a problem too. It should be seen, not hidden.
    retries: 0,
    // Four browsers on a ten-core Mac leave room for the database and for other work.
    workers: Number(process.env.E2E_WORKERS) || 4,
    // Patient, because the Mac is shared: with other builds running, a page can need 20 seconds.
    // Waiting ends as soon as the thing is there, so a quiet computer is not slower for it.
    timeout: 120_000,
    expect: { timeout: 30_000 },
    reporter: [['list'], ['html', { outputFolder: `${run}/report`, open: 'never' }]],
    use: {
        baseURL: process.env.E2E_WEB_URL,
        locale: 'en-US',
        timezoneId: 'America/New_York',
        trace: 'retain-on-failure',
        // The trace has a picture of every step. Extra screenshots made each failure wait for its time limit.
        screenshot: 'off',
        actionTimeout: 30_000,
        launchOptions,
    },
    projects: [
        {
            name: 'desktop',
            testMatch: 'flows/**/*.spec.ts',
            use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, launchOptions },
        },
        {
            // Only the tests tagged @phone: the flows whose layout is different on a phone.
            name: 'phone',
            testMatch: 'flows/**/*.spec.ts',
            grep: /@phone/,
            use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, launchOptions },
        },
        {
            // The same build with VITE_FEATURE_PASSWORD_AUTH on.
            name: 'password',
            testMatch: ['password.spec.ts', 'auth.spec.ts', 'branding.spec.ts', 'local-admin.spec.ts'],
            use: { ...devices['Desktop Chrome'], baseURL: process.env.E2E_PASSWORD_WEB_URL, launchOptions },
        },
    ],
});
