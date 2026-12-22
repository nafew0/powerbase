// HONEST palette (docs/DESIGN.md §2). Same values as the web's
// src/ui/tokens.ts; test/tokens.check.ts fails if the two drift apart.
// Components use the theme roles or these names, never a hex value.

export const HONEST = {
    void: '#0e0e14',
    void2: '#1a1a22',
    void3: '#2a2a32',
    voidDeep: '#08080c',
    starlight: '#f5f3ef',
    silver: '#b0b0b8',
    silverShadow: '#55555e',
    silverMid: '#8e8e96',
    gold: '#c1b38d',
    goldLight: '#e2d7bb',
    goldPale: '#efe8d6',
    goldMetal1: '#4f3921',
    goldMetal2: '#958464',
    goldMetal4: '#92805f',
    goldDeep: '#7a6542',
    goldFrontier: '#b78f65',
    emberwood: '#a2682c',
    trail: '#8f5a2e',
    nebulaGlow: '#8b6fc0',
    nebulaHaze: '#5a4a67',
    nebulaDeep: '#2a1f3d',
    nebulaTint: '#b8a4e3',
    nebulaTeal: '#2fa6c8',
    nebulaRose: '#e8708c',
    amber: '#e07040',
    success: '#7fb685',
    warning: '#e8a040',
    danger: '#d9675b',
} as const;

export interface Roles {
    bg: string;
    surface: string;
    raised: string;
    border: string;
    well: string;
    text: string;
    muted: string;
    faint: string;
    accent: string;
    onAccent: string;
    accentText: string;
    spark: string;
    /** Error text: the brand's danger red, shifted until it is readable. */
    error: string;
    /** Success text. */
    good: string;
}

/** Theme roles (docs/DESIGN.md §2.2). Night is the default. */
export const ROLES: Record<'night' | 'day', Roles> = {
    night: {
        bg: HONEST.void,
        surface: HONEST.void2,
        raised: HONEST.void3,
        border: HONEST.void3,
        well: HONEST.voidDeep,
        text: HONEST.starlight,
        muted: HONEST.silver,
        faint: HONEST.silverMid,
        accent: HONEST.gold,
        onAccent: HONEST.void,
        accentText: HONEST.goldLight,
        spark: HONEST.goldPale,
        error: '#eb8f84',
        good: HONEST.success,
    },
    day: {
        bg: HONEST.starlight,
        surface: '#fbfaf7',
        raised: '#ece9e2',
        border: '#e4dfd4',
        well: '#efebe2',
        text: HONEST.void,
        muted: '#5d5c64',
        faint: '#66656d',
        accent: HONEST.goldDeep,
        onAccent: '#fbfaf7',
        accentText: HONEST.goldMetal1,
        spark: HONEST.goldDeep,
        error: '#a8362b',
        good: '#3f6b46',
    },
};

export const CONFETTI = [HONEST.gold, HONEST.goldLight, HONEST.goldFrontier, HONEST.nebulaGlow, HONEST.nebulaTint, HONEST.starlight];

export const LEAGUES = {
    ESMG: HONEST.nebulaGlow,
    SFLBL: HONEST.goldFrontier,
    DFWBL: HONEST.nebulaTeal,
    MIBL: HONEST.nebulaRose,
} as const;

/** Motion (docs/DESIGN.md §7.3). */
export const EASE_OUT = [0.19, 1, 0.22, 1] as const;
export const SPRING_REWARD = { stiffness: 400, damping: 18 } as const;
export const DURATION = { press: 120, small: 300, open: 420, reveal: 700, big: 1400 } as const;

export const RADIUS = { input: 14, card: 20, sheet: 28 } as const;
