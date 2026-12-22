import type { Ref } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import type { BoardRow } from '@/game/contract';
import { Avatar, EASE, StatCounter, useLessMotion } from '@/ui';
import RankChange from './RankChange';

const PLACES = [2, 1, 3];
const LOOK: Record<number, { height: string; avatar: number; number: string; stand: string }> = {
    1: { height: 'h-28 sm:h-36', avatar: 76, number: 'text-5xl sm:text-6xl text-honest-gold', stand: 'pb-podium-gold border-honest-gold/50' },
    2: { height: 'h-20 sm:h-24', avatar: 58, number: 'text-3xl sm:text-4xl text-honest-starlight', stand: 'pb-podium-silver border-honest-silver/25' },
    3: { height: 'h-14 sm:h-16', avatar: 58, number: 'text-2xl sm:text-3xl text-honest-starlight', stand: 'pb-podium-silver border-honest-silver/25' },
};

/** The top three. When places change, people slide from stand to stand (FLIP, 420 ms). */
export function Podium({ rows, moves, meRef }: { rows: BoardRow[]; moves: Map<string, number>; meRef: Ref<HTMLElement> }) {
    const lessMotion = useLessMotion();
    return (
        <ol className="mx-auto flex max-w-lg items-end justify-center gap-2 sm:gap-4">
            {PLACES.map(place => {
                const row = rows.find(item => item.rank === place);
                const look = LOOK[place];
                return (
                    <li key={place} className="relative flex min-w-0 flex-1 flex-col items-center" style={{ order: PLACES.indexOf(place) }}>
                        {place === 1 && row && <span className="pb-spotlight pointer-events-none absolute -top-10 bottom-0 left-1/2 w-[170%] -translate-x-1/2" aria-hidden="true" />}
                        {row ? (
                            <motion.div
                                key={row.user_id}
                                layoutId={lessMotion ? undefined : `podium-${row.user_id}`}
                                transition={{ duration: 0.42, ease: EASE.out }}
                                className="relative flex w-full min-w-0 flex-col items-center"
                            >
                                <Link
                                    ref={row.is_me ? (meRef as Ref<HTMLAnchorElement>) : undefined}
                                    to={`/profile/${row.username}`}
                                    className="flex w-full min-w-0 flex-col items-center rounded-2xl px-1 pb-2 pt-1"
                                >
                                    <Avatar name={row.display_name} src={row.avatar_url} size={look.avatar} tier={place === 1 ? 'gold' : 'silver'} />
                                    <span className="mt-3 w-full truncate text-center text-sm font-semibold text-honest-starlight">{row.is_me ? 'You' : row.display_name}</span>
                                    <span className="flex items-center text-sm text-honest-silver">
                                        <StatCounter value={row.points} className="font-semibold text-honest-gold" />&nbsp;pts
                                    </span>
                                    {(moves.has(row.user_id) || row.previous_rank !== row.rank) && <span className="mt-0.5"><RankChange row={row} moved={moves.get(row.user_id)} /></span>}
                                </Link>
                            </motion.div>
                        ) : (
                            <span className="mb-3 flex flex-col items-center text-center text-xs text-honest-silver">
                                <span className="mb-2 rounded-full border border-dashed border-honest-silver/50" style={{ width: look.avatar, height: look.avatar }} aria-hidden="true" />
                                This place is open
                            </span>
                        )}
                        <div className={`flex w-full items-start justify-center rounded-t-2xl border border-b-0 pt-2 ${look.height} ${look.stand}`}>
                            <span className={`font-display num ${look.number}`}>{place}</span>
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

export default Podium;
