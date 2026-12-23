import { useEffect, useId, useRef, useState } from 'react';
import DOMPurify, { type Config } from 'dompurify';
import type { EmojiClickData } from 'emoji-picker-react';
import { Bold, Heading2, Image as ImageIcon, Italic, Link, List, ListOrdered, Loader2, Smile, Underline } from 'lucide-react';

import EmojiPopover from '@/components/common/EmojiPopover';
import { Button, tell } from '@/ui';

interface RichTextEditorProps {
    value: string;
    onChange: (content: string) => void;
    placeholder?: string;
    className?: string;
    initialValue?: string;
    /** Turns on pictures (button, paste and drop): stores the file and returns its address. */
    onImageUpload?: (file: File) => Promise<string>;
}

const SANITIZE_OPTIONS: Config = {
    ALLOWED_TAGS: ['p', 'br', 'b', 'i', 'em', 'strong', 'u', 's', 'strike', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'h1', 'h2', 'h3', 'a', 'span'],
    ALLOWED_ATTR: ['href', 'target', 'rel'],
    FORBID_TAGS: ['script', 'style', 'iframe', 'form', 'input', 'object', 'embed'],
    FORBID_ATTR: ['onerror', 'onclick', 'onload', 'onmouseover', 'style', 'class'],
};

const IMAGE_OPTIONS: Config = {
    ...SANITIZE_OPTIONS,
    ALLOWED_TAGS: [...SANITIZE_OPTIONS.ALLOWED_TAGS as string[], 'img'],
    ALLOWED_ATTR: [...SANITIZE_OPTIONS.ALLOWED_ATTR as string[], 'src', 'alt'],
};

export default function RichTextEditor({ value, onChange, placeholder, className = '', initialValue, onImageUpload }: RichTextEditorProps) {
    const editorRef = useRef<HTMLDivElement>(null);
    const emojiButtonRef = useRef<HTMLButtonElement>(null);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const caretRef = useRef<Range | null>(null);
    const mounted = useRef(false);
    const [isUploading, setIsUploading] = useState(false);
    // The address field under the toolbar; null while it is closed
    const [link, setLink] = useState<string | null>(null);
    const [linkError, setLinkError] = useState('');
    const linkId = useId();
    const withImages = Boolean(onImageUpload);
    // Pasted pages can carry whole pictures inside the text (data: addresses);
    // those are dropped, only uploaded pictures stay.
    const clean = (html: string) => withImages
        ? DOMPurify.sanitize(html, IMAGE_OPTIONS).replace(/<img(?![^>]*\ssrc="https?:)[^>]*>/g, '')
        : DOMPurify.sanitize(html, SANITIZE_OPTIONS);

    useEffect(() => {
        if (!editorRef.current) return;
        // initialValue fills the editor once; after that the typed value leads,
        // otherwise every keystroke while editing would be undone.
        const next = clean((mounted.current ? value : value || initialValue) || '');
        mounted.current = true;
        if (editorRef.current.innerHTML !== next) editorRef.current.innerHTML = next;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);

    const emitChange = () => {
        if (!editorRef.current) return;
        const sanitized = clean(editorRef.current.innerHTML);
        if (editorRef.current.innerHTML !== sanitized) editorRef.current.innerHTML = sanitized;
        onChange(sanitized);
    };

    const runCommand = (command: string, commandValue?: string) => {
        editorRef.current?.focus();
        document.execCommand(command, false, commandValue);
        emitChange();
    };

    const rememberCaret = () => {
        const selection = window.getSelection();
        if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) caretRef.current = selection.getRangeAt(0).cloneRange();
    };

    const insertImages = async (files: File[]) => {
        if (!onImageUpload || !files.length) return;
        setIsUploading(true);
        try {
            for (const file of files) {
                const src = await onImageUpload(file);
                const image = document.createElement('img');
                image.src = src;
                image.alt = file.name.replace(/\.[^.]+$/, '');
                restoreCaret();
                document.execCommand('insertHTML', false, `<p>${image.outerHTML}</p><p><br></p>`);
                rememberCaret();
            }
            emitChange();
        } catch (error) {
            tell(error instanceof Error ? error.message : 'The picture was not added. Please try again.', { bad: true });
        } finally {
            setIsUploading(false);
        }
    };

    const takeImages = (event: React.ClipboardEvent | React.DragEvent, data: DataTransfer) => {
        const files = Array.from(data.files).filter(file => file.type.startsWith('image/'));
        if (!onImageUpload || !files.length) return;
        event.preventDefault();
        rememberCaret();
        void insertImages(files);
    };

    const restoreCaret = () => {
        editorRef.current?.focus();
        if (!caretRef.current) return;
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(caretRef.current);
    };

    /** Links the selected words. Without a selection the address itself is added. */
    const addLink = () => {
        const typed = (link ?? '').trim();
        let address: string;
        try {
            const parsed = new URL(/^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`);
            if (!['https:', 'http:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) throw new Error();
            address = parsed.toString();
        } catch {
            setLinkError('This is not a web address. Example: https://example.com');
            return;
        }
        restoreCaret();
        if (window.getSelection()?.isCollapsed ?? true) {
            const anchor = document.createElement('a');
            anchor.href = address;
            anchor.textContent = typed;
            document.execCommand('insertHTML', false, `${anchor.outerHTML}&nbsp;`);
        } else document.execCommand('createLink', false, address);
        emitChange();
        setLink(null);
    };

    const handleEmojiClick = (emojiData: EmojiClickData) => {
        editorRef.current?.focus();
        document.execCommand('insertText', false, emojiData.emoji);
        emitChange();
        setShowEmojiPicker(false);
    };

    const tools = [
        { label: 'Bold', icon: Bold, action: () => runCommand('bold') },
        { label: 'Italic', icon: Italic, action: () => runCommand('italic') },
        { label: 'Underline', icon: Underline, action: () => runCommand('underline') },
        { label: 'Bulleted list', icon: List, action: () => runCommand('insertUnorderedList') },
        { label: 'Numbered list', icon: ListOrdered, action: () => runCommand('insertOrderedList') },
        { label: 'Link', icon: Link, action: () => { rememberCaret(); setLinkError(''); setLink(link === null ? '' : null); } },
        ...(withImages ? [
            { label: 'Heading', icon: Heading2, action: () => runCommand('formatBlock', '<h2>') },
            { label: 'Add picture', icon: ImageIcon, action: () => { rememberCaret(); imageInputRef.current?.click(); } },
        ] : []),
    ];

    const tool = 'flex h-11 w-10 items-center justify-center rounded-lg text-pb-muted transition-colors hover:bg-pb-raised hover:text-pb-text sm:w-11';
    return (
        <div className={`rich-text-editor ${className} relative overflow-hidden rounded-xl border border-pb-border bg-pb-surface transition-colors focus-within:border-pb-accent`}>
            <div className="flex flex-wrap items-center border-b border-pb-border bg-pb-raised/40 px-1" role="toolbar" aria-label="Text style">
                {tools.map(({ label, icon: Icon, action }) => (
                    // mousedown would take the selection away from the text
                    <button key={label} type="button" onMouseDown={event => event.preventDefault()} onClick={action} className={tool} title={label} aria-label={label}>
                        <Icon className="h-4 w-4" />
                    </button>
                ))}
                <button ref={emojiButtonRef} type="button" onClick={() => setShowEmojiPicker(!showEmojiPicker)} className={tool} title="Add emoji" aria-label="Add emoji"><Smile className="h-4 w-4" /></button>
                {isUploading && <Loader2 className="ml-1 h-4 w-4 animate-spin text-pb-muted" aria-label="Uploading picture" />}
            </div>
            {withImages && <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" multiple className="hidden"
                onChange={event => { void insertImages(Array.from(event.target.files ?? [])); event.target.value = ''; }} />}
            {link !== null && (
                // Not a <form>: this editor often stands inside one
                <div className="space-y-2 border-b border-pb-border bg-pb-raised/40 p-3">
                    <label htmlFor={linkId} className="block text-sm text-pb-muted">Web address</label>
                    <div className="flex gap-2">
                        <input id={linkId} type="url" inputMode="url" autoFocus value={link} placeholder="https://" aria-invalid={!!linkError} onChange={event => { setLink(event.target.value); setLinkError(''); }}
                            onKeyDown={event => {
                                if (event.key === 'Enter') { event.preventDefault(); addLink(); }
                                if (event.key === 'Escape') { event.stopPropagation(); event.nativeEvent.stopImmediatePropagation(); setLink(null); restoreCaret(); }
                            }}
                            className="input min-h-11 min-w-0 flex-1" />
                        <Button className="min-h-11" disabled={!link.trim()} onClick={addLink}>Add link</Button>
                    </div>
                    {linkError && <p role="alert" className="text-sm text-danger">{linkError}</p>}
                </div>
            )}
            {showEmojiPicker && (
                <EmojiPopover anchorRef={emojiButtonRef} onClose={() => setShowEmojiPicker(false)} onEmojiClick={handleEmojiClick} />
            )}
            <div ref={editorRef} contentEditable role="textbox" aria-multiline="true" aria-label={placeholder || 'Post content'} data-placeholder={placeholder}
                onInput={emitChange} onBlur={() => { rememberCaret(); emitChange(); }}
                onPaste={event => takeImages(event, event.clipboardData)} onDrop={event => takeImages(event, event.dataTransfer)}
                className="rich-content min-h-[160px] p-4 text-base text-pb-text outline-none focus-visible:ring-0 focus-visible:ring-offset-0 empty:before:text-pb-muted empty:before:content-[attr(data-placeholder)] sm:min-h-[200px]"
                suppressContentEditableWarning />
        </div>
    );
}
