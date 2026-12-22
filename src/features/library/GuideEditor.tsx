import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent } from 'react';
import { Bold, Heading2, Heading3, Italic, Link as LinkIcon, List, ListOrdered, Pilcrow, Quote, Redo2, Undo2, type LucideIcon } from 'lucide-react';
import { Button } from '@/ui';
import { cleanPaste, guideLink, toGuideHtml } from './guideHtml';

/**
 * The writing field for guides. It keeps to the few styles a guide can show, so
 * pasted text loses everything else. What it reports is always the clean text
 * (guideHtml.ts), never what the browser made of it.
 */
export function GuideEditor({ initial, onChange, label }: { initial: string; onChange: (html: string) => void; label: string }) {
    const field = useRef<HTMLDivElement>(null);
    const caret = useRef<Range | null>(null);
    const [active, setActive] = useState<string[]>([]);
    const [linking, setLinking] = useState(false);
    const [address, setAddress] = useState('');
    const [problem, setProblem] = useState('');

    // Filled once: a new text comes with a new key. The stored text went through
    // the same rules, so it is safe to put in as it is.
    useEffect(() => {
        if (!field.current) return;
        field.current.innerHTML = cleanPaste(initial) || '<p><br></p>';
        document.execCommand('defaultParagraphSeparator', false, 'p');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
        const look = () => {
            const selection = window.getSelection();
            if (!selection?.rangeCount || !field.current?.contains(selection.anchorNode)) return;
            caret.current = selection.getRangeAt(0).cloneRange();
            const on = ['bold', 'italic', 'insertUnorderedList', 'insertOrderedList'].filter(name => document.queryCommandState(name));
            setActive([...on, document.queryCommandValue('formatBlock').toLowerCase()]);
        };
        document.addEventListener('selectionchange', look);
        return () => document.removeEventListener('selectionchange', look);
    }, []);

    const report = () => { if (field.current) onChange(toGuideHtml(field.current)); };
    function run(command: string, value?: string) {
        field.current?.focus();
        if (caret.current) {
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(caret.current);
        }
        document.execCommand(command, false, value);
        report();
    }
    const block = (tag: string) => run('formatBlock', active.includes(tag) && tag !== 'p' ? '<p>' : `<${tag}>`);

    function takeText(event: ClipboardEvent | DragEvent, data: DataTransfer) {
        const html = data.getData('text/html');
        event.preventDefault();
        if (html) document.execCommand('insertHTML', false, cleanPaste(html));
        else document.execCommand('insertText', false, data.getData('text/plain'));
        report();
    }
    function addLink(event: FormEvent) {
        event.preventDefault();
        const href = guideLink(address);
        if (!href) return setProblem('Write a full address, such as https://example.com, or a page here, such as /library/rules.');
        if (!caret.current || caret.current.collapsed) return setProblem('First select the words that should become the link.');
        run('createLink', href);
        setLinking(false);
        setAddress('');
        setProblem('');
    }

    const tools: { label: string; icon: LucideIcon; press: () => void; on?: boolean }[] = [
        { label: 'Normal text', icon: Pilcrow, press: () => block('p'), on: active.includes('p') },
        { label: 'Heading', icon: Heading2, press: () => block('h2'), on: active.includes('h2') },
        { label: 'Small heading', icon: Heading3, press: () => block('h3'), on: active.includes('h3') },
        { label: 'Bold', icon: Bold, press: () => run('bold'), on: active.includes('bold') },
        { label: 'Italic', icon: Italic, press: () => run('italic'), on: active.includes('italic') },
        { label: 'List with dots', icon: List, press: () => run('insertUnorderedList'), on: active.includes('insertUnorderedList') },
        { label: 'Numbered list', icon: ListOrdered, press: () => run('insertOrderedList'), on: active.includes('insertOrderedList') },
        { label: 'Quote or example', icon: Quote, press: () => block('blockquote'), on: active.includes('blockquote') },
        { label: 'Link', icon: LinkIcon, press: () => { setLinking(!linking); setProblem(''); }, on: linking },
        { label: 'Undo', icon: Undo2, press: () => run('undo') },
        { label: 'Redo', icon: Redo2, press: () => run('redo') },
    ];
    return (
        <div className="rounded-xl border border-pb-border bg-pb-surface focus-within:border-pb-accent">
            <div role="toolbar" aria-label="Text styles" className="sticky top-0 z-10 flex flex-wrap gap-1 rounded-t-xl border-b border-pb-border bg-pb-surface p-2">
                {tools.map(({ label: name, icon: Icon, press, on }) => (
                    <button key={name} type="button" title={name} aria-label={name} aria-pressed={on} onMouseDown={e => e.preventDefault()} onClick={press}
                        className={`flex h-11 w-11 items-center justify-center rounded-lg transition-colors sm:h-9 sm:w-9 ${on ? 'bg-pb-accent/15 text-pb-accent-text' : 'text-pb-muted hover:bg-pb-raised hover:text-pb-text'}`}>
                        <Icon className="h-4 w-4" />
                    </button>
                ))}
            </div>
            {linking && (
                <form onSubmit={addLink} className="space-y-2 border-b border-pb-border p-3">
                    <div className="flex flex-wrap gap-2">
                        <input autoFocus className="input min-w-0 flex-1" aria-label="Address of the link" placeholder="https://… or /library/rules" value={address} onChange={e => setAddress(e.target.value)} />
                        <Button type="submit" className="min-h-11">Add link</Button>
                        <Button variant="ghost" className="min-h-11" onClick={() => run('unlink')}>Remove link</Button>
                    </div>
                    {problem && <p role="alert" className="text-sm text-danger">{problem}</p>}
                </form>
            )}
            <div ref={field} contentEditable role="textbox" aria-multiline="true" aria-label={label} tabIndex={0} suppressContentEditableWarning
                onInput={report} onPaste={e => takeText(e, e.clipboardData)} onDrop={e => takeText(e, e.dataTransfer)}
                className="rich-content min-h-[24rem] rounded-b-xl px-5 py-4 text-base text-pb-text outline-none focus-visible:ring-0 focus-visible:ring-offset-0" />
        </div>
    );
}

export default GuideEditor;
