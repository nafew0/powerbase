// PowerBase feature flags.
//
// Every PowerBase screen is registered in App.tsx, the navigation and the
// admin menu from Phase 0, behind one of these flags, so feature phases only
// fill in their `src/features/<feature>/` folder and never edit shell files.
//
// A flag is read from `VITE_FEATURE_<NAME>` ("true"/"false"). When the
// variable is not set, PowerBase features are ON in development (so stubs
// and work in progress are reachable locally) and OFF in production builds
// until the release sets them. Roost features hidden for v1 default to OFF
// everywhere.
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

    // Development only: never shipped
    designKit: inDevelopment, // P1 Opus

    // Roost features hidden for v1 (docs/DEV_PLAN.md §2)
    explore: hiddenInV1(env.VITE_FEATURE_EXPLORE),
    calendar: hiddenInV1(env.VITE_FEATURE_CALENDAR),
    messages: hiddenInV1(env.VITE_FEATURE_MESSAGES),
} as const;

export type PbFeature = keyof typeof PB_FEATURES;

export function isPbFeatureOn(feature: PbFeature): boolean {
    return PB_FEATURES[feature];
}
