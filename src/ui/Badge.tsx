import { useId } from 'react';
import { HONEST } from './tokens';

export type BadgeKind =
    | 'gold' // #1 of the week
    | 'silver' // #2–5
    | 'bronze' // 50+ points that week
    | 'streak' // streak milestones
    | 'star' // other achievements
    | 'verified' // admin-verified identity
    | 'invited' // invited by Dylan
    | 'holder'; // trade badge holder (moderator)

const METAL: Record<BadgeKind, [string, string, string, string]> = {
    gold: [HONEST.goldMetal1, HONEST.goldMetal2, HONEST.goldLight, HONEST.gold],
    silver: [HONEST.silverShadow, HONEST.silverMid, HONEST.starlight, HONEST.silver],
    bronze: [HONEST.goldMetal1, HONEST.emberwood, HONEST.goldFrontier, HONEST.trail],
    streak: [HONEST.nebulaDeep, HONEST.amber, HONEST.goldLight, HONEST.gold],
    star: [HONEST.nebulaDeep, HONEST.nebulaGlow, HONEST.nebulaTint, HONEST.nebulaGlow],
    verified: [HONEST.goldMetal1, HONEST.goldMetal2, HONEST.goldLight, HONEST.gold],
    invited: [HONEST.nebulaDeep, HONEST.nebulaHaze, HONEST.nebulaTint, HONEST.nebulaGlow],
    holder: [HONEST.goldMetal1, HONEST.goldMetal2, HONEST.goldLight, HONEST.gold],
};

const LABEL: Record<BadgeKind, string> = {
    gold: 'Gold badge',
    silver: 'Silver badge',
    bronze: 'Bronze badge',
    streak: 'Streak badge',
    star: 'Achievement',
    verified: 'Verified',
    invited: 'Invited by Dylan',
    holder: 'Badge holder',
};

function starPoints(cx: number, cy: number, outer: number, inner: number, points = 8) {
    return Array.from({ length: points * 2 }, (_, i) => {
        const r = i % 2 === 0 ? outer : inner;
        const a = (Math.PI * i) / points - Math.PI / 2;
        return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    }).join(' ');
}

interface BadgeProps {
    kind: BadgeKind;
    size?: number;
    /** Not earned yet: grey with a shimmer (docs/DESIGN.md §6). */
    locked?: boolean;
    title?: string;
    className?: string;
}

export function Badge({ kind, size = 40, locked = false, title, className = '' }: BadgeProps) {
    const id = useId().replace(/:/g, '');
    const [shadow, mid, light, base] = METAL[kind];
    const label = title ?? LABEL[kind];

    const icon = (() => {
        switch (kind) {
            case 'verified':
                return <path d="M21 33 l7 7 l15 -16" fill="none" stroke={HONEST.success} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />;
            case 'streak':
                return (
                    <path
                        d="M32 15 C36 23 44 26 44 36 A12 12 0 0 1 20 36 C20 29 25 26 26 20 C29 25 30 27 32 28 C33 24 33 20 32 15 Z"
                        fill={`url(#${id}-icon)`}
                    />
                );
            case 'holder':
                return (
                    <>
                        <path d="M32 14 L46 19 V31 C46 40 40 46 32 50 C24 46 18 40 18 31 V19 Z" fill={`url(#${id}-icon)`} />
                        <polygon points={starPoints(32, 31, 7, 3, 5)} fill={HONEST.void} opacity="0.75" />
                    </>
                );
            case 'invited':
                return <polygon points={starPoints(32, 32, 15, 6, 4)} fill={HONEST.nebulaTint} />;
            default:
                return <polygon points={starPoints(32, 32, 15, 6.5, 8)} fill={`url(#${id}-icon)`} />;
        }
    })();

    return (
        <span
            role="img"
            aria-label={locked ? `${label} (locked)` : label}
            title={locked ? `${label} (locked)` : label}
            className={`relative inline-block shrink-0 ${locked ? 'opacity-60 grayscale' : ''} ${className}`}
            style={{ width: size, height: size }}
        >
            <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
                <defs>
                    <linearGradient id={`${id}-rim`} x1="0" y1="1" x2="1" y2="0">
                        <stop offset="0" stopColor={shadow} />
                        <stop offset="0.45" stopColor={mid} />
                        <stop offset="0.7" stopColor={light} />
                        <stop offset="1" stopColor={base} />
                    </linearGradient>
                    <linearGradient id={`${id}-icon`} x1="0" y1="1" x2="0" y2="0">
                        <stop offset="0" stopColor={mid} />
                        <stop offset="0.6" stopColor={base} />
                        <stop offset="1" stopColor={light} />
                    </linearGradient>
                    <radialGradient id={`${id}-face`} cx="0.35" cy="0.3" r="0.8">
                        <stop offset="0" stopColor={HONEST.void3} />
                        <stop offset="1" stopColor={HONEST.voidDeep} />
                    </radialGradient>
                </defs>
                <circle cx="32" cy="32" r="30" fill={`url(#${id}-rim)`} />
                <circle cx="32" cy="32" r="24" fill={`url(#${id}-face)`} />
                <circle cx="32" cy="32" r="24" fill="none" stroke={light} strokeOpacity="0.35" strokeWidth="1" />
                {icon}
                <path d="M12 22 A22 22 0 0 1 30 8" fill="none" stroke={HONEST.starlight} strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
            </svg>
            {locked && <span className="skeleton pointer-events-none absolute inset-0 rounded-full bg-transparent" />}
        </span>
    );
}

export default Badge;
