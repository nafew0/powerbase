import { useState } from 'react';
import { Badge, type BadgeKind } from './Badge';
import { HONEST } from './tokens';

type Tier = 'gold' | 'silver' | 'bronze' | null;

const RING: Record<Exclude<Tier, null>, string> = {
    gold: HONEST.gold,
    silver: HONEST.silver,
    bronze: HONEST.goldFrontier,
};

interface AvatarProps {
    name: string;
    src?: string | null;
    size?: number;
    /** Best weekly badge: colours the ring (docs/DESIGN.md §6). */
    tier?: Tier;
    marks?: Array<Extract<BadgeKind, 'verified' | 'invited' | 'holder'>>;
    online?: boolean;
    className?: string;
}

/** Member avatar with a badge ring, small identity marks and an online dot. */
export function Avatar({ name, src, size = 40, tier = null, marks = [], online = false, className = '' }: AvatarProps) {
    const initials = name.split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase() || '?';
    const [failed, setFailed] = useState<string | null>(null);
    const ring = tier ? RING[tier] : undefined;
    const markSize = Math.max(14, Math.round(size * 0.36));

    return (
        <span className={`relative inline-flex shrink-0 ${className}`} style={{ width: size, height: size }}>
            <span
                className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-pb-raised font-semibold text-pb-text"
                style={{
                    fontSize: size * 0.38,
                    boxShadow: ring ? `0 0 0 2px ${HONEST.void}, 0 0 0 4px ${ring}` : undefined,
                }}
            >
                {src && src !== failed
                    ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(src)} className="h-full w-full object-cover" />
                    : <span aria-hidden="true">{initials}</span>}
            </span>
            {marks.length > 0 && (
                <span className="absolute -bottom-1 -right-1 flex">
                    {marks.map(mark => (
                        <Badge key={mark} kind={mark} size={markSize} />
                    ))}
                </span>
            )}
            {online && (
                <span className="absolute right-0 top-0 h-3 w-3 animate-pulse-dot rounded-full border-2 border-pb-bg bg-success" role="img" aria-label="Online" />
            )}
        </span>
    );
}

export default Avatar;
