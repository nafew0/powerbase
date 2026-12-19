import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PostFeed } from '@/components/feed';
import { useAuth } from '@/contexts/AuthContext';
import { getGroups, type GroupWithDetails } from '@/services/group';
import { Chip } from '@/ui';

export default function LeagueFeed() {
    const { user, isPlatformAdmin } = useAuth();
    const [leagues, setLeagues] = useState<GroupWithDetails[]>([]);
    const [selected, select] = useState<GroupWithDetails>();
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        getGroups({ userId: user?.id, includePrivate: true, limit: 100 })
            .then(({ groups }) => { if (active) setLeagues(groups); })
            .catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, [user?.id]);

    return (
        <PostFeed
            key={selected?.id ?? 'community'}
            feedMode="community"
            groupId={selected?.id}
            canPost={!selected || selected.is_member || isPlatformAdmin}
            filters={
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" role="group" aria-label="Filter by league">
                    <Chip className="min-h-11" selected={!selected} onClick={() => select(undefined)}>All</Chip>
                    {leagues.map(league => (
                        <Chip key={league.id} league={league.name} title={league.description ?? league.name}
                            className="min-h-11" selected={selected?.id === league.id} onClick={() => select(league)}>
                            {league.name}
                        </Chip>
                    ))}
                    <Link className="ml-auto py-3 text-sm text-pb-accent-text" to="/leagues">My leagues</Link>
                    {failed && <p role="alert">League filters could not load. Refresh to try again.</p>}
                </div>
            }
        />
    );
}
