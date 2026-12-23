import { useEffect, useState, memo } from 'react';
import { ChevronDown, ChevronUp, Edit2, MessageCircle, Trash2 } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { ProBadge, RoleBadge } from '@/components/common/ProBadge';
import { useAuth } from '@/contexts/AuthContext';
import MemberLink from '@/features/moderation/MemberLink';
import MoreMenu, { type MenuItem } from '@/features/moderation/MoreMenu';
import { HiddenNote, useSafety } from '@/features/moderation/useSafety';
import { linkify } from '@/lib/linkify';
import { getRtlClass } from '@/lib/rtl';
import { timeAgo } from '@/lib/timeAgo';
import type { CommentWithAuthor } from '@/services';
import { toggleCommentVote, type VoteCounts, type VoteType } from '@/services/commentVote';
import type { ReactionType } from '@/types';
import { askFirst, Avatar, tell } from '@/ui';
import CommentForm from './CommentForm';
import { NO_REACTIONS, ReactionButton } from './reactions';

interface CommentItemProps {
    comment: CommentWithAuthor;
    onReply: (content: string, parentId: string) => Promise<void>;
    onEdit: (commentId: string, content: string) => Promise<void>;
    onDelete: (commentId: string) => Promise<void>;
    depth?: number;
    userReactions: Map<string, ReactionType>;
    userVotes: Map<string, VoteType>;
    /** The comment a link points to: it is marked for a moment. */
    marked?: string | null;
}

const MAX_DEPTH = 3;
const NO_VOTES: VoteCounts = { upvotes: 0, downvotes: 0, score: 0 };

/** Up and down. Shows the change at once and takes it back when saving fails. */
function Votes({ id, counts, mine }: { id: string; counts: VoteCounts; mine: VoteType | null }) {
    const { user } = useAuth();
    const [now, setNow] = useState({ counts, mine });
    const [busy, setBusy] = useState(false);
    const server = JSON.stringify([counts, mine]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => setNow({ counts, mine }), [server]);

    async function vote(type: VoteType) {
        if (!user || busy) return;
        setBusy(true);
        const before = now;
        const next = { ...before.counts };
        if (before.mine) next[before.mine === 'up' ? 'upvotes' : 'downvotes']--;
        const chosen = before.mine === type ? null : type;
        if (chosen) next[chosen === 'up' ? 'upvotes' : 'downvotes']++;
        next.score = next.upvotes - next.downvotes;
        setNow({ counts: next, mine: chosen });
        try { await toggleCommentVote(user.id, id, type); } catch {
            setNow(before);
            tell('Your vote was not saved. Please try again.', { bad: true });
        } finally { setBusy(false); }
    }
    const button = (type: VoteType, label: string, Icon: typeof ChevronUp) => (
        <button type="button" aria-label={label} title={label} aria-pressed={now.mine === type} disabled={busy || APP_CONFIG.demo.enabled} onClick={() => void vote(type)}
            className={`flex h-11 w-8 items-center justify-center rounded-lg transition-colors hover:bg-pb-raised hover:text-pb-text ${now.mine === type ? 'text-pb-accent-text' : 'text-pb-muted'}`}><Icon className="h-4 w-4" /></button>
    );
    return (
        <div className="flex items-center" role="group" aria-label="Vote">
            {button('up', 'Upvote', ChevronUp)}
            {now.counts.score !== 0 && <span className="min-w-4 text-center text-xs font-semibold text-pb-text num"><span className="sr-only">Score </span>{now.counts.score}</span>}
            {button('down', 'Downvote', ChevronDown)}
        </div>
    );
}

function CommentItem({ comment, onReply, onEdit, onDelete, depth = 0, userReactions, userVotes, marked }: CommentItemProps) {
    const { user } = useAuth();
    const [showReplies, setShowReplies] = useState(true);
    const [isReplying, setIsReplying] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    const isAuthor = !APP_CONFIG.demo.enabled && user?.id === comment.author_id;
    const [hidden, setHidden] = useState(!!comment.hidden_at);
    useEffect(() => setHidden(!!comment.hidden_at), [comment.hidden_at]);
    const safety = useSafety({ kind: 'comment', id: comment.id, author: comment.author, hidden, onDecided: action => setHidden(action === 'hide') });
    const replies = comment.replies ?? [];
    const saving = comment.id.startsWith('temp-');
    const name = comment.author.display_name;

    const remove = async () => {
        if (!await askFirst({ title: 'Delete this comment?', text: replies.length ? 'Its replies are deleted too. This cannot be undone.' : 'This cannot be undone.', action: 'Delete', danger: true })) return;
        try { await onDelete(comment.id); } catch { tell('The comment was not deleted. Please try again.', { bad: true }); }
    };
    const items: MenuItem[] = isAuthor
        ? [...(hidden ? [] : [{ label: 'Edit', icon: Edit2, onSelect: () => setIsEditing(true) }]), { label: 'Delete', icon: Trash2, danger: true, onSelect: () => void remove() }]
        : safety.items;

    return (
        // Replies move in once on phones and three times on wider screens.
        <div className={depth === 0 ? '' : depth === 1 ? 'ml-4 border-l border-pb-border pl-3 sm:ml-5 sm:pl-4' : 'sm:ml-5 sm:border-l sm:border-pb-border sm:pl-4'}>
            <div id={`comment-${comment.id}`} className={`-mx-2 scroll-mt-24 rounded-xl px-2 pt-3 transition-colors duration-700 ${marked === comment.id ? 'bg-pb-accent/10' : ''} ${saving ? 'opacity-70' : ''}`}>
                <div className="flex items-start gap-3">
                    <MemberLink person={comment.author} className="shrink-0 rounded-full"><Avatar name={name} src={comment.author.avatar_url} size={36} /><span className="sr-only">{name}</span></MemberLink>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm">
                                <MemberLink person={comment.author} className="truncate font-semibold text-pb-text hover:text-pb-accent-text">{name}</MemberLink>
                                {comment.author.role && ['admin', 'superadmin', 'moderator'].includes(comment.author.role)
                                    ? <RoleBadge role={comment.author.role} size="xs" />
                                    : comment.author.membership_type === 'premium' && <ProBadge size="xs" />}
                                <span className="basis-full text-xs text-pb-muted sm:basis-auto">
                                    {saving ? 'Posting…' : timeAgo(comment.created_at)}
                                    {comment.is_edited && ' (edited)'}
                                </span>
                            </div>
                            {!saving && <MoreMenu small className="-mr-2 -mt-2.5" items={items} label={isAuthor ? 'Your comment: menu' : `Comment by ${name}: menu`} />}
                        </div>
                        {hidden && <div className="mt-2"><HiddenNote kind="comment" mine={isAuthor} /></div>}
                        {isEditing ? (
                            <div className="mt-2">
                                <CommentForm onSubmit={async content => { await onEdit(comment.id, content); setIsEditing(false); }} initialValue={comment.content} placeholder="Your comment" submitLabel="Save" onCancel={() => setIsEditing(false)} autoFocus />
                            </div>
                        ) : (
                            <p className={`mt-0.5 whitespace-pre-wrap text-sm text-pb-text [overflow-wrap:anywhere] ${getRtlClass(comment.content)}`}>{linkify(comment.content, { mentions: true })}</p>
                        )}
                        {!isEditing && !saving && (
                            <div className="-ml-2 flex flex-wrap items-center gap-x-1">
                                <ReactionButton small item={{ kind: 'comment', id: comment.id, counts: comment.reaction_counts ?? NO_REACTIONS, mine: userReactions.get(comment.id) ?? null }}>
                                    <Votes id={comment.id} counts={comment.vote_counts ?? NO_VOTES} mine={userVotes.get(comment.id) ?? null} />
                                    {depth < MAX_DEPTH && (
                                        <button type="button" disabled={APP_CONFIG.demo.enabled} aria-expanded={isReplying} aria-label={`Reply to ${name}`} onClick={() => setIsReplying(!isReplying)}
                                            className="flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-pb-muted transition-colors hover:bg-pb-raised hover:text-pb-text"><MessageCircle className="h-4 w-4" aria-hidden="true" />Reply</button>
                                    )}
                                    {replies.length > 0 && (
                                        <button type="button" aria-expanded={showReplies} onClick={() => setShowReplies(!showReplies)}
                                            className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-xs font-medium text-pb-accent-text transition-colors hover:bg-pb-raised">
                                            {showReplies ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
                                            {showReplies ? 'Hide' : 'Show'} {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
                                        </button>
                                    )}
                                </ReactionButton>
                            </div>
                        )}
                        {isReplying && (
                            <div className="pb-2 pt-1">
                                <CommentForm onSubmit={async content => { setShowReplies(true); await onReply(content, comment.id); setIsReplying(false); }} placeholder={`Reply to ${name}...`} submitLabel="Reply" onCancel={() => setIsReplying(false)} autoFocus />
                            </div>
                        )}
                    </div>
                </div>
                {safety.dialogs}
            </div>
            {showReplies && replies.map(reply => (
                <CommentRow key={reply.id} comment={reply} onReply={onReply} onEdit={onEdit} onDelete={onDelete} depth={depth + 1} userReactions={userReactions} userVotes={userVotes} marked={marked} />
            ))}
        </div>
    );
}

/** The same comment with the same replies, all the way down. */
function same(a: CommentWithAuthor, b: CommentWithAuthor): boolean {
    return a === b || (a.id === b.id && a.content === b.content && a.is_edited === b.is_edited && a.hidden_at === b.hidden_at
        && JSON.stringify([a.reaction_counts, a.vote_counts]) === JSON.stringify([b.reaction_counts, b.vote_counts])
        && (a.replies?.length ?? 0) === (b.replies?.length ?? 0) && (a.replies ?? []).every((reply, index) => same(reply, b.replies![index])));
}

const CommentRow = memo(CommentItem, (prev, next) => same(prev.comment, next.comment) && prev.depth === next.depth && prev.marked === next.marked
    && prev.userReactions.get(prev.comment.id) === next.userReactions.get(next.comment.id) && prev.userVotes.get(prev.comment.id) === next.userVotes.get(next.comment.id));
export default CommentRow;
