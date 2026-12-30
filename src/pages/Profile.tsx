import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Settings, UserCheck, UserPlus } from 'lucide-react';
import { ProBadge, RoleBadge } from '@/components/common/ProBadge';
import PostCard from '@/components/feed/PostCard';
import PostSkeleton from '@/components/feed/PostSkeleton';
import FollowList from '@/components/profile/FollowList';
import { APP_CONFIG } from '@/config/app';
import { useAuth } from '@/contexts/AuthContext';
import PointHistory from '@/features/me/PointHistory';
import { isFormerMember, onPeopleChanged } from '@/features/moderation/api';
import MoreMenu from '@/features/moderation/MoreMenu';
import { useSafety } from '@/features/moderation/useSafety';
import BusinessSections, { useBusinessProfile } from '@/features/profile-business/BusinessSections';
import { MarkIcons, MessageButton, SaveStar } from '@/features/profile-business/marks';
import { cacheInvalidate } from '@/lib/cache';
import { getUserReactionsForItems } from '@/services';
import { getFollowerCount, getFollowingCount, isFollowing as checkIsFollowing, toggleFollow } from '@/services/follow';
import { getUserRank } from '@/services/leaderboard';
import { deletePost, getPosts, type PostWithDetails } from '@/services/post';
import { getProfileByUsername, getUserStats } from '@/services/profile';
import type { ReactionType, UserRankInfo } from '@/types';
import type { Profile } from '@/types/database';
import { askFirst, Avatar, Button, Card, EmptyState, Page, RAIL_GRID, Skeleton, tell } from '@/ui';

const CreatePostModal = lazy(() => import('@/components/feed/CreatePostModal'));
const POSTS_PER_PAGE = 5;

type ProfileTab = 'posts' | 'activity' | 'followers' | 'following';

function ProfileMenu({ member }: { member: Profile }) {
    const { items, dialogs } = useSafety({ kind: 'member', id: member.id, author: member });
    return <><MoreMenu items={items} label={`${member.display_name}: menu`} />{dialogs}</>;
}

export default function ProfilePage() {
    const { username } = useParams<{ username: string }>();
    const { profile: me } = useAuth();
    const own = !username || me?.username === username;
    const [other, setOther] = useState<Profile | null>();
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        if (own || !username) return;
        setFailed(false);
        try {
            const found = await getProfileByUsername(username);
            setOther(found && !isFormerMember(found) ? found : null);
        } catch { setFailed(true); }
    }, [username, own]);
    useEffect(() => { setOther(undefined); void load(); }, [load]);
    // Blocked from the menu here: the profile is out of sight at once.
    const otherId = other?.id;
    useEffect(() => onPeopleChanged(memberId => { if (memberId === otherId) setOther(null); }), [otherId]);

    const member = own ? me : other;
    return (
        <Page>
            {failed ? <Card><EmptyState title="This profile did not load. Check your connection." action={<Button className="min-h-11" onClick={() => void load()}>Try again</Button>} /></Card>
                : member === undefined ? <div role="status" aria-label="Loading the profile" className="space-y-6"><Skeleton className="h-96 w-full" rounded="rounded-2xl" /><Skeleton className="h-48 w-full" rounded="rounded-2xl" /></div>
                    : !member ? <Card><h1 className="sr-only">This profile is not available</h1><EmptyState title="This profile is not available. The member may have left PowerBase." action={<Link to="/" className="btn-primary min-h-11">Open the feed</Link>} /></Card>
                        : <MemberPage key={member.id} member={member} own={own} />}
        </Page>
    );
}

function MemberPage({ member, own }: { member: Profile; own: boolean }) {
    const { profile: me, isPlatformAdmin } = useAuth();
    const myId = me?.id;
    const id = member.id;
    const { business, failed, reload, setBusiness } = useBusinessProfile(id);
    const [tab, setTab] = useState<ProfileTab>('posts');
    const tabs = useRef<HTMLDivElement>(null);
    const [rank, setRank] = useState<UserRankInfo | null>(null);
    const [counts, setCounts] = useState<{ posts: number; comments: number; followers: number; following: number }>();
    const [isFollowed, setIsFollowed] = useState(false);
    const [isBusy, setIsBusy] = useState(false);

    useEffect(() => {
        let active = true;
        void Promise.all([getUserStats(id), getFollowerCount(id), getFollowingCount(id)]).then(([stats, followers, following]) => {
            if (active) setCounts({ posts: stats.postsCount, comments: stats.commentsCount, followers, following });
        }).catch(() => undefined);
        void getUserRank(id).then(found => { if (active) setRank(found); }).catch(() => undefined);
        if (myId && !own) void checkIsFollowing(myId, id).then(yes => { if (active) setIsFollowed(yes); }).catch(() => undefined);
        return () => { active = false; };
    }, [id, myId, own]);

    const follow = async () => {
        if (!myId || isBusy) return;
        const flip = (on: boolean) => { setIsFollowed(on); setCounts(now => now && { ...now, followers: now.followers + (on ? 1 : -1) }); };
        setIsBusy(true);
        flip(!isFollowed);
        try { await toggleFollow(myId, id); cacheInvalidate(`follows:${myId}`); } catch { flip(isFollowed); tell('That was not saved. Please try again.', { bad: true }); } finally { setIsBusy(false); }
    };

    const joined = new Date(member.approved_at ?? member.created_at ?? Date.now()).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const isStaff = member.role === 'admin' || member.role === 'superadmin' || member.role === 'moderator';
    // Point rows are private: only the member and the admins can read them.
    const TABS: { id: ProfileTab; label: string; count?: number }[] = [
        { id: 'posts', label: 'Posts', count: counts?.posts },
        ...(own || isPlatformAdmin ? [{ id: 'activity' as const, label: 'Points' }] : []),
        { id: 'followers', label: 'Followers', count: counts?.followers },
        { id: 'following', label: 'Following', count: counts?.following },
    ];
    const show = (next: ProfileTab) => { setTab(next); tabs.current?.scrollIntoView({ block: 'start' }); };
    const number = (value?: number) => <span className="block text-lg font-semibold text-pb-text num sm:text-xl">{value?.toLocaleString('en-US') ?? '–'}</span>;
    const label = 'block whitespace-nowrap text-xs tracking-tight text-pb-muted sm:text-sm sm:tracking-normal';

    return <>
        <div className="card overflow-hidden">
            {/* The night sky stands in for a cover photo, in both themes */}
            <div className={member.cover_url ? 'h-40 md:h-72' : 'dark pb-sky relative h-28 md:h-36'}>
                {member.cover_url ? <img src={member.cover_url} alt="" className="h-full w-full object-cover" /> : <span className="pb-stars absolute inset-0" aria-hidden="true" />}
            </div>
            <div className="px-4 pb-5 sm:px-6 sm:pb-6">
                <div className="flex flex-col items-center gap-x-5 gap-y-3 sm:flex-row sm:items-start">
                    <Avatar name={member.display_name} src={member.avatar_url} size={112} className="relative -mt-14 rounded-full ring-4 ring-pb-surface" />
                    <div className="flex min-w-0 flex-1 flex-col items-center gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:pt-4">
                        <div className="min-w-0 text-center sm:min-w-56 sm:text-left">
                            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                                <h1 className="break-words text-2xl text-pb-text">{member.display_name}</h1>
                                {isStaff ? <RoleBadge role={member.role} size="sm" /> : member.membership_type === 'premium' && <ProBadge size="sm" />}
                                {business && <MarkIcons member={business} size={24} />}
                            </div>
                            <p className="mt-0.5 text-sm text-pb-muted">@{member.username} · Joined {joined}</p>
                        </div>
                        {own ? <Link to="/settings" className="btn-secondary min-h-11 shrink-0"><Settings className="h-4 w-4" aria-hidden="true" />Name and photo</Link> : (
                            <div className="flex flex-wrap items-center justify-center gap-2 sm:shrink-0 sm:justify-end">
                                <MessageButton userId={id} name={member.display_name} />
                                {business && <SaveStar withLabel userId={id} name={member.display_name} saved={business.saved} onChange={saved => setBusiness({ ...business, saved })} />}
                                <Button variant="secondary" className="min-h-11" aria-pressed={isFollowed} disabled={isBusy || APP_CONFIG.demo.enabled} onClick={() => void follow()}>
                                    {isFollowed ? <UserCheck className="h-4 w-4" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}{isFollowed ? 'Following' : 'Follow'}
                                </Button>
                                <ProfileMenu member={member} />
                            </div>
                        )}
                    </div>
                </div>
                <div className="mt-5 grid grid-cols-5 items-start border-t sm:gap-1 border-pb-border pt-3 text-center">
                    <div className="py-1"><span className="block text-lg font-semibold text-pb-accent-text num sm:text-xl">{rank ? Number(rank.points).toLocaleString('en-US') : 0}</span><span className={label}>Points{rank && <span className="hidden sm:inline">, #{rank.rank}</span>}</span></div>
                    <div className="py-1">{number(counts?.posts)}<span className={label}>Posts</span></div>
                    <div className="py-1">{number(counts?.comments)}<span className={label}>Comments</span></div>
                    <button type="button" className="rounded-xl py-1 hover:bg-pb-raised/60" onClick={() => show('followers')}>{number(counts?.followers)}<span className={label}>Followers</span></button>
                    <button type="button" className="rounded-xl py-1 hover:bg-pb-raised/60" onClick={() => show('following')}>{number(counts?.following)}<span className={label}>Following</span></button>
                </div>
            </div>
        </div>

        <div className={`mt-6 ${RAIL_GRID}`}>
            <div className="min-w-0 xl:order-2">
                <BusinessSections name={member.display_name} own={own} business={business} failed={failed} reload={reload} />
            </div>

            <div className="min-w-0">
                <div ref={tabs} role="tablist" aria-label="More about this member" className="flex scroll-mt-20 gap-1 overflow-x-auto border-b border-pb-border scrollbar-hide">
                    {TABS.map(item => (
                        <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)}
                            className={`min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors focus-visible:ring-inset focus-visible:ring-offset-0 sm:px-4 ${tab === item.id ? 'border-pb-accent text-pb-accent-text' : 'border-transparent text-pb-muted hover:text-pb-text'}`}>
                            {item.label}{item.count !== undefined && <span className="ml-1.5 text-xs text-pb-muted num">{item.count}</span>}
                        </button>
                    ))}
                </div>
                <div className="mt-4">
                    {tab === 'posts' && <MemberPosts member={member} own={own} onDeleted={() => setCounts(now => now && { ...now, posts: Math.max(0, now.posts - 1) })} />}
                    {tab === 'activity' && <PointHistory userId={id} version={0} />}
                    {(tab === 'followers' || tab === 'following') && <FollowList key={tab} kind={tab} userId={id} own={own} name={member.display_name} />}
                </div>
            </div>
        </div>
    </>;
}

function MemberPosts({ member, own, onDeleted }: { member: Profile; own: boolean; onDeleted: () => void }) {
    const myId = useAuth().user?.id;
    const id = member.id;
    const [posts, setPosts] = useState<PostWithDetails[]>();
    const [mine, setMine] = useState<Map<string, ReactionType>>(new Map());
    const [more, setMore] = useState(false);
    const [failed, setFailed] = useState(false);
    const [editing, setEditing] = useState<PostWithDetails | null>(null);
    const shown = useRef(0);
    shown.current = posts?.length ?? 0;

    /** From the start, or the next page. `limit` reads again what is on the screen. */
    const load = useCallback(async (offset = 0, limit = POSTS_PER_PAGE) => {
        setFailed(false);
        try {
            const page = await getPosts(undefined, { authorId: id, limit, offset, pinnedFirst: false });
            const reactions = myId ? await getUserReactionsForItems(myId, 'post', page.posts.map(post => post.id)) : new Map<string, ReactionType>();
            setMine(before => new Map([...before, ...reactions]));
            setPosts(before => offset ? [...(before ?? []), ...page.posts.filter(post => !before?.some(old => old.id === post.id))] : page.posts);
            setMore(page.hasMore);
        } catch { setFailed(true); }
    }, [id, myId]);
    useEffect(() => { void load(); }, [load]);

    const remove = async (postId: string) => {
        if (!await askFirst({ title: 'Delete this post?', text: 'Its photos and comments are deleted too, and its points go back. This cannot be undone.', action: 'Delete', danger: true })) return;
        try { await deletePost(postId); setPosts(before => before?.filter(post => post.id !== postId)); onDeleted(); } catch { tell('The post was not deleted. Please try again.', { bad: true }); }
    };

    return (
        <div className="space-y-4">
            {!posts && !failed && <div role="status" aria-label="Loading posts" className="space-y-4"><PostSkeleton /><PostSkeleton /></div>}
            {posts?.length === 0 && <Card><EmptyState title={own ? 'You have not written a post yet. The first one earns 5 points.' : `${member.display_name} has not written a post yet.`} action={own && <Link to="/?compose=1" className="btn-primary min-h-11">Write a post</Link>} /></Card>}
            {posts?.map(post => <PostCard key={post.id} post={post} userReaction={mine.get(post.id)} onEdit={setEditing} onDelete={postId => void remove(postId)} />)}
            {failed && <Card className="flex flex-wrap items-center justify-between gap-3 text-sm text-pb-text"><p role="alert">The posts did not load.</p><Button variant="secondary" size="sm" className="min-h-11" onClick={() => void load(shown.current)}>Try again</Button></Card>}
            {more && !failed && <Button variant="secondary" block className="min-h-11" onClick={() => void load(shown.current)}>Show older posts</Button>}
            {editing && (
                <Suspense fallback={null}>
                    <CreatePostModal isOpen editingPost={editing} onClose={() => setEditing(null)} onSuccess={() => void load(0, Math.max(POSTS_PER_PAGE, shown.current))} />
                </Suspense>
            )}
        </div>
    );
}
