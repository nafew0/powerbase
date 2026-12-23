import { formatDistanceToNow } from 'date-fns';
import { Check, ChevronDown, Shield } from 'lucide-react';
import { useState, useRef, useEffect, type ReactNode } from 'react';
import type { Category } from '@/types';
import { Chip } from '@/ui';

export type SortOption = 'newest' | 'popular' | 'trending';

interface CategoryFilterProps {
    categories: Category[];
    selectedCategoryId: string | null;
    onSelectCategory: (categoryId: string | null) => void;
    adminOnly?: boolean;
    onToggleAdminOnly?: () => void;
    sortBy?: SortOption;
    onSortChange?: (sort: SortOption) => void;
}

const SORTS: { value: SortOption; label: string; hint: string }[] = [
    { value: 'newest', label: 'Newest', hint: 'Most recent posts' },
    { value: 'popular', label: 'Popular', hint: 'Most reactions' },
    { value: 'trending', label: 'Trending', hint: 'Most comments' },
];

/** A chip with a list of choices. */
function Choice({ label, changed, children }: { label: string; changed: boolean; children: (close: () => void) => ReactNode }) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const onPress = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); root.current?.querySelector('button')?.focus(); } };
        document.addEventListener('pointerdown', onPress);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('pointerdown', onPress); document.removeEventListener('keydown', onKey); };
    }, [open]);
    return (
        <div ref={root} className="relative">
            <Chip className="min-h-11" selected={changed} onClick={() => setOpen(!open)}>{label}<ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" /></Chip>
            {open && <div className="absolute left-0 top-full z-30 mt-1 w-56 rounded-xl border border-pb-border bg-pb-surface py-1">{children(() => setOpen(false))}</div>}
        </div>
    );
}

function Row({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
    return (
        <button type="button" aria-pressed={selected} onClick={onClick} className="flex min-h-11 w-full items-center gap-2 px-4 py-2 text-left text-sm text-pb-text hover:bg-pb-raised">
            <span className="min-w-0 flex-1">{children}</span>{selected && <Check className="h-4 w-4 shrink-0 text-pb-accent-text" aria-hidden="true" />}
        </button>
    );
}

export default function CategoryFilter({
    categories, selectedCategoryId, onSelectCategory, adminOnly = false, onToggleAdminOnly, sortBy = 'newest', onSortChange,
}: CategoryFilterProps) {
    const selected = categories.find(category => category.id === selectedCategoryId);
    return (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Choice label={selected?.name ?? 'All topics'} changed={!!selected}>
                {close => <>
                    <Row selected={!selected && !adminOnly} onClick={() => { onSelectCategory(null); close(); }}>All topics</Row>
                    {categories.map(category => (
                        <Row key={category.id} selected={selected?.id === category.id && !adminOnly} onClick={() => { onSelectCategory(category.id); close(); }}>
                            <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-pb-accent" style={{ backgroundColor: category.color ?? undefined }} aria-hidden="true" />{category.name}</span>
                        </Row>
                    ))}
                </>}
            </Choice>
            {onSortChange && (
                <Choice label={SORTS.find(sort => sort.value === sortBy)!.label} changed={sortBy !== 'newest'}>
                    {close => SORTS.map(sort => (
                        <Row key={sort.value} selected={sort.value === sortBy} onClick={() => { onSortChange(sort.value); close(); }}>
                            {sort.label}<span className="block text-xs text-pb-muted">{sort.hint}</span>
                        </Row>
                    ))}
                </Choice>
            )}
            {onToggleAdminOnly && <Chip className="min-h-11" selected={adminOnly} onClick={onToggleAdminOnly} icon={<Shield className="h-4 w-4" aria-hidden="true" />}>Admin posts</Chip>}
        </div>
    );
}

// Helper to format relative time
export function formatRelativeTime(date: string): string {
    return formatDistanceToNow(new Date(date), { addSuffix: true });
}
