import { useCallback, useEffect, useRef, useState } from 'react';
import { Smile } from 'lucide-react';
import type { EmojiClickData } from 'emoji-picker-react';
import { APP_CONFIG } from '@/config/app';
import EmojiPopover from '@/components/common/EmojiPopover';
import { useRewardContext } from '@/game';
import { errorText } from '@/lib/errors';
import type { SearchResultUser } from '@/services/search';
import { Button } from '@/ui';
import MentionDropdown from './MentionDropdown';

interface CommentFormProps {
    onSubmit: (content: string) => Promise<void>;
    placeholder?: string;
    autoFocus?: boolean;
    initialValue?: string;
    submitLabel?: string;
    onCancel?: () => void;
    isReply?: boolean;
}

/** Writes or changes a comment. The field grows with the text. */
export default function CommentForm({
    onSubmit,
    placeholder = 'Write a comment...',
    autoFocus = false,
    initialValue = '',
    submitLabel = 'Post',
    onCancel,
}: CommentFormProps) {
    const { rememberOrigin } = useRewardContext();
    const [content, setContent] = useState(initialValue);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [mentionQuery, setMentionQuery] = useState<string | null>(null);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const field = useRef<HTMLTextAreaElement>(null);
    const emojiButton = useRef<HTMLButtonElement>(null);
    const submitButton = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!field.current) return;
        field.current.style.height = 'auto';
        field.current.style.height = `${Math.min(field.current.scrollHeight + 2, 240)}px`;
    }, [content]);

    // Changing a comment starts at its end.
    useEffect(() => { if (autoFocus) { field.current?.focus(); field.current?.setSelectionRange(initialValue.length, initialValue.length); } }, [autoFocus, initialValue.length]);

    const putCaret = (at: number) => window.setTimeout(() => { field.current?.focus(); field.current?.setSelectionRange(at, at); }, 0);

    /** "@" at the start or after a space opens the list of members. */
    const detectMention = useCallback((text: string, caret: number) => {
        setMentionQuery(text.slice(0, caret).match(/(?:^|\s)@(\w*)$/)?.[1] ?? null);
    }, []);

    const pickMention = (user: SearchResultUser) => {
        const caret = field.current?.selectionStart ?? content.length;
        const from = content.slice(0, caret).lastIndexOf('@');
        setContent(`${content.slice(0, from)}@${user.username} ${content.slice(caret)}`);
        setMentionQuery(null);
        putCaret(from + user.username.length + 2);
    };

    const pickEmoji = ({ emoji }: EmojiClickData) => {
        const caret = field.current?.selectionStart ?? content.length;
        setContent(content.slice(0, caret) + emoji + content.slice(caret));
        setShowEmojiPicker(false);
        putCaret(caret + emoji.length);
    };

    const submit = async () => {
        const text = content.trim();
        if (!text || isSubmitting) return;
        // Nothing changed, so it is not an edit.
        if (initialValue && text === initialValue.trim()) return onCancel?.();
        if (!initialValue && submitButton.current) rememberOrigin(submitButton.current);
        setIsSubmitting(true);
        setError('');
        try {
            await onSubmit(text);
            // What was typed while it was saved belongs to the next one.
            setContent(now => now.trim() === text ? '' : now);
            setMentionQuery(null);
        } catch (e) {
            setError(errorText(e, 'This was not saved. Please try again.'));
        } finally {
            setIsSubmitting(false);
        }
    };

    const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
        // The list of members takes these keys while it is open.
        if (mentionQuery !== null && ['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(event.key)) {
            if (event.key === 'Enter') event.preventDefault();
            return;
        }
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); void submit(); }
        if (event.key === 'Escape' && onCancel) onCancel();
    };

    if (APP_CONFIG.demo.enabled) return <p className="py-3 text-sm text-pb-muted">Comments are read-only in this demo.</p>;

    return (
        <form onSubmit={event => { event.preventDefault(); void submit(); }} className="min-w-0">
            <div className="relative">
                <textarea ref={field} value={content} rows={1} placeholder={placeholder} aria-label={placeholder.replace(/\.+$/, '')}
                    onChange={event => { setContent(event.target.value); detectMention(event.target.value, event.target.selectionStart); }}
                    onKeyDown={onKeyDown} className="input block min-h-11 resize-none py-2.5 pr-12 text-base sm:text-sm" />
                <button ref={emojiButton} type="button" onClick={() => setShowEmojiPicker(!showEmojiPicker)} aria-label="Add emoji" title="Add emoji"
                    className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-xl text-pb-muted transition-colors hover:text-pb-text"><Smile className="h-5 w-5" /></button>
                {showEmojiPicker && <EmojiPopover anchorRef={emojiButton} onClose={() => setShowEmojiPicker(false)} onEmojiClick={pickEmoji} />}
                {mentionQuery !== null && <MentionDropdown query={mentionQuery} onSelect={pickMention} onClose={() => setMentionQuery(null)} />}
            </div>
            {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
            {(content || onCancel) && (
                <div className="mt-2 flex items-center justify-end gap-2">
                    <span className="mr-auto hidden text-xs text-pb-muted sm:block">Type @ to mention a member. Ctrl+Enter posts.</span>
                    {onCancel && <Button variant="ghost" className="min-h-11" onClick={onCancel}>Cancel</Button>}
                    <Button ref={submitButton} type="submit" className="min-h-11" disabled={!content.trim() || isSubmitting}>{isSubmitting ? 'Saving…' : submitLabel}</Button>
                </div>
            )}
        </form>
    );
}
