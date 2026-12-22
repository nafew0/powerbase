import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';

export interface MenuItem { label: string; icon: LucideIcon; onSelect: () => void; danger?: boolean }

export function MenuButton({ item, onDone }: { item: MenuItem; onDone: () => void }) {
    const Icon = item.icon;
    return (
        <button type="button" role="menuitem" onClick={() => { onDone(); item.onSelect(); }}
            className={`flex min-h-10 w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-pb-raised ${item.danger ? 'text-danger' : 'text-pb-text'}`}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{item.label}
        </button>
    );
}

/** The three dots. Closes with Escape, a click elsewhere, or a choice. */
export default function MoreMenu({ items, label, className = '', small = false }: { items: MenuItem[]; label: string; className?: string; small?: boolean }) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
        const onPress = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
        document.addEventListener('keydown', onKey);
        document.addEventListener('pointerdown', onPress);
        return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPress); };
    }, [open]);
    if (!items.length) return null;
    return (
        <div ref={root} className={`relative ${className}`}>
            <button ref={trigger} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
                className={`flex items-center justify-center rounded-full text-pb-muted transition-colors hover:bg-pb-raised hover:text-pb-text ${small ? 'h-8 w-8' : 'h-11 w-11'}`}>
                <MoreHorizontal className={small ? 'h-4 w-4' : 'h-5 w-5'} />
            </button>
            {open && (
                <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-56 rounded-xl border border-pb-border bg-pb-surface py-1">
                    {items.map(item => <MenuButton key={item.label} item={item} onDone={() => setOpen(false)} />)}
                </div>
            )}
        </div>
    );
}
