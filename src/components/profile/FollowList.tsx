import { useCallback, useEffect, useState } from 'react';
import { APP_CONFIG } from '@/config/app';
import { useAuth } from '@/contexts/AuthContext';
import MemberLink from '@/features/moderation/MemberLink';
import { onPeopleChanged } from '@/features/moderation/api';
import { getFollowers, getFollowing, getFollowStatusForUsers, toggleFollow } from '@/services/follow';
import type { Profile } from '@/types/database';
import { Avatar, Button, Card, EmptyState, Skeleton, tell } from '@/ui';

const PAGE = 20;

/** Who follows this member, or whom this member follows. */
export default function FollowList({ userId, kind, own, name }: { userId: string; kind: 'followers' | 'following'; own: boolean; name: string }) {
    const me = useAuth().user?.id;
    const [members, setMembers] = useState<Profile[]>();
    const [more, setMore] = useState(false);
    const [followed, setFollowed] = useState<Set<string>>(new Set());

    const load = useCallback(async (offset: number) => {
        const { profiles, hasMore } = await (kind === 'followers' ? getFollowers : getFollowing)(userId, PAGE, offset);
        // A follower that is hidden from me comes without a profile.
        const page = profiles.slice(0, PAGE).filter(Boolean);
        setMembers(before => offset ? [...(before ?? []), ...page] : page);
        setMore(hasMore);
        if (!me || !page.length) return;
        const status = await getFollowStatusForUsers(me, page.map(member => member.id));
        setFollowed(before => new Set([...before, ...status]));
    }, [userId, kind, me]);
    useEffect(() => { setMembers(undefined); void load(0); return onPeopleChanged(() => void load(0)); }, [load]);

    const toggle = async (id: string) => {
        if (!me) return;
        const flip = () => setFollowed(before => { const next = new Set(before); if (!next.delete(id)) next.add(id); return next; });
        flip();
        try { await toggleFollow(me, id); } catch { flip(); tell('That was not saved. Please try again.', { bad: true }); }
    };

    if (!members) return <div role="status" aria-label="Loading members" className="space-y-2">{[1, 2, 3].map(n => <Skeleton key={n} className="h-16 w-full" rounded="rounded-2xl" />)}</div>;
    if (!members.length) return <Card><EmptyState title={kind === 'followers' ? (own ? 'Nobody follows you yet.' : `Nobody follows ${name} yet.`) : (own ? 'You follow nobody yet.' : `${name} follows nobody yet.`)} /></Card>;
    return (
        <Card padded={false}>
            <ul className="divide-y divide-pb-border">
                {members.map(member => (
                    <li key={member.id} className="flex items-center gap-3 px-4 py-2 sm:px-5">
                        <MemberLink person={member} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl">
                            <Avatar name={member.display_name} src={member.avatar_url} size={40} />
                            <span className="min-w-0"><span className="block truncate text-sm font-semibold text-pb-text">{member.display_name}</span><span className="block truncate text-xs text-pb-muted">@{member.username}</span></span>
                        </MemberLink>
                        {me && member.id !== me && (
                            <Button size="sm" variant={followed.has(member.id) ? 'ghost' : 'secondary'} className="min-h-11" disabled={APP_CONFIG.demo.enabled} aria-pressed={followed.has(member.id)}
                                aria-label={`${followed.has(member.id) ? 'Following' : 'Follow'} ${member.display_name}`} onClick={() => void toggle(member.id)}>{followed.has(member.id) ? 'Following' : 'Follow'}</Button>
                        )}
                    </li>
                ))}
            </ul>
            {more && <Button variant="ghost" block className="min-h-11 rounded-t-none" onClick={() => void load(members.length)}>Show more</Button>}
        </Card>
    );
}
