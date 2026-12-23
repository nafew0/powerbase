import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';

export interface MenuItem { label: string; icon: LucideIcon; onSelect: () => void; danger?: boolean }

export function MenuButton({ item, onDone }: { item: MenuItem; onDone: () => void }) {
    const Icon = item.icon;
    return (
        <button type="button" role="menuitem" onClick={() => { onDone(); item.onSelect(); }}
            className={`flex min-h-11 w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-pb-raised focus-visible:bg-pb-raised focus-visible:ring-inset focus-visible:ring-offset-0 ${item.danger ? 'text-danger' : 'text-pb-text'}`}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{item.label}
        </button>
    );
}

/** The three dots. Arrow keys move, and it closes with Escape, a click elsewhere, or a choice. */
export default function MoreMenu({ items, label, className = '', small = false }: { items: MenuItem[]; label: string; className?: string; small?: boolean }) {
    const [open, setOpen] = useState(false);
    const [up, setUp] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        if (!open || !menu.current || !trigger.current) return;
        // Opens upwards when there is no room below, for example on the last chat message.
        const scroller = trigger.current.closest<HTMLElement>('[data-scroller]')?.getBoundingClientRect();
        const button = trigger.current.getBoundingClientRect();
        const bottom = Math.min(scroller?.bottom ?? window.innerHeight, window.innerHeight);
        const height = menu.current.offsetHeight + 8;
        setUp(button.bottom + height > bottom && button.top - height > (scroller?.top ?? 64));
        menu.current.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    }, [open]);
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' || event.key === 'Tab') { setOpen(false); trigger.current?.focus(); }
            if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const stops = [...menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []];
            const at = stops.indexOf(document.activeElement as HTMLElement);
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? stops.length - 1 : at + (event.key === 'ArrowDown' ? 1 : -1);
            stops[(next + stops.length) % stops.length]?.focus();
        };
        const onPress = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
        document.addEventListener('keydown', onKey);
        document.addEventListener('pointerdown', onPress);
        return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPress); };
    }, [open]);
    if (!items.length) return null;
    return (
        <div ref={root} className={`relative shrink-0 ${className}`}>
            <button ref={trigger} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
                className="flex h-11 w-11 items-center justify-center rounded-full text-pb-muted transition-colors hover:bg-pb-raised hover:text-pb-text">
                <MoreHorizontal className={small ? 'h-4 w-4' : 'h-5 w-5'} />
            </button>
            {open && (
                <div ref={menu} role="menu" aria-label={label} className={`absolute right-0 z-30 w-56 rounded-xl border border-pb-border bg-pb-surface py-1 ${up ? 'bottom-full mb-1' : 'top-full mt-1'}`}>
                    {/* The focus goes back first, so a dialog that opens now returns it here later. */}
                    {items.map(item => <MenuButton key={item.label} item={item} onDone={() => { setOpen(false); trigger.current?.focus(); }} />)}
                </div>
            )}
        </div>
    );
}
