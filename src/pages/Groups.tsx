import { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Search, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getGroups, getUserGroups, joinGroup, leaveGroup } from '@/services/group';
import type { GroupWithDetails } from '@/services/group';
import { groupKind, leaveQuestion } from '@/lib/groupKind';
import { Button, EmptyState, Skeleton, Tabs, askFirst, tell } from '@/ui';
import { GroupCard, CreateGroupModal } from '@/components/groups';

const GROUPS_PER_PAGE = 12;

export default function Groups() {
    const { user, isPlatformAdmin, isPremium } = useAuth();
    const [allGroups, setAllGroups] = useState<GroupWithDetails[]>([]);
    const [myGroups, setMyGroups] = useState<GroupWithDetails[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [offset, setOffset] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [activeTab, setActiveTab] = useState<'discover' | 'my-groups'>('discover');
    const observerTarget = useRef<HTMLDivElement>(null);

    const fetchGroups = useCallback(async () => {
        if (!user) return;

        try {
            setIsLoading(true);
            setOffset(0);

            const [{ groups, hasMore: more }, userGroups] = await Promise.all([
                getGroups({
                    userId: user.id,
                    kind: 'league',
                    search: searchQuery || undefined,
                    limit: GROUPS_PER_PAGE,
                    offset: 0,
                }),
                getUserGroups(user.id),
            ]);

            setAllGroups(groups);
            setMyGroups(userGroups.filter(group => groupKind(group) === 'league'));
            setHasMore(more);
        } catch (error) {
            console.error('Error fetching groups:', error);
        } finally {
            setIsLoading(false);
            setLoadingMore(false);
        }
    }, [user, searchQuery]);

    const loadMore = useCallback(async () => {
        if (!hasMore || loadingMore || !user) return;

        setLoadingMore(true);
        const newOffset = offset + GROUPS_PER_PAGE;
        setOffset(newOffset);

        try {
            const { groups, hasMore: more } = await getGroups({
                userId: user.id,
                kind: 'league',
                search: searchQuery || undefined,
                limit: GROUPS_PER_PAGE,
                offset: newOffset,
            });

            setAllGroups(prev => [...prev, ...groups]);
            setHasMore(more);
        } catch (error) {
            console.error('Error loading more groups:', error);
        } finally {
            setLoadingMore(false);
        }
    }, [hasMore, loadingMore, offset, searchQuery, user]);

    // Initial load and search changes
    useEffect(() => {
        setAllGroups([]);
        setOffset(0);
        setHasMore(true);
        void fetchGroups();
    }, [fetchGroups]);

    // Infinite scroll observer
    useEffect(() => {
        if (activeTab !== 'discover') return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasMore && !loadingMore && !isLoading) {
                    void loadMore();
                }
            },
            { threshold: 0.1 }
        );

        if (observerTarget.current) {
            observer.observe(observerTarget.current);
        }

        return () => observer.disconnect();
    }, [hasMore, loadingMore, isLoading, activeTab, loadMore]);

    const handleJoin = async (groupId: string) => {
        if (!user) return;

        try {
            await joinGroup(groupId, user.id);
            void fetchGroups();
        } catch (error) {
            console.error('Error joining group:', error);
            tell('You did not join. Please try again.', { bad: true });
        }
    };

    const handleLeave = async (groupId: string) => {
        if (!user) return;

        if (!await askFirst(leaveQuestion('league', allGroups.concat(myGroups).find(group => group.id === groupId)?.name ?? 'this league'))) return;

        try {
            await leaveGroup(groupId, user.id);
            void fetchGroups();
        } catch (error) {
            console.error('Error leaving group:', error);
            tell(error instanceof Error ? error.message : 'You did not leave. Please try again.', { bad: true });
        }
    };

    const displayedGroups = activeTab === 'my-groups' ? myGroups : allGroups;

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl text-pb-text">Leagues</h1>
                    <p className="mt-1 text-sm text-pb-muted">
                        Join a league to post in it. You can be in more than one.
                    </p>
                </div>
                {isPlatformAdmin && (
                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="btn-primary min-h-11"
                    >
                        <Plus className="w-5 h-5" />
                        New league
                    </button>
                )}
            </div>

            {/* Search and tabs */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
                {/* Search */}
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-pb-muted" aria-hidden="true" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        aria-label="Search leagues"
                        placeholder="Search leagues"
                        className="input min-h-11 pl-10"
                    />
                </div>

                <div><Tabs value={activeTab} onChange={setActiveTab} tabs={[{ value: 'discover', label: 'All leagues' }, { value: 'my-groups', label: 'Mine', count: myGroups.length }]} /></div>
            </div>

            {/* Groups grid */}
            {isLoading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading leagues">{[0, 1, 2].map(n => <Skeleton key={n} className="h-56 w-full" rounded="rounded-2xl" />)}</div>
            ) : displayedGroups.length === 0 ? (
                <EmptyState
                    title={activeTab === 'my-groups' ? 'You are not in a league yet.' : searchQuery ? 'No league matches.' : 'No leagues yet.'}
                    action={activeTab === 'my-groups' && <Button className="min-h-11" onClick={() => setActiveTab('discover')}>See all leagues</Button>}
                />
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {displayedGroups.map((group) => (
                            <GroupCard
                                key={group.id}
                                group={group}
                                onJoin={handleJoin}
                                onLeave={handleLeave}
                                userIsPremium={isPremium}
                            />
                        ))}
                    </div>

                    {/* Infinite scroll trigger for Discover tab */}
                    {activeTab === 'discover' && hasMore && (
                        <div ref={observerTarget} className="py-8 text-center">
                            {loadingMore ? (
                                <div className="flex items-center justify-center gap-2 text-pb-muted">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span className="text-sm">Loading more…</span>
                                </div>
                            ) : null}
                        </div>
                    )}
                </>
            )}

            {/* Create Group Modal */}
            <CreateGroupModal
                isOpen={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onSuccess={() => {
                    setShowCreateModal(false);
                    void fetchGroups();
                }}
            />
        </div>
    );
}
