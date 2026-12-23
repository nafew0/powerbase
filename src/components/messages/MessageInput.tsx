import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useDropzone } from 'react-dropzone';
import { Image as ImageIcon, SendHorizontal, X } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { tell } from '@/ui';

const MAX_TEXT = 5000;
const MAX_BYTES = 10 * 1024 * 1024;
// Kept while the tab is open: leaving a chat does not lose what was typed.
const drafts = new Map<string, string>();

interface MessageInputProps {
    onSend: (content: string, files?: File[]) => Promise<void>;
    /** Who is writing to whom. */
    draftKey: string;
    placeholder?: string;
}

/** With a keyboard, Enter sends and Shift+Enter starts a new line. On a phone, Enter is a new line. */
const enterSends = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export default function MessageInput({ onSend, draftKey, placeholder = 'Write a message...' }: MessageInputProps) {
    const locked = APP_CONFIG.demo.enabled;
    const [content, setContent] = useState(() => drafts.get(draftKey) ?? '');
    const [files, setFiles] = useState<File[]>([]);
    const field = useRef<HTMLTextAreaElement>(null);
    const previews = useMemo(() => files.map(file => URL.createObjectURL(file)), [files]);
    useEffect(() => () => previews.forEach(url => URL.revokeObjectURL(url)), [previews]);

    useEffect(() => {
        if (content) drafts.set(draftKey, content); else drafts.delete(draftKey);
        if (!field.current) return;
        field.current.style.height = 'auto';
        field.current.style.height = `${Math.min(field.current.scrollHeight + 2, 144)}px`;
    }, [content, draftKey]);
    // On a computer a chat opens ready to type. On a phone that would open the keyboard.
    useEffect(() => { if (enterSends()) field.current?.focus(); }, []);

    const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
        disabled: locked,
        onDrop: (accepted, rejected) => {
            const small = accepted.filter(file => file.size <= MAX_BYTES);
            if (rejected.length) tell('Only photos can be sent: PNG, JPG, GIF or WebP.', { bad: true });
            else if (small.length < accepted.length) tell('A photo can be up to 10 MB.', { bad: true });
            setFiles(before => [...before, ...small]);
        },
        accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'] },
        multiple: true,
        noClick: true,
        noKeyboard: true,
    });

    const left = MAX_TEXT - content.length;
    const canSend = !locked && (!!content.trim() || files.length > 0) && left >= 0;
    const send = async () => {
        if (!canSend) return;
        // The field empties at once and stays in use, so a phone keeps its keyboard open.
        const sent = { content, files };
        setContent('');
        setFiles([]);
        field.current?.focus();
        try { await onSend(sent.content, sent.files.length ? sent.files : undefined); } catch {
            // Not sent: everything comes back, before what was typed meanwhile.
            drafts.set(draftKey, sent.content);
            setContent(now => [sent.content, now].filter(Boolean).join('\n'));
            setFiles(now => [...sent.files, ...now]);
        }
    };
    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        if (event.ctrlKey || event.metaKey || (!event.shiftKey && enterSends())) { event.preventDefault(); void send(); }
    };

    return (
        <div {...getRootProps()} className={`border-t border-pb-border px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:px-4 lg:pb-3 lg:pt-3 ${isDragActive ? 'bg-pb-accent/15' : 'bg-pb-surface'}`}>
            <input {...getInputProps({ 'aria-label': 'Photos' })} />
            {files.length > 0 && (
                <ul className="mb-2 flex gap-2 overflow-x-auto pt-1" aria-label="Photos to send">
                    {files.map((file, index) => (
                        <li key={previews[index]} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-pb-border">
                            <img src={previews[index]} alt={file.name} className="h-full w-full object-cover" />
                            <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles(before => before.filter((_, i) => i !== index))} className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-honest-void-deep/80 text-honest-starlight"><X className="h-4 w-4" /></span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <div className="flex items-end gap-1.5">
                <button type="button" onClick={open} disabled={locked} aria-label="Add photos" title="Add photos"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-pb-muted transition-colors hover:bg-pb-raised hover:text-pb-text disabled:opacity-50"><ImageIcon className="h-5 w-5" /></button>
                <textarea ref={field} rows={1} value={content} disabled={locked} aria-label="Message" onChange={event => setContent(event.target.value)} onKeyDown={onKeyDown}
                    placeholder={locked ? 'Read-only demo conversation' : placeholder} className="input block min-h-11 flex-1 resize-none bg-pb-bg py-2.5 text-base focus-visible:ring-1 focus-visible:ring-offset-0 md:text-sm" />
                {/* Pressing it must not take the focus, or a phone closes its keyboard */}
                <button type="button" aria-label="Send message" disabled={!canSend} onMouseDown={event => event.preventDefault()} onClick={() => void send()} className="btn-primary h-11 w-11 shrink-0 p-0"><SendHorizontal className="h-5 w-5" /></button>
            </div>
            {left < 500
                ? <p role="status" className={`mt-1 text-right text-xs num ${left < 0 ? 'text-danger' : 'text-pb-muted'}`}>{left < 0 ? `${-left} characters too long` : `${left} characters left`}</p>
                : <p className="mt-1 hidden text-xs text-pb-muted [@media(hover:hover)_and_(pointer:fine)]:lg:block">{locked ? 'Messages are read-only in this demo.' : 'Enter sends. Shift+Enter starts a new line.'}</p>}
        </div>
    );
}
