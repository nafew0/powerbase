import { useId } from 'react';
import { HONEST } from './tokens';
import { P_PATH, P_TRANSFORM, STARBURST_PATH, STARBURST_TRANSFORM } from './brandPaths';

/** The PowerBase mark alone: gold "P" wrapped by the HONEST arc and starburst. */
export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
    const id = useId().replace(/:/g, '');
    return (
        <svg viewBox="80 40 380 380" width={size} height={size} className={className} aria-hidden="true">
            <defs>
                <linearGradient id={`${id}-metal`} x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0.03" stopColor={HONEST.goldDeep} />
                    <stop offset="0.35" stopColor={HONEST.goldMetal2} />
                    <stop offset="0.6" stopColor={HONEST.gold} />
                    <stop offset="0.8" stopColor={HONEST.goldLight} />
                    <stop offset="1" stopColor={HONEST.gold} />
                </linearGradient>
                <linearGradient id={`${id}-flare`} x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0" stopColor={HONEST.goldMetal2} />
                    <stop offset="0.6" stopColor={HONEST.gold} />
                    <stop offset="0.85" stopColor={HONEST.goldPale} />
                    <stop offset="1" stopColor={HONEST.gold} />
                </linearGradient>
            </defs>
            <path d={STARBURST_PATH} transform={STARBURST_TRANSFORM} fill={`url(#${id}-flare)`} />
            <path d={P_PATH} transform={P_TRANSFORM} fillRule="evenodd" fill={`url(#${id}-metal)`} />
        </svg>
    );
}

/** The mark as an app-style tile: bare on Night, on a void pill on Day (docs/DESIGN.md §10). */
export function LogoTile({ size = 32, className = '' }: { size?: number; className?: string }) {
    return (
        <span className={`inline-flex rounded-xl bg-honest-void p-1 dark:bg-transparent dark:p-0 ${className}`}>
            <LogoMark size={size} />
        </span>
    );
}

interface LogoProps {
    /** Height of the mark in px; the wordmark scales with it. */
    size?: number;
    wordmark?: boolean;
    /** "POWERED BY HONEST" under the name. */
    tagline?: boolean;
    className?: string;
}

/**
 * PowerBase logo (approved, docs/DESIGN.md §10): the mark plus "PowerBase" in
 * Bodoni Moda with the gold-metal gradient. Dark backgrounds only; on Day it
 * sits on a void pill.
 */
export function Logo({ size = 32, wordmark = true, tagline = false, className = '' }: LogoProps) {
    return (
        <span className={`inline-flex items-center gap-2 ${className}`} aria-label="PowerBase">
            <LogoTile size={size} />
            {wordmark && (
                <span className="flex flex-col leading-none">
                    <span className="pb-logo-type font-display font-semibold tracking-tight text-gold-metal" style={{ fontSize: size * 0.72 }}>
                        PowerBase
                    </span>
                    {tagline && <span className="pb-logo-type mt-1 font-narrow text-[10px] uppercase tracking-eyebrow text-pb-muted">Powered by HONEST</span>}
                </span>
            )}
        </span>
    );
}

export default Logo;
