import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ChecklistCard from '@/features/checklist/ChecklistCard';
import { useChecklistOpen } from '@/features/checklist/useChecklistOpen';
import TopFiveCard from '@/features/leaderboard/TopFiveCard';
import { useGame } from '@/game/RewardProvider';
import { getMembersCount, getOnlineUsersCount } from '@/services/profile';
import { Skeleton } from '@/ui';
import StreakCard from './StreakCard';

/** Home's right rail on desktop: this week's top five, your streak, your checklist (docs/DESIGN.md §8). */
export function GameRail() {
    const { game } = useGame();
    const checklistOpen = useChecklistOpen(game);
    return (
        <>
            <TopFiveCard />
            {game ? <StreakCard game={game} /> : <Skeleton className="h-32 w-full" rounded="rounded-2xl" />}
            {game && checklistOpen && <ChecklistCard game={game} short />}
            <CommunityLine />
        </>
    );
}

/** "12 members, 3 online" */
function CommunityLine() {
    const [counts, setCounts] = useState<{ members: number; online: number } | null>(null);
    useEffect(() => {
        let active = true;
        const read = () => {
            if (document.visibilityState !== 'visible') return;
            void Promise.all([getMembersCount(), getOnlineUsersCount()])
                .then(([members, online]) => { if (active) setCounts({ members, online }); }, () => undefined);
        };
        read();
        const timer = window.setInterval(read, 60_000);
        return () => { active = false; window.clearInterval(timer); };
    }, []);
    if (!counts) return null;
    return (
        <Link to="/directory" className="flex items-center justify-center gap-2 py-1 text-xs text-pb-muted hover:text-pb-text">
            <span className="num">{counts.members} members</span>
            <span className="h-2 w-2 animate-pulse-dot rounded-full bg-success" aria-hidden="true" />
            <span className="num">{counts.online} online</span>
        </Link>
    );
}

export default GameRail;
