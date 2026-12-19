// HONEST palette for places where CSS variables cannot reach: canvas
// (confetti), SVG gradient stops and the Web Audio engine's visual partners.
// Mirrors docs/DESIGN.md §2. Components styled with classes must use the
// Tailwind tokens (`pb-*`, `honest-*`) instead of these values.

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

/** Confetti uses HONEST colours only (docs/DESIGN.md §7.4). */
export const CONFETTI_COLORS = [
    HONEST.gold,
    HONEST.goldLight,
    HONEST.goldFrontier,
    HONEST.nebulaGlow,
    HONEST.nebulaTint,
    HONEST.starlight,
];

/** Motion tokens (docs/DESIGN.md §7.3) for the `motion` library. */
export const EASE = {
    out: [0.19, 1, 0.22, 1] as const,
    outSoft: [0.33, 1, 0.68, 1] as const,
    inOut: [0.65, 0, 0.35, 1] as const,
};

export const SPRING_REWARD = { type: 'spring', stiffness: 400, damping: 18 } as const;

export const DURATION = {
    press: 0.12,
    hover: 0.2,
    small: 0.3,
    open: 0.42,
    reveal: 0.7,
    big: 1.4,
} as const;

/** League accent colours (docs/DESIGN.md §2.3): chip edges and dots only. */
export const LEAGUE_COLORS: Record<string, string> = {
    ESMG: HONEST.nebulaGlow,
    SFLBL: HONEST.goldFrontier,
    DFWBL: HONEST.nebulaTeal,
    MIBL: HONEST.nebulaRose,
};
