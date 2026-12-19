import type { ReactNode } from 'react';
import { LEAGUE_COLORS } from './tokens';

interface ChipProps {
    children: ReactNode;
    /** League acronym (ESMG, SFLBL, DFWBL, MIBL): adds its colour edge. */
    league?: string;
    selected?: boolean;
    onClick?: () => void;
    icon?: ReactNode;
    title?: string;
    className?: string;
}

/** League, trade and area chips (docs/DESIGN.md §6). League colour shows only as an edge. */
export function Chip({ children, league, selected = false, onClick, icon, title, className = '' }: ChipProps) {
    const edge = league ? LEAGUE_COLORS[league] : undefined;
    const classes = `inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-sm transition-colors duration-200 ${
        selected
            ? 'border-pb-accent bg-pb-accent/15 text-pb-accent-text'
            : 'border-pb-border bg-pb-surface text-pb-muted hover:text-pb-text'
    } ${className}`;
    const style = edge ? { boxShadow: `inset 3px 0 0 ${edge}` } : undefined;
    const content = (
        <>
            {icon}
            {children}
        </>
    );
    return onClick ? (
        <button type="button" className={classes} style={style} onClick={onClick} aria-pressed={selected} title={title}>
            {content}
        </button>
    ) : (
        <span className={classes} style={style} title={title}>
            {content}
        </span>
    );
}

export default Chip;
