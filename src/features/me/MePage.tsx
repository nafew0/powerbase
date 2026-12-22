import { useCallback, useEffect, useState } from 'react';
import { BookUser, ChevronRight, Settings, Trophy, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { PB_FEATURES } from '@/config/features';
import ChecklistCard from '@/features/checklist/ChecklistCard';
import { doneCount } from '@/features/checklist/steps';
import { timeLeft } from '@/features/leaderboard/board';
import PointsReportDialog from '@/features/points/PointsReportDialog';
import { getUnlockProgress, progressText, progressValue, type UnlockProgress } from '@/features/profile-business/business';
import { useGame, useRewardContext } from '@/game/RewardProvider';
import { WEEK_ONE_GOAL, type GameState } from '@/game/contract';
import { Badge, Card, Coin, deviceWantsLessMotion, NightPanel, ProgressBar, ProgressRing, setMotionReduced, Skeleton, StatCounter, StreakFlame, Switch, useLessMotion } from '@/ui';
import BadgesCard from './BadgesCard';
import PointHistory from './PointHistory';
import { nextStreakBadge, streakText } from './streak';

const LINKS = [
    { to: '/profile', icon: UserRound, label: 'Your profile' },
    ...(PB_FEATURES.contacts ? [{ to: '/contacts', icon: BookUser, label: 'Saved contacts' }] : []),
    { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
    { to: '/settings', icon: Settings, label: 'Settings' },
];

export default function MePage() {
    const { user } = useAuth();
    const { game } = useGame();
    const [reporting, setReporting] = useState(false);
    const closeReport = useCallback(() => setReporting(false), []);
    const checklistOpen = Boolean(game?.competes && doneCount(game) < 6);

    return (
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Hero />
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
                {/* On phones the two columns become one: next steps first, then the history. */}
                <div className="contents lg:block lg:space-y-6">
                    {game && checklistOpen && <div className="order-1"><ChecklistCard game={game} /></div>}
                    <div className="order-4">
                        {user && <PointHistory userId={user.id} version={game} onReport={() => setReporting(true)} />}
                    </div>
                </div>
                <div className="contents lg:block lg:space-y-6">
                    <div className="order-2"><FullProfileCard version={game} /></div>
                    <div className="order-3">{user && <BadgesCard userId={user.id} version={game} inWeekOne={Boolean(game?.week_one)} />}</div>
                    <div className="order-5"><LinksCard /></div>
                    <div className="order-6"><SoundAndMotion /></div>
                </div>
            </div>
            <PointsReportDialog open={reporting} onClose={closeReport} />
        </div>
    );
}

function Hero() {
    const { game, total, thisWeek } = useGame();
    if (!game) return <Skeleton className="h-72 w-full" rounded="rounded-3xl" />;
    return (
        <NightPanel className="px-5 py-7 sm:px-9 sm:py-9">
            <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                    <h1 className="eyebrow !font-narrow text-honest-gold">Your points</h1>
                    <p className="mt-2 flex items-center gap-4">
                        <Coin size={48} className="pb-coin-glow shrink-0" />
                        <StatCounter value={total} metal className="font-display text-6xl font-medium sm:text-7xl" />
                    </p>
                    <p className="mt-4 text-honest-silver">
                        {thisWeek > 0
                            ? <><span className="font-semibold text-honest-starlight num">+{thisWeek}</span> this week</>
                            : 'No points this week yet. A post earns 5, a comment 3.'}
                    </p>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:w-[27rem]">
                    <StreakTile game={game} />
                    <RankTile game={game} />
                    {game.week_one && <WeekOneTile weekOne={game.week_one} />}
                </div>
            </div>
        </NightPanel>
    );
}

const tile = 'rounded-2xl border border-honest-void-3 bg-honest-void/50 p-4';

function StreakTile({ game }: { game: GameState }) {
    const { streakFlare } = useGame();
    const { streak } = game;
    const next = nextStreakBadge(streak.current);
    return (
        <div className={`${tile} flex flex-col`}>
            <h2 className="eyebrow !font-narrow">Streak</h2>
            <p className="mt-3 flex items-center gap-3">
                <StreakFlame days={streak.current} inactive={!streak.posted_today} size={40} flare={streakFlare > 0} flareKey={streakFlare} />
                <span className="flex items-baseline gap-1.5">
                    <StatCounter value={streak.current} className="font-display text-4xl text-honest-starlight" />
                    <span className="text-sm text-honest-silver">{streak.current === 1 ? 'day' : 'days'}</span>
                </span>
            </p>
            <p className="mt-3 text-sm text-honest-starlight">{streakText(streak)}</p>
            <p className="mt-auto pt-2 text-xs text-honest-silver num">Longest {streak.longest}{next && streak.current > 0 ? ` · ${next.text}` : ''}</p>
        </div>
    );
}

function RankTile({ game }: { game: GameState }) {
    return (
        <Link to="/leaderboard" className={`${tile} flex flex-col transition-colors hover:border-honest-gold/50`}>
            <h2 className="eyebrow !font-narrow">Week rank</h2>
            <p className="mt-3 flex min-h-10 items-center gap-1 font-display text-4xl text-honest-starlight num">
                {game.rank ? <><span className="text-honest-gold">#</span><StatCounter value={game.rank} /></> : <span className="text-honest-silver">–</span>}
            </p>
            <p className="mt-3 text-sm text-honest-starlight">
                {!game.competes ? 'You run the community, so you are not on the board.'
                    : game.rank ? `Of ${game.players} on the board` : 'One post puts you on the board.'}
            </p>
            <p className="mt-auto pt-2 text-xs text-honest-silver num">{timeLeft(game.week_ends_at)}</p>
        </Link>
    );
}

/** Points in the first seven days, towards 50. It goes away after day 7. */
function WeekOneTile({ weekOne }: { weekOne: NonNullable<GameState['week_one']> }) {
    const left = Math.max(0, WEEK_ONE_GOAL - weekOne.points);
    return (
        <div className={`${tile} col-span-2 flex items-center gap-5`}>
            <ProgressRing value={weekOne.points / WEEK_ONE_GOAL} label="Week-one target" size={92} celebrateAtFull>
                <StatCounter value={weekOne.points} className="font-display text-2xl text-honest-starlight" />
                <span className="text-xs text-honest-silver">of {WEEK_ONE_GOAL}</span>
            </ProgressRing>
            <div>
                <h2 className="eyebrow !font-narrow">Your first week, day {Math.min(weekOne.day, 7)} of 7</h2>
                <p className="mt-2 text-sm text-honest-starlight">
                    {left ? `${left} points to the week-one badge.` : 'Target reached. The badge is yours.'}
                </p>
                <p className="mt-1 text-xs text-honest-silver">{left ? `A post a day and two comments a day get you there.` : 'Everything from here is extra.'}</p>
            </div>
        </div>
    );
}

function FullProfileCard({ version }: { version: unknown }) {
    const [progress, setProgress] = useState<UnlockProgress | null>();
    useEffect(() => {
        let active = true;
        getUnlockProgress().then(value => { if (active) setProgress(value); }, () => { if (active) setProgress(old => old ?? null); });
        return () => { active = false; };
    }, [version]);
    if (progress === undefined) return <Skeleton className="h-24 w-full" rounded="rounded-2xl" />;
    return (
        <Card>
            <Link to="/profile" className="block space-y-3">
                <span className="flex items-center gap-3">
                    <Badge kind="star" size={36} locked={!progress?.unlocked} title="Full profile" />
                    <span>
                        <h2 className="text-lg text-pb-text">Full profile</h2>
                        <span className="block text-sm text-pb-muted">{!progress ? 'Your progress could not load.' : progress.unlocked ? 'Open: photos, more areas and social links' : `Opens at 7 days and 75 points: ${progressText(progress)}`}</span>
                    </span>
                </span>
                {progress && !progress.unlocked && <ProgressBar value={progressValue(progress)} label="Full profile progress" />}
            </Link>
        </Card>
    );
}

function LinksCard() {
    return (
        <Card padded={false} className="p-2">
            <nav aria-label="Your pages">
                {LINKS.map(({ to, icon: Icon, label }) => (
                    <Link key={to} to={to} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-pb-text transition-colors hover:bg-pb-raised/60">
                        <Icon className="h-4 w-4 text-pb-accent-text" aria-hidden="true" />
                        <span className="flex-1">{label}</span>
                        <ChevronRight className="h-4 w-4 text-pb-muted" aria-hidden="true" />
                    </Link>
                ))}
            </nav>
        </Card>
    );
}

function SoundAndMotion() {
    const { soundOn, setSoundOn } = useRewardContext();
    const lessMotion = useLessMotion();
    const byDevice = deviceWantsLessMotion();
    return (
        <Card className="space-y-1">
            <h2 className="text-lg text-pb-text">Sound and motion</h2>
            <Switch checked={soundOn} onChange={setSoundOn} label="Reward sounds" hint="Coins, chimes and fanfares. Never before your first tap." />
            <Switch
                checked={lessMotion}
                onChange={setMotionReduced}
                disabled={byDevice}
                label="Less motion"
                hint={byDevice ? 'Your device already asks for this.' : 'No flying coins or confetti. Rewards still show.'}
            />
            <p className="pt-1 text-xs text-pb-muted">Saved in this browser.</p>
        </Card>
    );
}
