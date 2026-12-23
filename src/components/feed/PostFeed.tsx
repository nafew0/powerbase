import { lazy, Suspense, useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useInView } from 'react-intersection-observer';
import { ChevronUp } from 'lucide-react';
import { onPeopleChanged } from '@/features/moderation/api';
import { PB_FEATURES } from '@/config/features';
import { PostWithDetails, getPosts, getCategories, getUserReactionsForItems, deletePost as deletePostService, togglePinPost, getPostById, supabase } from '@/services';
import { toggleFollow, getFollowedUserIds, getFollowStatusForUsers } from '@/services/follow';
import { cacheInvalidate } from '@/lib/cache';
import { Category, ReactionType } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { APP_CONFIG } from '@/config/app';
import { askFirst, Avatar, Button, Card, EmptyState, tell } from '@/ui';
import PostCard from './PostCard';
import PostSkeleton from './PostSkeleton';
import PinnedPosts from './PinnedPosts';
import CategoryFilter, { SortOption } from './CategoryFilter';

const CreatePostModal = lazy(() => import('./CreatePostModal'));

// ── Module-level feed state cache ──
// Persists feed data across component unmounts during SPA navigation
// so navigating away and back doesn't trigger a full reload.
interface FeedCacheEntry {
    posts: PostWithDetails[];
    userReactions: Map<string, ReactionType>;
    followedAuthors: Set<string>;
    offset: number;
    hasMore: boolean;
    timestamp: number;
}

const feedCache = new Map<string, FeedCacheEntry>();
const FEED_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
// Nobody finds a blocked member in a list that was kept for later.
onPeopleChanged(() => feedCache.clear());

function getFeedCacheKey(userId: string | undefined, feedMode: string, groupId?: string | null): string {
    return `feed:${userId ?? 'anonymous'}:${feedMode}:${groupId ?? 'general'}`;
}

// Cards below the screen wait until they come near it, and then stay: an open
// comment field keeps its text and photos are not loaded twice.
function LaterPostCard(props: React.ComponentProps<typeof PostCard>) {
    const { ref, inView } = useInView({ rootMargin: '800px', triggerOnce: true });
    return <div ref={ref}>{inView ? <PostCard {...props} /> : <PostSkeleton />}</div>;
}

interface PostFeedProps {
    groupId?: string | null;
    canPost?: boolean;
    filters?: React.ReactNode;
    /** Shown instead of the composer when the member cannot post here. */
    joinPrompt?: React.ReactNode;
    feedMode?: 'community' | 'home' | 'explore' | 'group';
}

const POSTS_PER_PAGE = 10;

export default function PostFeed({
    groupId,
    feedMode = 'group',
    canPost = true,
    filters,
    joinPrompt = <Link className="btn-secondary" to="/leagues">Join this league to post</Link>,
}: PostFeedProps) {
    const { user, profile } = useAuth();

    // Check for cached feed state on initial render
    const cacheKey = getFeedCacheKey(user?.id, feedMode, groupId);
    // Community filters overlap. A post created in one view also belongs in All.
    const cachedFeed = feedMode === 'community' ? undefined : feedCache.get(cacheKey);
    const hasFreshCache = cachedFeed && (Date.now() - cachedFeed.timestamp < FEED_CACHE_TTL);

    const [posts, setPosts] = useState<PostWithDetails[]>(hasFreshCache ? cachedFeed.posts : []);
    const [categories, setCategories] = useState<Category[]>([]);
    const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
    const [adminOnly, setAdminOnly] = useState(false);
    const [sortBy, setSortBy] = useState<SortOption>('newest');
    const [userReactions, setUserReactions] = useState<Map<string, ReactionType>>(hasFreshCache ? cachedFeed.userReactions : new Map());
    const [isLoading, setIsLoading] = useState(!hasFreshCache);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(hasFreshCache ? cachedFeed.hasMore : true);
    const [offset, setOffset] = useState(hasFreshCache ? cachedFeed.offset : 0);
    const loadMoreRef = useRef<HTMLDivElement>(null);
    const [followedAuthors, setFollowedAuthors] = useState<Set<string>>(hasFreshCache ? cachedFeed.followedAuthors : new Set());

    // Pending posts buffer: real-time new posts accumulate here instead of auto-prepending
    const [pendingPosts, setPendingPosts] = useState<PostWithDetails[]>([]);

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPost, setEditingPost] = useState<PostWithDetails | null>(null);
    // The composer loads with its first use
    const composerUsed = useRef(false);
    if (isModalOpen) composerUsed.current = true;
    const [failed, setFailed] = useState(false);

    // "/?compose=1" opens the composer (the checklist and the leaderboard link to it)
    const [searchParams, setSearchParams] = useSearchParams();
    const wantsComposer = searchParams.has('compose');
    useEffect(() => {
        if (!wantsComposer) return;
        setIsModalOpen(canPost);
        setSearchParams(params => { params.delete('compose'); return params; }, { replace: true });
    }, [wantsComposer, canPost, setSearchParams]);

    // Fetch categories on mount
    useEffect(() => {
        const loadCategories = async () => {
            const cats = await getCategories(groupId ?? undefined);
            setCategories(cats);
        };
        loadCategories();
    }, [groupId]);

    const shown = useRef(0);
    shown.current = posts.length;

    // Fetch posts
    /** `quiet` reads everything on the screen again without taking it away. */
    const loadPosts = useCallback(async (reset = false, quiet = false) => {
        const newOffset = reset ? 0 : offset;
        const limit = quiet ? Math.max(POSTS_PER_PAGE, shown.current) : POSTS_PER_PAGE;
        setFailed(false);

        if (reset) {
            if (!quiet) setIsLoading(true);
        } else {
            setIsLoadingMore(true);
        }

        try {
            // For home feed, get followed user IDs to filter posts
            let followedUserIds: string[] | undefined;
            if (feedMode === 'home' && user) {
                const followed = await getFollowedUserIds(user.id);
                // Include current user's own posts
                followedUserIds = [...followed, user.id];
            }

            const { posts: newPosts, hasMore: more } = await getPosts(groupId, {
                limit,
                offset: newOffset,
                categoryId: selectedCategoryId || undefined,
                adminOnly,
                sortBy,
                followedUserIds,
                pinnedFirst: feedMode !== 'explore',
            });

            if (reset) {
                setPosts(newPosts);
                setOffset(limit);
            } else {
                setPosts((prev) => {
                    const existingIds = new Set(prev.map(post => post.id));
                    return [...prev, ...newPosts.filter(post => !existingIds.has(post.id))];
                });
                setOffset((prev) => prev + POSTS_PER_PAGE);
            }
            setHasMore(more);

            // Fetch user reactions and follow statuses for these posts
            if (user && newPosts.length > 0) {
                const postIds = newPosts.map((p) => p.id);
                const reactions = await getUserReactionsForItems(user.id, 'post', postIds);
                setUserReactions((prev) => {
                    const updated = new Map(prev);
                    reactions.forEach((value, key) => updated.set(key, value));
                    return updated;
                });

                // Batch fetch follow statuses for all unique authors
                const authorIds = [...new Set(newPosts.map(p => p.author.id).filter(id => id !== user.id))];
                if (authorIds.length > 0) {
                    const followStatuses = await getFollowStatusForUsers(user.id, authorIds);
                    setFollowedAuthors(prev => {
                        const updated = new Set(prev);
                        // Add followed authors
                        followStatuses.forEach(id => updated.add(id));
                        // Remove unfollowed authors that were in this batch
                        authorIds.forEach(id => {
                            if (!followStatuses.has(id)) {
                                updated.delete(id);
                            }
                        });
                        return updated;
                    });
                }
            }
        } catch (error) {
            console.error('Error loading posts:', error);
            setFailed(true);
        } finally {
            setIsLoading(false);
            setIsLoadingMore(false);
        }
    }, [groupId, feedMode, offset, selectedCategoryId, adminOnly, sortBy, user]);

    // Callbacks inside memoised cards use the filters of now, not of their first render
    const latestLoad = useRef(loadPosts);
    latestLoad.current = loadPosts;

    // Track whether this is the initial mount (to skip reload if cache is fresh)
    const isInitialMount = useRef<boolean>(true);

    // Load posts on mount and when filters change
    useEffect(() => {
        // On first mount with a fresh cache and default filters, show it and look for changes
        if (isInitialMount.current && hasFreshCache && !selectedCategoryId && !adminOnly && sortBy === 'newest') {
            isInitialMount.current = false;
            void loadPosts(true, true);
            return;
        }
        isInitialMount.current = false;
        // Clear pending posts when filters change or fresh load
        setPendingPosts([]);
        loadPosts(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [groupId, selectedCategoryId, adminOnly, sortBy]);

    // Real-time subscription
    useEffect(() => {
        // Channel name and filter setup
        // undefined groupId = all posts (home feed)
        // null groupId = general posts only (no group)
        // string groupId = specific group posts
        let channelName: string;
        let filter: string | undefined;

        if (groupId === undefined) {
            channelName = 'posts-all';
            filter = undefined; // No filter - listen to all posts
        } else if (groupId === null) {
            channelName = 'posts-general';
            filter = 'group_id=is.null';
        } else {
            channelName = `posts-group-${groupId}`;
            filter = `group_id=eq.${groupId}`;
        }

        const channel = supabase
            .channel(channelName)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'posts',
                    ...(filter && { filter }),
                },
                async (payload) => {
                    cacheInvalidate('posts:');
                    const newPostId = payload.new.id;
                    // Fetch full post details (with author, counts, etc.)
                    const post = await getPostById(newPostId).catch(() => null);
                    if (post) {
                        if (groupId === undefined && post.league?.kind === 'classroom') return;
                        // For home feed, only show posts from followed users, admin/mods, or self
                        if (feedMode === 'home' && user) {
                            const authorRole = post.author.role;
                            const isAdminMod = authorRole && ['admin', 'superadmin', 'moderator'].includes(authorRole);
                            const isFollowed = followedAuthors.has(post.author.id);
                            const isOwnPost = post.author_id === user.id;
                            if (!isFollowed && !isAdminMod && !isOwnPost) return;
                        }
                        // Own posts: prepend immediately. Others: buffer for "Show X new posts" banner
                        if (post.author_id === user?.id) {
                            setPosts((prev) => prev.some(existing => existing.id === post.id) ? prev : [post, ...prev]);
                        } else {
                            setPendingPosts((prev) => {
                                // Deduplicate
                                if (prev.some(p => p.id === post.id)) return prev;
                                return [post, ...prev];
                            });
                        }
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'posts',
                    ...(filter && { filter }),
                },
                async (payload) => {
                    const updatedPostId = payload.new.id;
                    cacheInvalidate('posts:');
                    cacheInvalidate(`post:${updatedPostId}`);
                    const updatedPost = await getPostById(updatedPostId).catch(() => null);
                    if (updatedPost) {
                        setPosts((prev) =>
                            prev.map((p) => (p.id === updatedPostId ? updatedPost : p))
                        );
                        setPendingPosts((prev) => prev.map((p) => (p.id === updatedPostId ? updatedPost : p)));
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    // Without the filter: a deleted row brings only its id, so a filter would let nothing through.
                    event: 'DELETE',
                    schema: 'public',
                    table: 'posts',
                },
                (payload) => {
                    const deletedId = payload.old.id;
                    setPosts((prev) => prev.filter((p) => p.id !== deletedId));
                    // Also remove from pending buffer if it was there
                    setPendingPosts((prev) => prev.filter((p) => p.id !== deletedId));
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [groupId, feedMode, user?.id]);

    // A member was blocked or unblocked: their posts go at once, or come back.
    useEffect(() => onPeopleChanged(memberId => {
        setPosts(prev => prev.filter(post => post.author_id !== memberId));
        setPendingPosts(prev => prev.filter(post => post.author_id !== memberId));
        void latestLoad.current(true, true);
    }), []);

    // Infinite scroll observer
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasMore && !isLoadingMore && !isLoading && !failed) {
                    loadPosts(false);
                }
            },
            { rootMargin: '600px' }
        );

        if (loadMoreRef.current) {
            observer.observe(loadMoreRef.current);
        }

        return () => observer.disconnect();
    }, [hasMore, isLoadingMore, isLoading, failed, loadPosts]);

    const handleCategoryChange = (categoryId: string | null) => {
        setAdminOnly(false);
        setSelectedCategoryId(categoryId);
    };

    const handleToggleAdminOnly = () => {
        setAdminOnly((prev) => !prev);
        setSelectedCategoryId(null);
    };

    const handleSortChange = (sort: SortOption) => {
        setSortBy(sort);
    };

    const handleEditPost = useCallback((post: PostWithDetails) => {
        setEditingPost(post);
        setIsModalOpen(true);
    }, []);

    const handleDeletePost = useCallback(async (postId: string) => {
        if (!await askFirst({ title: 'Delete this post?', text: 'Its photos and comments are deleted too, and its points go back. This cannot be undone.', action: 'Delete', danger: true })) return;

        try {
            await deletePostService(postId);
            setPosts((prev) => prev.filter((p) => p.id !== postId));
        } catch (error) {
            console.error('Error deleting post:', error);
            tell('The post was not deleted. Please try again.', { bad: true });
        }
    }, []);

    const handlePinPost = useCallback(async (postId: string) => {
        try {
            const updatedPost = await togglePinPost(postId);
            setPosts((prev) =>
                prev.map((p) => (p.id === postId ? { ...p, is_pinned: updatedPost.is_pinned } : p))
            );
            tell(updatedPost.is_pinned ? 'Pinned. It stands above the feed now.' : 'Not pinned any more.');
        } catch (error) {
            console.error('Error toggling pin:', error);
            tell('Nothing changed. Please try again.', { bad: true });
        }
    }, []);

    const handleFollowToggle = useCallback(async (authorId: string) => {
        if (!user) return;

        const wasFollowing = followedAuthors.has(authorId);

        // Optimistic update
        setFollowedAuthors(prev => {
            const updated = new Set(prev);
            if (wasFollowing) {
                updated.delete(authorId);
            } else {
                updated.add(authorId);
            }
            return updated;
        });

        try {
            await toggleFollow(user.id, authorId);
            cacheInvalidate(`follows:${user.id}`);
        } catch (error) {
            // Revert on failure
            setFollowedAuthors(prev => {
                const reverted = new Set(prev);
                if (wasFollowing) {
                    reverted.add(authorId);
                } else {
                    reverted.delete(authorId);
                }
                return reverted;
            });
            console.error('Error toggling follow:', error);
        }
    }, [user, followedAuthors]);

    // Merge pending posts into the feed when user clicks the banner
    const showPendingPosts = useCallback(() => {
        setPosts((prev) => {
            const existingIds = new Set(prev.map(p => p.id));
            const newPosts = pendingPosts.filter(p => !existingIds.has(p.id));
            return [...newPosts, ...prev];
        });
        setPendingPosts([]);
        // Scroll to top smoothly
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [pendingPosts]);

    // Save feed state to module-level cache on unmount
    useEffect(() => {
        return () => {
            // Only cache if we have posts (don't cache empty states)
            if (feedMode !== 'community' && posts.length > 0) {
                feedCache.set(cacheKey, {
                    posts,
                    userReactions,
                    followedAuthors,
                    offset,
                    hasMore,
                    timestamp: Date.now(),
                });
            }
        };
    // Save on unmount only — we capture latest values via closure
    }, [posts, userReactions, followedAuthors, offset, hasMore, cacheKey, feedMode]);

    const handleSuccess = () => {
        feedCache.clear();
        void loadPosts(true, true);
    };

    const isExplore = feedMode === 'explore';
    const pinned = isExplore ? [] : posts.filter(p => p.is_pinned)
        .sort((a, b) => Number(b.is_welcome) - Number(a.is_welcome) || new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    const regular = isExplore ? posts : posts.filter(p => !p.is_pinned);

    return (
        <div className="space-y-4">
            {!canPost && joinPrompt}
            {canPost && !APP_CONFIG.demo.enabled && (
                <Card className="flex items-center gap-3 !p-3 sm:!p-4">
                    <Avatar name={profile?.display_name ?? '?'} src={profile?.avatar_url} size={40} />
                    <button type="button" onClick={() => setIsModalOpen(true)}
                        className="min-h-11 flex-1 rounded-xl border border-pb-border bg-pb-raised/50 px-4 text-left text-sm text-pb-muted transition-colors hover:border-primary-400/60 hover:text-pb-text">
                        Write something...
                    </button>
                </Card>
            )}

            {filters}
            {categories.length > 0 && (
                <CategoryFilter
                    categories={categories}
                    selectedCategoryId={selectedCategoryId}
                    onSelectCategory={handleCategoryChange}
                    adminOnly={adminOnly}
                    onToggleAdminOnly={handleToggleAdminOnly}
                    sortBy={sortBy}
                    onSortChange={handleSortChange}
                />
            )}

            {pendingPosts.length > 0 && (
                <div className="sticky top-20 z-30 flex justify-center" aria-live="polite">
                    <Button className="min-h-11 rounded-full" onClick={showPendingPosts}><ChevronUp className="h-4 w-4" />{pendingPosts.length} new {pendingPosts.length === 1 ? 'post' : 'posts'}</Button>
                </div>
            )}

            {isLoading ? <div className="space-y-4" role="status" aria-label="Loading posts">{[1, 2, 3].map(n => <PostSkeleton key={n} />)}</div>
                : failed && !posts.length ? <Card><EmptyState title="The posts did not load. Check your connection." action={<Button onClick={() => void loadPosts(true)}>Try again</Button>} /></Card>
                    : <>
                        <PinnedPosts posts={pinned} />
                        {regular.length > 0 && <h2 className="sr-only">Posts</h2>}
                        {regular.map((post, index) => {
                            // The first three are on the screen at once
                            const Item = index < 3 ? PostCard : LaterPostCard;
                            return (
                                <Item
                                    key={post.id}
                                    post={post}
                                    userReaction={userReactions.get(post.id)}
                                    isFollowingAuthor={followedAuthors.has(post.author.id)}
                                    onFollowToggle={handleFollowToggle}
                                    onEdit={handleEditPost}
                                    onDelete={handleDeletePost}
                                    onPin={handlePinPost}
                                />
                            );
                        })}
                        {posts.length === 0 && (
                            <Card>
                                <EmptyState
                                    title={feedMode === 'home' ? 'Follow members to see their posts here. Posts by admins always show.' : canPost ? 'No posts yet. The first one can be yours.' : 'No posts yet.'}
                                    action={feedMode === 'home' ? PB_FEATURES.explore && <Link to="/explore" className="btn-secondary">Explore posts</Link>
                                        : canPost && !APP_CONFIG.demo.enabled && <Button onClick={() => setIsModalOpen(true)}>Write a post</Button>}
                                />
                            </Card>
                        )}
                    </>}

            <div ref={loadMoreRef}>
                {isLoadingMore && <PostSkeleton />}
                {failed && posts.length > 0 && <Card className="flex flex-wrap items-center justify-between gap-3 text-sm text-pb-text"><p role="alert">Older posts did not load.</p><Button variant="secondary" size="sm" className="min-h-11" onClick={() => void loadPosts(false)}>Try again</Button></Card>}
            </div>

            {composerUsed.current && (
                <Suspense fallback={null}>
                    <CreatePostModal
                        isOpen={isModalOpen}
                        groupId={groupId}
                        editingPost={editingPost}
                        onClose={() => { setIsModalOpen(false); setEditingPost(null); }}
                        onSuccess={handleSuccess}
                    />
                </Suspense>
            )}
        </div>
    );
}
