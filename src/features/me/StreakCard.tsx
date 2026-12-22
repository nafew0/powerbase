import { useGame } from '@/game/RewardProvider';
import type { GameState } from '@/game/contract';
import { Card, ProgressBar, StatCounter, StreakFlame } from '@/ui';
import { nextStreakBadge, streakText } from './streak';

/** The member's streak for the right rail on Home. */
export function StreakCard({ game }: { game: GameState }) {
    const { streakFlare } = useGame();
    const { streak } = game;
    const next = nextStreakBadge(streak.current);
    return (
        <Card className="space-y-3">
            <div className="flex items-center gap-4">
                <StreakFlame days={streak.current} inactive={!streak.posted_today} size={44} flare={streakFlare > 0} flareKey={streakFlare} />
                <div className="min-w-0">
                    <h2 className="flex items-baseline gap-1.5 text-lg text-pb-text">
                        <StatCounter value={streak.current} className="text-3xl" /> day streak
                    </h2>
                    <p className="text-sm text-pb-muted">{streakText(streak)}</p>
                </div>
            </div>
            {next && streak.current > 0 && (
                <div className="space-y-1.5">
                    <ProgressBar value={next.value} label={`${next.days}-day streak`} />
                    <p className="text-xs text-pb-muted">{next.text}</p>
                </div>
            )}
        </Card>
    );
}

export default StreakCard;
