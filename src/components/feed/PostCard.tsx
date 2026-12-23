import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { Edit2, Hand, MessageCircle, Pin, Trash2 } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { ProBadge, RoleBadge } from '@/components/common/ProBadge';
import { useAuth } from '@/contexts/AuthContext';
import { isFormerMember, type Decision } from '@/features/moderation/api';
import MemberLink from '@/features/moderation/MemberLink';
import MoreMenu, { type MenuItem } from '@/features/moderation/MoreMenu';
import { HiddenNote, useSafety } from '@/features/moderation/useSafety';
import { setWelcomePost } from '@/features/points/api';
import { getRtlClass } from '@/lib/rtl';
import { timeAgo } from '@/lib/timeAgo';
import { getPostAssets, type PostWithDetails } from '@/services';
import type { Asset } from '@/services/asset';
import type { ReactionType } from '@/types';
import { Avatar, tell } from '@/ui';
import CommentSection from './CommentSection';
import MediaGallery from './MediaGallery';
import { ReactionButton } from './reactions';
import VideoEmbed, { detectVideoLinks } from './VideoEmbed';

// Configure DOMPurify for safe HTML rendering
const SAFE = {
    ALLOWED_TAGS: [
        'p', 'br', 'b', 'i', 'em', 'strong', 'u', 's', 'strike',
        'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'a', 'span', 'div',
    ],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'style', 'iframe', 'form', 'input', 'object', 'embed'],
    FORBID_ATTR: ['onerror', 'onclick', 'onload', 'onmouseover'],
};

function cleanHtml(html: string): string {
    return DOMPurify.sanitize(html, SAFE)
        // Regular spaces instead of &nbsp;, so the browser can break lines
        .replace(/&nbsp;/g, ' ')
        // Breaks after a dash come from the editor, not from the writer
        .replace(/([-–—])\s*<br\s*\/?>\s*/gi, '$1 ')
        .replace(/([-–—])\s*<\/p>\s*<p[^>]*>\s*/gi, '$1 ')
        // Word Joiner (U+2060) after dashes prevents a line break there
        .replace(/([–—])/g, '$1\u2060');
}

interface PostCardProps {
    post: PostWithDetails;
    userReaction?: ReactionType | null;
    onEdit?: (post: PostWithDetails) => void;
    onDelete?: (postId: string) => void;
    onPin?: (postId: string) => void;
    /** On its own page: the whole text, the title as the page title, and the comments open. */
    page?: boolean;
    isFollowingAuthor?: boolean;
    onFollowToggle?: (authorId: string) => void;
    /** An admin hid the post or showed it again. */
    onModerated?: (postId: string, action: Decision) => void;
}

/** About seven lines. Longer posts end with "See more" in the feed. */
const COLLAPSED_HEIGHT = 176;

function PostCard({ post, userReaction, onEdit, onDelete, onPin, page = false, isFollowingAuthor, onFollowToggle, onModerated }: PostCardProps) {
    const { user, profile, isPlatformAdmin } = useAuth();
    const [assets, setAssets] = useState<Asset[]>(post.assets ?? []);
    const [showComments, setShowComments] = useState(page);
    const [commentCount, setCommentCount] = useState(post.comment_count);
    useEffect(() => setCommentCount(post.comment_count), [post.comment_count]);
    const [isExpanded, setIsExpanded] = useState(page);
    const [isLong, setIsLong] = useState(false);
    const text = useRef<HTMLDivElement>(null);

    const isAuthor = user?.id === post.author_id;
    const former = isFormerMember(post.author);
    const [hidden, setHidden] = useState(!!post.hidden_at);
    useEffect(() => setHidden(!!post.hidden_at), [post.hidden_at]);
    const [isWelcome, setIsWelcome] = useState(post.is_welcome);
    const [isPinned, setIsPinned] = useState(post.is_pinned);
    useEffect(() => { setIsWelcome(post.is_welcome); setIsPinned(post.is_pinned); }, [post.is_welcome, post.is_pinned]);
    const safety = useSafety({
        kind: 'post', id: post.id, author: post.author, hidden,
        onDecided: action => { setHidden(action === 'hide'); if (action === 'hide') setIsPinned(false); onModerated?.(post.id, action); },
    });
    // The welcome post of a league: commenting on it ticks a checklist step (P5).
    const canSetWelcome = (profile?.role === 'admin' || profile?.role === 'superadmin') && post.league?.kind === 'league';

    const toggleWelcome = async () => {
        const on = !isWelcome;
        try {
            await setWelcomePost(post.id, on);
            setIsWelcome(on);
            if (on) setIsPinned(true);
        } catch {
            tell('The welcome post was not changed. Please try again.', { bad: true });
        }
    };
    const items: MenuItem[] = [
        ...(isPlatformAdmin && onPin && !hidden ? [{ label: isPinned ? 'Unpin' : 'Pin', icon: Pin, onSelect: () => onPin(post.id) }] : []),
        ...(canSetWelcome && !hidden ? [{ label: isWelcome ? 'Not the welcome post' : 'Make welcome post', icon: Hand, onSelect: () => void toggleWelcome() }] : []),
        ...safety.items,
        ...(isAuthor && onEdit && !hidden ? [{ label: 'Edit', icon: Edit2, onSelect: () => onEdit(post) }] : []),
        ...(isAuthor && onDelete ? [{ label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(post.id) }] : []),
    ];

    const html = useMemo(() => cleanHtml(post.content), [post.content]);
    const videoLinks = useMemo(() => detectVideoLinks(post.content), [post.content]);

    // Lists bring the photos along; a post from elsewhere asks for its own.
    useEffect(() => {
        if (post.assets) { setAssets(post.assets); return; }
        let active = true;
        void getPostAssets(post.id).then(found => { if (active) setAssets(found); });
        return () => { active = false; };
    }, [post.id, post.updated_at, post.assets]);

    useLayoutEffect(() => {
        if (!page && text.current) setIsLong(text.current.scrollHeight > COLLAPSED_HEIGHT + 40);
    }, [html, page]);
    const folded = isLong && !isExpanded;

    const address = `/post/${post.id}`;
    const Title = page ? 'h1' : 'h3';
    const time = timeAgo(post.created_at);

    return (
        <article className="card p-4 sm:p-5">
            {(isPinned || isWelcome) && (
                <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-pb-accent-text"><Pin className="h-3.5 w-3.5" aria-hidden="true" />{isWelcome ? 'Welcome post' : 'Pinned'}</p>
            )}

            <div className="mb-3 flex items-start gap-3">
                <MemberLink person={post.author} className="shrink-0 rounded-full"><Avatar name={post.author.display_name} src={post.author.avatar_url} size={40} /><span className="sr-only">{post.author.display_name}</span></MemberLink>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5">
                        <MemberLink person={post.author} className="max-w-full truncate text-sm font-semibold text-pb-text hover:text-pb-accent-text">{post.author.display_name}</MemberLink>
                        {post.author.role && ['admin', 'superadmin', 'moderator'].includes(post.author.role)
                            ? <RoleBadge role={post.author.role} size="xs" />
                            : post.author.membership_type === 'premium' && <ProBadge size="xs" />}
                        {!isAuthor && !former && onFollowToggle && (
                            <button type="button" disabled={APP_CONFIG.demo.enabled} aria-pressed={!!isFollowingAuthor} aria-label={`${isFollowingAuthor ? 'Following' : 'Follow'} ${post.author.display_name}`} onClick={() => onFollowToggle(post.author.id)}
                                className={`-my-3 min-h-11 rounded-lg px-1.5 text-xs font-medium hover:underline ${isFollowingAuthor ? 'text-pb-muted' : 'text-pb-accent-text'}`}>
                                {isFollowingAuthor ? 'Following' : 'Follow'}
                            </button>
                        )}
                    </div>
                    <p className="truncate text-xs text-pb-muted">
                        {post.league && <><span className="font-semibold text-pb-accent-text" title={post.league.description ?? undefined}>{post.league.name}</span> · </>}
                        {!former && <span className="hidden sm:inline">@{post.author.username} · </span>}
                        {page ? time : <Link to={address} className="hover:underline">{time}</Link>}
                        {post.is_edited && ' (edited)'}
                    </p>
                </div>
                <MoreMenu items={items} label="Post menu" className="-mr-2 -mt-1.5" />
            </div>

            {safety.dialogs}
            {hidden && <HiddenNote kind="post" mine={isAuthor} />}

            {post.category && (
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-pb-muted"><span className="h-2 w-2 rounded-full bg-pb-accent" style={{ backgroundColor: post.category.color ?? undefined }} aria-hidden="true" />{post.category.name}</p>
            )}

            {post.title
                ? <Title className={`mb-1.5 break-words text-pb-text ${page ? 'text-2xl' : 'text-lg font-semibold'} ${getRtlClass(post.title)}`}>{page ? post.title : <Link to={address} className="hover:text-pb-accent-text">{post.title}</Link>}</Title>
                : page && <h1 className="sr-only">Post by {post.author.display_name}</h1>}
            <div ref={text} className={`rich-content text-base text-pb-text [overflow-wrap:anywhere] ${getRtlClass(post.content)} ${folded ? 'pb-more-below overflow-hidden' : ''}`}
                style={folded ? { maxHeight: COLLAPSED_HEIGHT } : undefined} dangerouslySetInnerHTML={{ __html: html }} />
            {isLong && (
                <button type="button" aria-expanded={isExpanded} onClick={() => setIsExpanded(!isExpanded)} className="-ml-2 min-h-11 rounded-xl px-2 text-sm font-medium text-pb-accent-text hover:underline">{isExpanded ? 'See less' : 'See more'}</button>
            )}

            {videoLinks.map(link => <VideoEmbed key={link} url={link} />)}
            {assets.length > 0 && <div className="mt-3"><MediaGallery assets={assets} /></div>}

            <div className="-mx-2 mt-2 flex items-center gap-1">
                <ReactionButton item={{ kind: 'post', id: post.id, counts: post.reaction_counts, mine: userReaction ?? null }}>
                    {!page && (
                        <button type="button" aria-expanded={showComments} aria-label={commentCount ? `${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}` : 'Comment'} onClick={() => setShowComments(!showComments)}
                            className={`flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium transition-colors hover:bg-pb-raised hover:text-pb-text ${showComments ? 'text-pb-accent-text' : 'text-pb-muted'}`}>
                            <MessageCircle className="h-5 w-5" aria-hidden="true" /><span className="num">{commentCount || 'Comment'}</span>
                        </button>
                    )}
                </ReactionButton>
            </div>

            {showComments && <CommentSection postId={post.id} title={page ? 'Comments' : undefined} onCommentCountChange={setCommentCount} />}
        </article>
    );
}

export default memo(PostCard, (prev, next) => (
    prev.post.id === next.post.id &&
    prev.post.updated_at === next.post.updated_at &&
    prev.post.is_pinned === next.post.is_pinned &&
    prev.post.is_welcome === next.post.is_welcome &&
    prev.post.hidden_at === next.post.hidden_at &&
    prev.post.comment_count === next.post.comment_count &&
    (prev.post.assets?.length ?? 0) === (next.post.assets?.length ?? 0) &&
    JSON.stringify(prev.post.reaction_counts) === JSON.stringify(next.post.reaction_counts) &&
    prev.userReaction === next.userReaction &&
    prev.isFollowingAuthor === next.isFollowingAuthor
));
