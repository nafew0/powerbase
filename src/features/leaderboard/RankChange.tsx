import { ArrowDown, ArrowUp } from 'lucide-react';
import type { BoardRow } from '@/game/contract';

interface RankChangeProps {
    row: BoardRow;
    /** Places won or lost a moment ago; stands out for five seconds. */
    moved?: number;
}

/**
 * The arrow beside a place. It compares with the place at midnight, New York time, on
 * the same board. While a member moves, it shows that move instead.
 */
export function RankChange({ row, moved }: RankChangeProps) {
    const today = row.previous_rank === null ? null : row.previous_rank - row.rank;
    const places = moved || today;
    if (!places) {
        const isNew = row.previous_rank === null;
        return <span className="w-8 shrink-0 text-center text-xs text-pb-muted" title={isNew ? 'New on the board today' : 'Same place as at midnight'}>{isNew ? 'new' : '–'}</span>;
    }
    const Arrow = places > 0 ? ArrowUp : ArrowDown;
    const count = Math.abs(places);
    const text = `${places > 0 ? 'Up' : 'Down'} ${count} ${count === 1 ? 'place' : 'places'} ${moved ? 'just now' : 'today'}`;
    return (
        <span
            className={`flex w-8 shrink-0 items-center justify-center gap-0.5 rounded-full py-0.5 text-xs font-semibold num transition-colors duration-420 ${
                moved ? (places > 0 ? 'bg-pb-accent text-pb-on-accent' : 'bg-pb-raised text-pb-text') : places > 0 ? 'text-pb-accent-text' : 'text-pb-muted'
            }`}
            title={text}
        >
            <Arrow className="h-3 w-3" aria-hidden="true" />
            <span aria-hidden="true">{count}</span>
            <span className="sr-only">{text}</span>
        </span>
    );
}

export default RankChange;
