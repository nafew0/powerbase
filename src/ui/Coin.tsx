import { useId } from 'react';
import { HONEST } from './tokens';

/** The gold PowerBase coin: points, the top-bar pill and flying rewards. */
export function Coin({ size = 18, className = '' }: { size?: number; className?: string }) {
    const id = useId().replace(/:/g, '');
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
            <defs>
                <linearGradient id={`${id}-coin`} x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0" stopColor={HONEST.goldMetal1} />
                    <stop offset="0.4" stopColor={HONEST.goldMetal2} />
                    <stop offset="0.7" stopColor={HONEST.goldLight} />
                    <stop offset="1" stopColor={HONEST.gold} />
                </linearGradient>
            </defs>
            <circle cx="12" cy="12" r="11" fill={`url(#${id}-coin)`} />
            <circle cx="12" cy="12" r="8" fill="none" stroke={HONEST.goldMetal1} strokeOpacity="0.45" strokeWidth="1.2" />
            <path d="M12 7.2 L13.3 10.7 L16.8 12 L13.3 13.3 L12 16.8 L10.7 13.3 L7.2 12 L10.7 10.7 Z" fill={HONEST.goldMetal1} fillOpacity="0.6" />
            <path d="M5.5 9 A7 7 0 0 1 10 5" fill="none" stroke={HONEST.starlight} strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
    );
}

export default Coin;
