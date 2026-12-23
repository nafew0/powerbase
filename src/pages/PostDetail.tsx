import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PostCard from '@/components/feed/PostCard';
import PostSkeleton from '@/components/feed/PostSkeleton';
import { useAuth } from '@/contexts/AuthContext';
import TopFiveCard from '@/features/leaderboard/TopFiveCard';
import { isFormerMember, onPeopleChanged } from '@/features/moderation/api';
import MemberLink from '@/features/moderation/MemberLink';
import { DESKTOP, useMediaQuery } from '@/hooks';
import { cacheInvalidate } from '@/lib/cache';
import { getPostById, getUserReactionsForItems, type PostWithDetails } from '@/services';
import { deletePost, togglePinPost } from '@/services/post';
import type { ReactionType } from '@/types';
import { askFirst, Avatar, Button, Card, EmptyState, tell } from '@/ui';

const CreatePostModal = lazy(() => import('@/components/feed/CreatePostModal'));

/** One post with its comments open. `?comment=<id>` goes to one of them. */
export default function PostDetail() {
    const { postId } = useParams<{ postId: string }>();
    const navigate = useNavigate();
    const cameFromApp = useLocation().key !== 'default';
    const { user } = useAuth();
    const userId = user?.id;
    // Phones have no rail, and make none of its requests.
    const isDesktop = useMediaQuery(DESKTOP);

    const [post, setPost] = useState<PostWithDetails | null>();
    const [mine, setMine] = useState<ReactionType | null>(null);
    const [failed, setFailed] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const editorUsed = useRef(false);
    if (isEditing) editorUsed.current = true;

    const load = useCallback(async () => {
        if (!postId) return;
        setFailed(false);
        try {
            const [found, reactions] = await Promise.all([
                getPostById(postId),
                userId ? getUserReactionsForItems(userId, 'post', [postId]) : new Map<string, ReactionType>(),
            ]);
            setPost(found);
            setMine(reactions.get(postId) ?? null);
        } catch { setFailed(true); }
    }, [postId, userId]);
    const reload = () => { cacheInvalidate(`post:${postId}`); return load(); };
    useEffect(() => { setPost(undefined); void load(); }, [load]);

    // The author was blocked: this page is out of sight now.
    const authorId = post?.author_id;
    useEffect(() => onPeopleChanged(memberId => { if (memberId === authorId) navigate('/', { replace: true }); }), [authorId, navigate]);

    const remove = async (id: string) => {
        if (!await askFirst({ title: 'Delete this post?', text: 'Its photos and comments are deleted too, and its points go back. This cannot be undone.', action: 'Delete', danger: true })) return;
        try { await deletePost(id); navigate('/', { replace: true }); tell('Your post is deleted.'); } catch { tell('The post was not deleted. Please try again.', { bad: true }); }
    };
    const pin = async (id: string) => {
        try {
            const { is_pinned } = await togglePinPost(id);
            setPost(now => now && { ...now, is_pinned });
            tell(is_pinned ? 'Pinned. It stands above the feed now.' : 'Not pinned any more.');
        } catch { tell('Nothing changed. Please try again.', { bad: true }); }
    };

    return (
        <>
            {isDesktop && post && (
                <aside aria-label="About this post" className="fixed right-0 top-16 h-[calc(100vh-4rem)] w-80 space-y-4 overflow-y-auto border-l border-pb-border p-4 scrollbar-thin">
                    <Card className="space-y-4">
                        <h2 className="text-lg text-pb-text">Posted by</h2>
                        <div className="flex items-center gap-3">
                            <Avatar name={post.author.display_name} src={post.author.avatar_url} size={48} />
                            <p className="min-w-0"><span className="block truncate font-semibold text-pb-text">{post.author.display_name}</span>{!isFormerMember(post.author) && <span className="block truncate text-sm text-pb-muted">@{post.author.username}</span>}</p>
                        </div>
                        {!isFormerMember(post.author) && <MemberLink person={post.author} className="btn-secondary min-h-11 w-full">View profile</MemberLink>}
                    </Card>
                    <TopFiveCard />
                </aside>
            )}
            <div className="lg:mr-80">
                <div className="mx-auto max-w-2xl space-y-3 px-4 py-4 sm:px-6 lg:py-6">
                    <button type="button" onClick={() => cameFromApp ? navigate(-1) : navigate('/')} className="btn-ghost -ml-3 min-h-11 px-3"><ArrowLeft className="h-5 w-5" aria-hidden="true" />{cameFromApp ? 'Back' : 'Home'}</button>
                    {failed ? <Card><EmptyState title="The post did not load. Check your connection." action={<Button onClick={() => void load()}>Try again</Button>} /></Card>
                        : post === undefined ? <div role="status" aria-label="Loading the post"><PostSkeleton /></div>
                            : post === null ? <Card><h1 className="sr-only">Post not found</h1><EmptyState title="Post not found. It may have been deleted, or it is not open to you." action={<Link to="/" className="btn-primary min-h-11">Open the feed</Link>} /></Card>
                                : (
                                    <PostCard
                                        key={post.id}
                                        page
                                        post={post}
                                        userReaction={mine}
                                        onEdit={() => setIsEditing(true)}
                                        onDelete={id => void remove(id)}
                                        onPin={id => void pin(id)}
                                        onModerated={() => void reload()}
                                    />
                                )}
                </div>
            </div>
            {editorUsed.current && post && (
                <Suspense fallback={null}>
                    <CreatePostModal isOpen={isEditing} editingPost={post} onClose={() => setIsEditing(false)} onSuccess={() => void reload()} />
                </Suspense>
            )}
        </>
    );
}
