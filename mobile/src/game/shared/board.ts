// Copied from src/features/leaderboard/board.ts by scripts/sync-game.mjs. Change it there.
import type { BoardRow } from './contract.ts';

/** Places gained since the last read of the board; losses are negative. A newcomer above others counts as a gain. */
export function rankMoves(before: BoardRow[] | undefined, after: BoardRow[]): Map<string, number> {
    const moves = new Map<string, number>();
    if (!before) return moves;
    const old = new Map(before.map(row => [row.user_id, row.rank]));
    for (const row of after) {
        // The board may be cut at the top five, so below its end nothing is known.
        const was = old.get(row.user_id) ?? Math.max(row.rank, before.length + 1);
        if (was !== row.rank) moves.set(row.user_id, was - row.rank);
    }
    return moves;
}

/** What it takes to move up. Equal points go to whoever had them first, so it takes one more. */
export function nextPlace(rows: BoardRow[]): { me: BoardRow; ahead?: { name: string; points: number }; lead?: number } | null {
    const at = rows.findIndex(row => row.is_me);
    if (at < 0) return null;
    const me = rows[at];
    const above = rows[at - 1];
    if (above && above.rank === me.rank - 1) return { me, ahead: { name: above.display_name, points: above.points - me.points + 1 } };
    const below = rows[at + 1];
    return me.rank === 1 && below ? { me, lead: me.points - below.points } : { me };
}

/** "5 days left", "7 hours left" until the week closes. */
export function timeLeft(endsAt: string, now = Date.now()): string {
    const hours = Math.max(0, (new Date(endsAt).getTime() - now) / 3_600_000);
    if (hours < 1) return 'closing now';
    const [count, unit] = hours >= 48 ? [Math.floor(hours / 24), 'day'] : [Math.floor(hours), 'hour'];
    return `${count} ${unit}${count === 1 ? '' : 's'} left`;
}
