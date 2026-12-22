import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useGame } from '@/game/RewardProvider';
import { Avatar, Button, Card, EASE, Skeleton, StatCounter, useLessMotion } from '@/ui';
import { timeLeft, useBoard } from './board';
import RankChange from './RankChange';

/** This week's top five, live, for the right rail (docs/DESIGN.md §8). The member's own row follows when it is lower. */
export function TopFiveCard() {
    const { rows, moves, failed, reload } = useBoard('week', undefined, 5);
    const { game } = useGame();
    const lessMotion = useLessMotion();

    return (
        <Card className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg text-pb-text">Top five this week</h2>
                {game && <span className="text-xs text-pb-muted num">{timeLeft(game.week_ends_at)}</span>}
            </div>
            {failed ? (
                <p className="flex items-center justify-between gap-2 text-sm text-pb-muted">The board could not load.<Button variant="ghost" size="sm" onClick={reload}>Try again</Button></p>
            ) : !rows ? (
                <div className="space-y-3">{[1, 2, 3, 4, 5].map(n => <Skeleton key={n} className="h-8 w-full" />)}</div>
            ) : rows.length === 0 ? (
                <p className="text-sm text-pb-muted">Nobody has points yet this week. The first post takes first place.</p>
            ) : (
                <ol className="-mx-2">
                    <AnimatePresence initial={false}>
                        {rows.map(row => (
                            <motion.li
                                key={row.user_id}
                                layout={lessMotion ? false : 'position'}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.42, ease: EASE.out }}
                                className={row.rank > 5 ? 'mt-1 border-t border-pb-border pt-1' : ''}
                            >
                                <Link
                                    to={`/profile/${row.username}`}
                                    className={`flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm transition-colors hover:bg-pb-raised/60 ${(moves.get(row.user_id) ?? 0) > 0 ? 'bg-pb-accent/15' : row.is_me ? 'bg-pb-raised/50' : ''}`}
                                >
                                    <span className={`w-6 shrink-0 whitespace-nowrap text-center font-display text-base num ${row.rank === 1 ? 'text-pb-accent-text' : 'text-pb-muted'}`}>{row.rank}</span>
                                    <Avatar name={row.display_name} src={row.avatar_url} size={28} />
                                    <span className="min-w-0 flex-1 truncate font-medium text-pb-text">{row.is_me ? 'You' : row.display_name}</span>
                                    <RankChange row={row} moved={moves.get(row.user_id)} />
                                    <StatCounter value={row.points} className="shrink-0 font-semibold text-pb-accent-text" />
                                </Link>
                            </motion.li>
                        ))}
                    </AnimatePresence>
                </ol>
            )}
            <Link to="/leaderboard" className="block py-1 text-sm font-medium text-pb-accent-text hover:underline">Full leaderboard</Link>
        </Card>
    );
}

export default TopFiveCard;
