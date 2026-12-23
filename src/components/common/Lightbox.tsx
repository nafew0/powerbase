import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

const round = 'flex h-11 w-11 items-center justify-center rounded-full bg-honest-void-3/80 text-honest-starlight transition-colors hover:bg-honest-void-3 focus-visible:ring-offset-honest-void-deep';

/** One photo over the whole screen. Arrow keys and a swipe go to the next one. Dark in both themes. */
export default function Lightbox({ index = 0, count = 1, onIndex, onClose, children }: {
    index?: number; count?: number; onIndex?: (index: number) => void; onClose: () => void; children: ReactNode;
}) {
    const panel = useRef<HTMLDivElement>(null);
    const start = useRef<number | null>(null);
    const latest = useRef({ index, count, onIndex, onClose });
    latest.current = { index, count, onIndex, onClose };
    const step = (by: number) => { const { index, count, onIndex } = latest.current; if (count > 1) onIndex?.((index + by + count) % count); };

    useEffect(() => {
        const before = document.activeElement as HTMLElement | null;
        panel.current?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') latest.current.onClose();
            if (event.key === 'ArrowLeft') step(-1);
            if (event.key === 'ArrowRight') step(1);
            if (event.key !== 'Tab') return;
            const stops = [...panel.current?.querySelectorAll<HTMLElement>('button') ?? []];
            const at = stops.indexOf(document.activeElement as HTMLElement);
            event.preventDefault();
            stops[(at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
        };
        document.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; before?.focus?.(); };
    }, []);

    return createPortal(
        <div ref={panel} role="dialog" aria-modal="true" aria-label="Image preview" tabIndex={-1}
            className="fixed inset-0 z-[110] flex animate-fade-in items-center justify-center bg-honest-void-deep/95 p-4 outline-none"
            onClick={onClose}
            onTouchStart={event => { start.current = event.touches.length === 1 ? event.touches[0].clientX : null; }}
            onTouchEnd={event => {
                const moved = start.current === null ? 0 : event.changedTouches[0].clientX - start.current;
                if (Math.abs(moved) > 60) step(moved > 0 ? -1 : 1);
            }}>
            <div className="flex max-h-full max-w-full items-center justify-center" onClick={event => event.stopPropagation()}>{children}</div>
            <button type="button" aria-label="Close image preview" onClick={onClose} className={`${round} absolute right-4 top-4`}><X className="h-5 w-5" /></button>
            {count > 1 && <>
                <button type="button" aria-label="Previous photo" onClick={event => { event.stopPropagation(); step(-1); }} className={`${round} absolute left-4 top-1/2 -translate-y-1/2`}><ChevronLeft className="h-6 w-6" /></button>
                <button type="button" aria-label="Next photo" onClick={event => { event.stopPropagation(); step(1); }} className={`${round} absolute right-4 top-1/2 -translate-y-1/2`}><ChevronRight className="h-6 w-6" /></button>
                <p aria-live="polite" className="absolute inset-x-0 bottom-5 text-center text-sm text-honest-silver num">{index + 1} of {count}</p>
            </>}
        </div>,
        document.body,
    );
}
