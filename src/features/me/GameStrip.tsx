import { ListChecks, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { doneCount } from '@/features/checklist/steps';
import { useGame } from '@/game/RewardProvider';
import { StatCounter, StreakFlame } from '@/ui';

const cell = 'flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2.5 px-2 py-2 transition-colors hover:bg-pb-raised/60';

/** The right rail in one line, where there is no room for it: streak, rank, checklist. */
export function GameStrip() {
    const { game, streakFlare } = useGame();
    const { streak } = game ?? { streak: { current: 0, posted_today: false } };
    const done = game ? doneCount(game) : 0;
    return (
        <nav aria-label="Your game" className={`card flex divide-x divide-pb-border overflow-hidden transition-opacity duration-300 xl:hidden ${game ? '' : 'opacity-50'}`}>
            <Link to="/me" className={cell}>
                <StreakFlame days={streak.current} inactive={!streak.posted_today} size={26} flare={streakFlare > 0} flareKey={streakFlare} />
                <Text top={<><StatCounter value={streak.current} /> {streak.current === 1 ? 'day' : 'days'}</>} bottom={streak.posted_today ? 'Safe today' : streak.current ? 'Post today' : 'Start today'} />
            </Link>
            <Link to="/leaderboard" className={cell}>
                <Trophy className="h-5 w-5 shrink-0 text-pb-accent-text" aria-hidden="true" />
                <Text top={game?.rank ? `#${game.rank}` : '–'} bottom="This week" />
            </Link>
            {(!game || (game.competes && done < 6)) && (
                <Link to="/me#checklist" className={cell}>
                    <ListChecks className="h-5 w-5 shrink-0 text-pb-accent-text" aria-hidden="true" />
                    <Text top={`${done} of 6`} bottom="Checklist" />
                </Link>
            )}
        </nav>
    );
}

function Text({ top, bottom }: { top: React.ReactNode; bottom: string }) {
    return (
        <span className="min-w-0">
            <span className="flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-pb-text num">{top}</span>
            <span className="block truncate text-xs text-pb-muted">{bottom}</span>
        </span>
    );
}

export default GameStrip;
