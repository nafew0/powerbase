import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { onPeopleChanged } from '@/features/moderation/api';
import { cacheInvalidate } from '@/lib/cache';
import {
    createComment, createRecordingComment, deleteComment, getComments, getRecordingComments, supabase, updateComment,
    type CommentWithAuthor,
} from '@/services';
import type { VoteType } from '@/services/commentVote';
import type { ReactionType } from '@/types';
import { Avatar, Button, Skeleton } from '@/ui';
import CommentForm from './CommentForm';
import CommentItem from './CommentItem';
import { NO_REACTIONS } from './reactions';

interface CommentSectionProps {
    postId?: string;
    /** A lesson instead of a post. */
    recordingId?: string;
    onCommentCountChange?: (count: number) => void;
    /** Without it the list follows the buttons of a card in the feed. */
    title?: string;
}

interface Loaded { comments: CommentWithAuthor[]; hasMore: boolean; reactions: Map<string, ReactionType>; votes: Map<string, VoteType> }

const count = (tree: CommentWithAuthor[]): number => tree.reduce((sum, comment) => sum + 1 + count(comment.replies ?? []), 0);
const find = (tree: CommentWithAuthor[], id: string): boolean => tree.some(comment => comment.id === id || find(comment.replies ?? [], id));
const without = (tree: CommentWithAuthor[], id: string): CommentWithAuthor[] =>
    tree.filter(comment => comment.id !== id).map(comment => comment.replies?.length ? { ...comment, replies: without(comment.replies, id) } : comment);
const withReply = (tree: CommentWithAuthor[], parent: string, reply: CommentWithAuthor): CommentWithAuthor[] =>
    tree.map(comment => comment.id === parent ? { ...comment, replies: [...(comment.replies ?? []), reply] }
        : comment.replies?.length ? { ...comment, replies: withReply(comment.replies, parent, reply) } : comment);

/** Brings one comment into view and keeps it there while photos above it still load. */
function holdInView(id: string) {
    const target = () => document.getElementById(`comment-${id}`);
    const show = () => target()?.scrollIntoView({ block: 'center', behavior: 'instant' });
    show();
    const observer = new ResizeObserver(show);
    observer.observe(document.body);
    const stop = () => { observer.disconnect(); events.forEach(event => window.removeEventListener(event, stop)); window.clearTimeout(timer); };
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    events.forEach(event => window.addEventListener(event, stop, { passive: true }));
    const timer = window.setTimeout(stop, 3000);
    return stop;
}

/** Comments under a post or a lesson, live. `?comment=<id>` in the address opens that one. */
export default function CommentSection({ postId, recordingId, onCommentCountChange, title }: CommentSectionProps) {
    const targetId = postId || recordingId || '';
    const isLesson = !!recordingId;
    const { user, profile } = useAuth();
    const userId = user?.id;
    const linked = useSearchParams()[0].get('comment');
    const [marked, setMarked] = useState<string | null>(null);
    const [loaded, setLoaded] = useState<Loaded>();
    const shown = useRef<CommentWithAuthor[]>([]);
    shown.current = loaded?.comments ?? [];
    const [failed, setFailed] = useState(false);
    // A link may point below the first page, and a new comment stands at the end.
    const all = useRef(!!linked);
    const request = useRef(0);
    const newest = useRef<string | null>(null);
    const report = useRef(onCommentCountChange);
    report.current = onCommentCountChange;

    const load = useCallback(async () => {
        if (!targetId) return;
        const mine = ++request.current;
        try {
            const result = await (isLesson ? getRecordingComments : getComments)(targetId, all.current ? 0 : undefined, userId);
            if (mine !== request.current) return;
            setLoaded({ comments: result.comments, hasMore: result.hasMore, reactions: result.userReactions as Loaded['reactions'], votes: result.userVotes as Loaded['votes'] });
            if (!result.hasMore) report.current?.(count(result.comments));
            setFailed(false);
        } catch {
            if (mine === request.current) setFailed(true);
        }
    }, [targetId, isLesson, userId]);
    /** Reads past the cache: someone changed something. */
    const refresh = useCallback(() => {
        cacheInvalidate(isLesson ? `comments:recording:${targetId}` : `comments:${targetId}`);
        return load();
    }, [isLesson, targetId, load]);
    const loadAll = useCallback(() => { all.current = true; return load(); }, [load]);

    useEffect(() => { void load(); }, [load]);
    // A member was blocked or unblocked: their comments go or come back.
    useEffect(() => onPeopleChanged(() => void refresh()), [refresh]);

    useEffect(() => {
        let timer: number | undefined;
        const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(() => void refresh(), 200); };
        const channel = supabase.channel(`comments-${isLesson ? 'recording' : 'post'}-${targetId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'comments', filter: `${isLesson ? 'recording_id' : 'post_id'}=eq.${targetId}` },
                soon)
            // A deleted comment brings only its id, so the filter above never sees it.
            .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'comments' }, ({ old }) => { if (find(shown.current, old.id)) soon(); })
            .subscribe();
        return () => { window.clearTimeout(timer); void supabase.removeChannel(channel); };
    }, [targetId, isLesson, refresh]);

    // The comment from the address.
    const ready = !!loaded;
    const here = !!linked && !!loaded && find(loaded.comments, linked);
    const missing = !!linked && ready && !here && !loaded.hasMore;
    useEffect(() => { if (linked && ready && !here && !all.current) void loadAll(); }, [linked, ready, here, loadAll]);
    useEffect(() => {
        if (!linked || !here) return;
        setMarked(linked);
        const stop = holdInView(linked);
        const timer = window.setTimeout(() => setMarked(null), 4000);
        return () => { stop(); window.clearTimeout(timer); };
    }, [linked, here, setMarked]);

    // My new comment stands at the end of the list, which may be off screen.
    useEffect(() => {
        if (!newest.current) return;
        document.getElementById(`comment-${newest.current}`)?.scrollIntoView({ block: 'nearest' });
        newest.current = null;
    }, [loaded]);

    const change = (edit: (tree: CommentWithAuthor[]) => CommentWithAuthor[]) => setLoaded(now => now && { ...now, comments: edit(now.comments) });
    /** The feed and the post page read their numbers again. */
    const elsewhere = () => { if (postId) { cacheInvalidate('posts:'); cacheInvalidate(`post:${postId}`); } };

    const create = async (content: string, parentId?: string) => {
        if (!user || !profile) return;
        const id = `temp-${Date.now()}`;
        const now = new Date().toISOString();
        const draft: CommentWithAuthor = {
            id, post_id: postId || null, recording_id: recordingId || null, author_id: user.id, content, parent_comment_id: parentId || null,
            is_edited: false, created_at: now, updated_at: now, hidden_at: null, replies: [],
            author: { id: user.id, username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url, membership_type: profile.membership_type, role: profile.role },
            reaction_counts: NO_REACTIONS, vote_counts: { upvotes: 0, downvotes: 0, score: 0 },
        };
        newest.current = id;
        change(tree => parentId ? withReply(tree, parentId, draft) : [...tree, draft]);
        try {
            if (recordingId) await createRecordingComment(recordingId, user.id, content, parentId);
            else if (postId) await createComment(postId, user.id, content, parentId);
        } catch (error) {
            change(tree => without(tree, id));
            throw error;
        }
        elsewhere();
        all.current = true;
        await refresh();
    };
    const edit = async (id: string, content: string) => { await updateComment(id, content, targetId); await refresh(); };
    const remove = async (id: string) => { await deleteComment(id, targetId); elsewhere(); await refresh(); };

    // The rows are memoised, so they call through this.
    const actions = useRef({ create, edit, remove });
    actions.current = { create, edit, remove };
    const onReply = useCallback((content: string, parentId: string) => actions.current.create(content, parentId), []);
    const onEdit = useCallback((id: string, content: string) => actions.current.edit(id, content), []);
    const onDelete = useCallback((id: string) => actions.current.remove(id), []);

    return (
        <section aria-label="Comments" className="mt-3 border-t border-pb-border pt-4">
            {title && <h2 className="mb-3 text-lg text-pb-text">{title}</h2>}
            {user && (
                <div className="flex items-start gap-3">
                    <Avatar name={profile?.display_name ?? '?'} src={profile?.avatar_url} size={36} className="mt-1" />
                    <div className="min-w-0 flex-1"><CommentForm onSubmit={content => create(content)} /></div>
                </div>
            )}
            {missing && <p role="status" className="mt-3 rounded-xl border border-pb-border bg-pb-raised/50 px-3 py-2 text-sm text-pb-muted">The comment from your link is not here any more.</p>}
            {failed && <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-pb-text"><p role="alert">The comments did not load.</p><Button variant="secondary" size="sm" className="min-h-11" onClick={() => void refresh()}>Try again</Button></div>}
            {!loaded && !failed && (
                <div role="status" aria-label="Loading comments" className="mt-4 space-y-4">
                    {[0, 1].map(n => <div key={n} className="flex gap-3"><Skeleton className="h-9 w-9 shrink-0" rounded="rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-full" /></div></div>)}
                </div>
            )}
            {loaded?.comments.length === 0 && <p className="mt-4 text-sm text-pb-muted">No comments yet. Yours can be the first.</p>}
            {loaded && loaded.comments.length > 0 && (
                <div className="mt-2">
                    {loaded.comments.map(comment => (
                        <CommentItem key={comment.id} comment={comment} onReply={onReply} onEdit={onEdit} onDelete={onDelete} userReactions={loaded.reactions} userVotes={loaded.votes} marked={marked} />
                    ))}
                    {loaded.hasMore && <Button variant="secondary" block className="mt-3 min-h-11" onClick={() => void loadAll()}>Show all comments</Button>}
                </div>
            )}
        </section>
    );
}
