import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { Link, useParams } from 'react-router-dom';
import { useGame } from '@/game/RewardProvider';
import type { BoardRow } from '@/game/contract';
import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';
import { Avatar, Badge, Button, Card, Chip, EASE, EmptyState, LEAGUE_COLORS, NightPanel, Skeleton, StatCounter, Tabs, useLessMotion } from '@/ui';
import { nextPlace, timeLeft, useBoard, type Period } from './board';
import Podium from './Podium';
import RankChange from './RankChange';

type League = Pick<Tables<'groups'>, 'id' | 'name' | 'slug' | 'description'>;

// docs/REWARD_CONTRACT.md §1
const EARNING = [
    { points: '+5', title: 'Write a post', detail: 'Up to 3 a day.' },
    { points: '+3', title: 'Comment on a member’s post', detail: '20 characters or more, up to 10 a day.' },
    { points: '+1', title: 'Post every day', detail: 'Your first post of the day adds a point for each day of your streak before it.' },
    { points: '+5', title: 'Your first comment ever', detail: 'Once, on top of the 3.' },
];

const ORDER = Object.keys(LEAGUE_COLORS);

/** The leagues this member can open. */
function useLeagues() {
    const [leagues, setLeagues] = useState<League[] | null>(null);
    useEffect(() => {
        let active = true;
        void supabase.from('groups').select('id, name, slug, description').eq('kind', 'league').order('name')
            .then(({ data }) => { if (active) setLeagues((data ?? []).sort((a, b) => ORDER.indexOf(a.name) - ORDER.indexOf(b.name))); });
        return () => { active = false; };
    }, []);
    return leagues;
}

/** True while the element is on screen, below the top bar and above the phone tabs. */
function useOnScreen(): [(element: HTMLElement | null) => void, boolean] {
    const [element, setElement] = useState<HTMLElement | null>(null);
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        if (!element) return;
        const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '-64px 0px -72px 0px', threshold: 0.6 });
        observer.observe(element);
        return () => observer.disconnect();
    }, [element]);
    return [setElement, !element || visible];
}

function chase(rows: BoardRow[]): string {
    const place = nextPlace(rows);
    if (place?.ahead) return `${place.ahead.points} more to pass ${place.ahead.name}`;
    if (place?.lead !== undefined) return place.lead ? `You lead by ${place.lead}` : 'Tied, and you got there first';
    return place?.me.rank === 1 ? 'You lead the board' : '';
}

export default function LeaderboardPage() {
    const { slug } = useParams<{ slug?: string }>();
    const leagues = useLeagues();
    const league = slug ? leagues?.find(item => item.slug === slug || item.id === slug) : undefined;
    const [period, setPeriod] = useState<Period>('week');

    if (slug && leagues && !league) {
        return <EmptyState className="py-24" title="This league does not exist, or it is private." action={<Link className="btn-primary" to="/leaderboard">See the community board</Link>} />;
    }

    return (
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="eyebrow">{league ? 'League board' : 'Community board'}</p>
                    <h1 className="mt-1 text-2xl text-pb-text">{league ? `${league.name} leaderboard` : 'Leaderboard'}</h1>
                </div>
                <Tabs value={period} onChange={setPeriod} tabs={[{ value: 'week', label: 'This week' }, { value: 'all', label: 'All time' }]} />
            </header>

            <nav aria-label="Boards" className="mt-4 flex flex-wrap gap-1.5 sm:gap-2">
                <Link to="/leaderboard" aria-current={slug ? undefined : 'page'}><Chip selected={!slug} className="min-h-11">All</Chip></Link>
                {leagues?.map(item => (
                    <Link key={item.id} to={`/leagues/${item.slug}/leaderboard`} aria-current={league?.id === item.id ? 'page' : undefined}>
                        <Chip league={item.name} title={item.description ?? item.name} selected={league?.id === item.id} className="min-h-11">{item.name}</Chip>
                    </Link>
                ))}
            </nav>

            {!slug || league
                ? <BoardView key={league?.id ?? 'all'} period={period} league={league} />
                : <Skeleton className="mt-6 h-96 w-full" rounded="rounded-3xl" />}
        </div>
    );
}

function BoardView({ period, league }: { period: Period; league?: League }) {
    const { rows, moves, failed, reload } = useBoard(period, league?.id);
    const { game } = useGame();
    const lessMotion = useLessMotion();
    const [meElement, setMeElement] = useState<HTMLElement | null>(null);
    const [watchMe, meVisible] = useOnScreen();
    const meRef = useCallback((element: HTMLElement | null) => { setMeElement(element); watchMe(element); }, [watchMe]);
    const me = rows?.find(row => row.is_me);
    const placeText = rows ? chase(rows) : '';
    const week = period === 'week';

    return (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="min-w-0">
                {failed ? (
                    <Card><EmptyState title="The board could not load." action={<Button onClick={reload}>Try again</Button>} /></Card>
                ) : !rows ? (
                    <div className="space-y-3" aria-label="Loading the leaderboard">
                        <Skeleton className="h-80 w-full" rounded="rounded-3xl" />
                        {[1, 2, 3, 4].map(n => <Skeleton key={n} className="h-14 w-full" rounded="rounded-2xl" />)}
                    </div>
                ) : (
                    <LayoutGroup>
                        <NightPanel className="px-3 pt-6 sm:px-8">
                            <div className="mb-10 flex items-center justify-between gap-3 px-1">
                                <p className="eyebrow text-honest-gold">{week ? 'This week' : 'All time'}</p>
                                {week && game && <p className="text-xs text-honest-silver num">{timeLeft(game.week_ends_at)}</p>}
                            </div>
                            <Podium rows={rows} moves={moves} meRef={meRef} />
                        </NightPanel>

                        {rows.length === 0 ? (
                            <Card className="mt-4">
                                <EmptyState
                                    title={week ? 'Nobody has points yet this week. The first post takes first place.' : 'Nobody has points here yet.'}
                                    action={<Link className="btn-primary" to="/?compose=1">Write a post</Link>}
                                />
                            </Card>
                        ) : (
                            <ol start={4} className="mt-4 space-y-2">
                                <AnimatePresence initial={false}>
                                    {rows.filter(row => row.rank > 3).map(row => (
                                        <motion.li
                                            key={row.user_id}
                                            ref={row.is_me ? meRef : undefined}
                                            layout={lessMotion ? false : 'position'}
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                            transition={{ duration: 0.42, ease: EASE.out }}
                                        >
                                            <Row row={row} moved={moves.get(row.user_id)} note={row.is_me ? placeText : undefined} />
                                        </motion.li>
                                    ))}
                                </AnimatePresence>
                            </ol>
                        )}
                        <p className="mt-3 text-xs text-pb-muted">
                            {league ? `Only points earned in ${league.name} count here. ` : ''}Arrows show changes since midnight, New York time.
                        </p>
                    </LayoutGroup>
                )}

                {/* The member's own row, while the real one is off screen (or not on the board yet) */}
                <AnimatePresence>
                    {rows && game?.competes && (me ? !meVisible : rows.length > 0) && (
                        <motion.div
                            className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 mt-3 lg:bottom-4"
                            initial={lessMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={lessMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
                            transition={{ duration: 0.42, ease: EASE.out }}
                        >
                            {me ? (
                                <button
                                    type="button"
                                    className="block w-full text-left"
                                    aria-label={`Your place: number ${me.rank} with ${me.points} points. Go to your row.`}
                                    onClick={() => meElement?.scrollIntoView({ block: 'center', behavior: lessMotion ? 'auto' : 'smooth' })}
                                >
                                    <Row row={me} moved={moves.get(me.user_id)} note={placeText} pinned />
                                </button>
                            ) : (
                                <Link to="/?compose=1" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-pb-accent/60 bg-pb-surface/95 px-4 py-3 text-sm backdrop-blur-xl">
                                    <span className="text-pb-text">You are not on this board yet. One post gets you there.</span>
                                    <span className="shrink-0 font-semibold text-pb-accent-text num">+5</span>
                                </Link>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            <aside className="space-y-4">
                {game && !game.competes && <Card className="text-sm text-pb-muted">You run the community, so you earn points but have no place on the board.</Card>}
                <Card className="space-y-4">
                    <h2 className="text-lg text-pb-text">How to earn points</h2>
                    <ul className="space-y-3">
                        {EARNING.map(({ points, title, detail }) => (
                            <li key={title} className="flex gap-3">
                                <span className="w-9 shrink-0 font-display text-xl text-pb-accent-text num">{points}</span>
                                <span className="text-sm"><span className="block font-medium text-pb-text">{title}</span><span className="text-pb-muted">{detail}</span></span>
                            </li>
                        ))}
                    </ul>
                </Card>
                <Card className="space-y-3">
                    <h2 className="text-lg text-pb-text">Weekly badges</h2>
                    <ul className="space-y-3 text-sm text-pb-text">
                        <li className="flex items-center gap-3"><Badge kind="gold" size={32} />First place</li>
                        <li className="flex items-center gap-3"><Badge kind="silver" size={32} />Places 2 to 5</li>
                        <li className="flex items-center gap-3"><Badge kind="bronze" size={32} />50 points or more</li>
                    </ul>
                    <p className="text-xs text-pb-muted">
                        {league ? 'Badges are for the whole community, not for one league. ' : ''}Each week closes on Monday at midnight, New York time. In the list, the ring around a picture is last week’s badge.
                    </p>
                </Card>
            </aside>
        </div>
    );
}

function Row({ row, moved, note, pinned = false }: { row: BoardRow; moved?: number; note?: string; pinned?: boolean }) {
    const content = (
        <>
            <span className="w-8 shrink-0 whitespace-nowrap text-center font-display text-xl text-pb-muted num">{row.rank}</span>
            <RankChange row={row} moved={moved} />
            <Avatar name={row.display_name} src={row.avatar_url} size={36} tier={row.badge} className="mx-1" />
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-pb-text">{row.is_me ? 'You' : row.display_name}</span>
                {note && <span className="block truncate text-xs text-pb-muted">{note}</span>}
            </span>
            <StatCounter value={row.points} className="shrink-0 font-semibold text-pb-accent-text" />
        </>
    );
    // Only the climber lights up; everyone they passed just gets an arrow.
    const look = `flex min-h-14 items-center gap-2 rounded-2xl border px-3 py-2 transition-colors duration-420 ${
        (moved ?? 0) > 0 ? 'border-pb-accent bg-pb-accent/15' : row.is_me ? 'border-pb-accent/60 bg-pb-surface' : 'border-pb-border bg-pb-surface hover:border-primary-400/60'
    }`;
    return pinned
        ? <span className={`${look} border-pb-accent !bg-pb-surface/95 shadow-glow-gold backdrop-blur-xl`}>{content}</span>
        : <Link to={`/profile/${row.username}`} className={look}>{content}</Link>;
}
