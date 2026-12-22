import { useEffect, useRef, useState } from 'react';
import DOMPurify, { type Config } from 'dompurify';
import type { EmojiClickData } from 'emoji-picker-react';
import { Bold, Heading2, Image as ImageIcon, Italic, Link, List, ListOrdered, Loader2, Smile, Underline } from 'lucide-react';

import EmojiPopover from '@/components/common/EmojiPopover';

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
                editorRef.current?.focus();
                if (caretRef.current) {
                    const selection = window.getSelection();
                    selection?.removeAllRanges();
                    selection?.addRange(caretRef.current);
                }
                document.execCommand('insertHTML', false, `<p>${image.outerHTML}</p><p><br></p>`);
                rememberCaret();
            }
            emitChange();
        } catch (error) {
            window.alert(error instanceof Error ? error.message : 'The picture could not be uploaded.');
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

    const addLink = () => {
        const url = window.prompt('Enter an HTTPS URL');
        if (!url) return;
        try {
            const parsed = new URL(url);
            if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error();
            runCommand('createLink', parsed.toString());
        } catch {
            window.alert('Please enter a valid HTTP or HTTPS URL.');
        }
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
        { label: 'Link', icon: Link, action: addLink },
        ...(withImages ? [
            { label: 'Heading', icon: Heading2, action: () => runCommand('formatBlock', '<h2>') },
            { label: 'Add picture', icon: ImageIcon, action: () => { rememberCaret(); imageInputRef.current?.click(); } },
        ] : []),
    ];

    return (
        <div className={`rich-text-editor ${className} relative rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden`}>
            <div className="flex flex-wrap items-center gap-1 p-2 pr-12 bg-surface-50 dark:bg-surface-800 border-b border-surface-200 dark:border-surface-700">
                {tools.map(({ label, icon: Icon, action }) => (
                    <button key={label} type="button" onClick={action} className="p-2 rounded hover:bg-surface-200 dark:hover:bg-surface-700" title={label} aria-label={label}>
                        <Icon className="w-4 h-4" />
                    </button>
                ))}
                {isUploading && <Loader2 className="ml-1 w-4 h-4 animate-spin" aria-label="Uploading picture" />}
            </div>
            {withImages && <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" multiple className="hidden"
                onChange={event => { void insertImages(Array.from(event.target.files ?? [])); event.target.value = ''; }} />}
            <button ref={emojiButtonRef} type="button" onClick={() => setShowEmojiPicker(!showEmojiPicker)} className="absolute top-2 right-2 z-10 p-2 rounded hover:bg-surface-200 dark:hover:bg-surface-700" title="Add emoji" aria-label="Add emoji">
                <Smile className="w-5 h-5 text-surface-500 dark:text-surface-400" />
            </button>
            {showEmojiPicker && (
                <EmojiPopover anchorRef={emojiButtonRef} onClose={() => setShowEmojiPicker(false)} onEmojiClick={handleEmojiClick} />
            )}
            <div ref={editorRef} contentEditable role="textbox" aria-multiline="true" aria-label={placeholder || 'Post content'} data-placeholder={placeholder}
                onInput={emitChange} onBlur={() => { rememberCaret(); emitChange(); }}
                onPaste={event => takeImages(event, event.clipboardData)} onDrop={event => takeImages(event, event.dataTransfer)}
                className="rich-content min-h-[200px] p-4 bg-white dark:bg-surface-900 text-surface-900 dark:text-surface-100 outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-surface-400"
                suppressContentEditableWarning />
        </div>
    );
}
