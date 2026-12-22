// PowerBase feature flags.
//
// Every PowerBase screen is registered in App.tsx, the navigation and the
// admin menu from Phase 0, behind one of these flags, so feature phases only
// fill in their `src/features/<feature>/` folder and never edit shell files.
//
// A flag is read from `VITE_FEATURE_<NAME>` ("true"/"false"). When the
// variable is not set, PowerBase features are ON in development (so stubs
// and work in progress are reachable locally) and OFF in production builds
// until the release sets them. Roost features kept for v1 (chat) default to
// ON everywhere. Roost features hidden for v1 default to OFF everywhere: their
// code, routes, tables and server routers all stay in the repository and come
// back by setting the flag (docs/DEV_PLAN.md §2). Nothing from Roost is deleted.
//
// These flags only decide what the app shows. Anything that protects data
// must also be enforced in the database (AGENTS.md, security invariants).

type EnvValue = string | boolean | undefined;

function flag(value: EnvValue, defaultValue: boolean): boolean {
    if (value === undefined || value === '') return defaultValue;
    return value === true || value === '1' || String(value).toLowerCase() === 'true';
}

const env = import.meta.env;
const inDevelopment = Boolean(env.DEV);
const powerbase = (value: EnvValue) => flag(value, inDevelopment);
const keptFromRoost = (value: EnvValue) => flag(value, true);
const hiddenInV1 = (value: EnvValue) => flag(value, false);

export const PB_FEATURES = {
    // Member-facing PowerBase features (phase in brackets)
    join: powerbase(env.VITE_FEATURE_JOIN), // P3 Astra
    leagues: powerbase(env.VITE_FEATURE_LEAGUES), // P2 Astra
    directory: powerbase(env.VITE_FEATURE_DIRECTORY), // P4 Astra
    contacts: powerbase(env.VITE_FEATURE_CONTACTS), // P4 Astra
    requests: powerbase(env.VITE_FEATURE_REQUESTS), // P7 Astra
    alerts: powerbase(env.VITE_FEATURE_ALERTS), // P8 Astra
    me: powerbase(env.VITE_FEATURE_ME), // P6 Opus
    library: powerbase(env.VITE_FEATURE_LIBRARY), // P9 Opus
    howItWorks: powerbase(env.VITE_FEATURE_HOW_IT_WORKS), // P9 Opus

    // Admin screens
    adminApplications: powerbase(env.VITE_FEATURE_ADMIN_APPLICATIONS), // P3 Astra
    adminInvites: powerbase(env.VITE_FEATURE_ADMIN_INVITES), // P3 Astra
    adminQr: powerbase(env.VITE_FEATURE_ADMIN_QR), // P3 Astra
    adminLeagues: powerbase(env.VITE_FEATURE_ADMIN_LEAGUES), // P2 Astra
    adminBadges: powerbase(env.VITE_FEATURE_ADMIN_BADGES), // P4 Astra
    adminPoints: powerbase(env.VITE_FEATURE_ADMIN_POINTS), // P5 Astra
    adminWeekOne: powerbase(env.VITE_FEATURE_ADMIN_WEEK_ONE), // P5 Astra
    adminRequests: powerbase(env.VITE_FEATURE_ADMIN_REQUESTS), // P7 Astra
    adminReports: powerbase(env.VITE_FEATURE_ADMIN_REPORTS), // P8 Astra
    adminMetrics: powerbase(env.VITE_FEATURE_ADMIN_METRICS), // P9 Opus

    // Password sign-in and sign-up (Roost's screens). PowerBase signs in with
    // an emailed code (P3); the password screens stay for local work and are
    // off in production unless this is set.
    passwordAuth: powerbase(env.VITE_FEATURE_PASSWORD_AUTH), // P3 Astra

    // Development only: never shipped
    designKit: inDevelopment, // P1 Opus

    // Roost features kept for v1
    messages: keptFromRoost(env.VITE_FEATURE_MESSAGES), // direct chat, open to every member
    calendar: keptFromRoost(env.VITE_FEATURE_CALENDAR), // events with answers; admins and group managers add them
    classrooms: keptFromRoost(env.VITE_FEATURE_CLASSROOMS), // courses with modules and lessons, created by admins

    // Roost features hidden for v1 (docs/DEV_PLAN.md §2). Hidden, not deleted.
    explore: hiddenInV1(env.VITE_FEATURE_EXPLORE),
    showcase: hiddenInV1(env.VITE_FEATURE_SHOWCASE),
    roadmap: hiddenInV1(env.VITE_FEATURE_ROADMAP),
    liveRoom: hiddenInV1(env.VITE_FEATURE_LIVE_ROOM),
    activations: hiddenInV1(env.VITE_FEATURE_ACTIVATIONS), // stores WordPress passwords in plain text: fix before turning on
    // Stripe, premium membership, the Upgrade page and admin Subscriptions.
    // While this is off there are no paid tiers: pages Roost kept for premium
    // members are open to every signed-in member.
    payments: hiddenInV1(env.VITE_FEATURE_PAYMENTS),
} as const;

export type PbFeature = keyof typeof PB_FEATURES;

export function isPbFeatureOn(feature: PbFeature): boolean {
    return PB_FEATURES[feature];
}
