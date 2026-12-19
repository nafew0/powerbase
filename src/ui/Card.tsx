import type { HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
    /** Border turns gold on hover, for clickable cards. */
    interactive?: boolean;
    padded?: boolean;
}

/** Cards (docs/DESIGN.md §4): border for depth, 16 px radius, no shadow. */
export function Card({ interactive = false, padded = true, className = '', ...props }: CardProps) {
    return <div className={`${interactive ? 'card-hover cursor-pointer' : 'card'} ${padded ? 'p-5' : ''} ${className}`} {...props} />;
}

export default Card;
