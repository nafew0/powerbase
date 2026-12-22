import { useEffect, useRef, type RefObject } from 'react';

/** A tap that was meant for the page below must not close a moment that just opened. */
export const TAP_GUARD_MS = 700;

/**
 * Keyboard and focus for full-screen moments (docs/DESIGN.md §11): the main button
 * has the focus, Tab stays inside, Escape closes, the page below does not scroll,
 * and the focus goes back to where it was.
 */
export function useOverlay(panel: RefObject<HTMLElement | null>, onEscape: () => void) {
    const escape = useRef(onEscape);
    escape.current = onEscape;

    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        const buttons = () => Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []);
        buttons().slice(-1)[0]?.focus({ preventScroll: true });
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                escape.current();
            }
            if (event.key !== 'Tab') return;
            const all = buttons();
            const at = all.indexOf(document.activeElement as HTMLElement);
            event.preventDefault();
            all[(at + (event.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
        };
        document.addEventListener('keydown', onKey, true);
        const { overflow } = document.body.style;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey, true);
            document.body.style.overflow = overflow;
            previous?.focus?.({ preventScroll: true });
        };
    }, [panel]);
}
