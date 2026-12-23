import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { EASE } from './tokens';

interface ModalProps {
    open: boolean;
    onClose: () => void;
    title: string;
    children: ReactNode;
    footer?: ReactNode;
    /** `lg` for forms with an editor or a video. */
    size?: 'md' | 'lg';
}

// Dialogs on screen, the newest last. Only that one listens to the keyboard, so
// Escape on a question does not also close the form behind it.
const stack: symbol[] = [];

/** Dialog: a bottom sheet on phones, a centred card on wider screens (docs/DESIGN.md §6). */
export function Modal({ open, onClose, title, children, footer, size = 'md' }: ModalProps) {
    const panelRef = useRef<HTMLDivElement>(null);

    const close = useRef(onClose);
    close.current = onClose;

    // Who had the focus before a field in here took it with autoFocus.
    const previous = useRef<HTMLElement | null>(null);
    const wasOpen = useRef(false);
    if (open && !wasOpen.current) previous.current = document.activeElement as HTMLElement | null;
    wasOpen.current = open;

    useEffect(() => {
        if (!open) return;
        const id = Symbol();
        stack.push(id);
        if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (stack[stack.length - 1] !== id) return;
            if (e.key === 'Escape') close.current();
            // Tab stays inside the dialog while it is open.
            if (e.key !== 'Tab' || !panelRef.current) return;
            const stops = [...panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex="0"]')]
                .filter(stop => stop.offsetParent !== null);
            const active = document.activeElement;
            if (!stops.length || !panelRef.current.contains(active)) { e.preventDefault(); (stops[0] ?? panelRef.current).focus(); return; }
            const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
            if (active === edge || (e.shiftKey && active === panelRef.current)) {
                e.preventDefault();
                (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            stack.splice(stack.indexOf(id), 1);
            previous.current?.focus?.();
        };
    }, [open]);

    // In <body>, because `fixed` inside a card that moves is no longer the whole screen.
    return createPortal(
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6">
                    <motion.div
                        className="modal-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        onClick={onClose}
                    />
                    <motion.div
                        ref={panelRef}
                        role="dialog"
                        aria-modal="true"
                        aria-label={title}
                        tabIndex={-1}
                        className={`modal-content relative z-[101] flex max-h-[90dvh] w-full flex-col rounded-b-none outline-none sm:rounded-b-3xl ${size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}
                        initial={{ y: 40, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 40, opacity: 0 }}
                        transition={{ duration: 0.42, ease: EASE.out }}
                    >
                        <div className="flex items-center justify-between border-b border-pb-border px-5 py-2.5">
                            <h2 className="min-w-0 break-words text-xl font-semibold text-pb-text">{title}</h2>
                            <button type="button" onClick={onClose} className="btn-ghost -mr-2 h-11 w-11 shrink-0 p-0" aria-label="Close">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
                        {footer && <div className="flex justify-end gap-2 border-t border-pb-border px-5 py-4">{footer}</div>}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>,
        document.body,
    );
}

export default Modal;
