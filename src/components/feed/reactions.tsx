import { useEffect, useRef, useState } from 'react';
import { Brain, ChevronUp, Flame, Hand, Heart, Laugh, ThumbsUp, type LucideIcon } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { useAuth } from '@/contexts/AuthContext';
import { cacheInvalidate } from '@/lib/cache';
import { toggleReaction, type ReactionCounts } from '@/services/reaction';
import type { ReactionType } from '@/types';
import { tell } from '@/ui';
import ReactorListModal from './ReactorListModal';

/** The six reactions, in the palette of docs/DESIGN.md §2.1. */
export const REACTIONS: { type: ReactionType; label: string; icon: LucideIcon; color: string }[] = [
    { type: 'like', label: 'Like', icon: ThumbsUp, color: 'text-pb-accent-text' },
    { type: 'love', label: 'Love', icon: Heart, color: 'text-honest-nebula-rose' },
    { type: 'fire', label: 'Fire', icon: Flame, color: 'text-honest-amber' },
    { type: 'clap', label: 'Clap', icon: Hand, color: 'text-honest-gold-frontier' },
    { type: 'think', label: 'Think', icon: Brain, color: 'text-honest-nebula-glow' },
    { type: 'haha', label: 'Haha', icon: Laugh, color: 'text-success' },
];
export const NO_REACTIONS: ReactionCounts = { like: 0, love: 0, fire: 0, clap: 0, think: 0, haha: 0, total: 0 };

type Item = { kind: 'post' | 'comment'; id: string; counts: ReactionCounts; mine: ReactionType | null };

/** One member's reaction and everyone's counts. Shows the change at once and takes it back when saving fails. */
function useReactions({ kind, id, counts, mine }: Item) {
    const { user } = useAuth();
    const [now, setNow] = useState({ counts, mine });
    // Two quick choices are both kept: the second one waits for the first to be saved.
    const shown = useRef(now);
    const saving = useRef(0);
    const line = useRef(Promise.resolve());
    const show = (next: typeof now) => { shown.current = next; setNow(next); };
    // Newer numbers from the server replace these.
    const server = JSON.stringify([counts, mine]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { if (!saving.current) show({ counts, mine }); }, [server]);

    function react(type: ReactionType) {
        if (!user || APP_CONFIG.demo.enabled) return;
        const before = shown.current;
        const next = { ...before.counts };
        if (before.mine) { next[before.mine]--; next.total--; }
        const chosen = before.mine === type ? null : type;
        if (chosen) { next[chosen]++; next.total++; }
        show({ counts: next, mine: chosen });
        saving.current++;
        line.current = line.current.then(async () => {
            try {
                await toggleReaction(user.id, kind, id, type);
                // Other pages read these numbers again.
                ['posts:', 'post:', 'comments:'].forEach(cacheInvalidate);
            } catch {
                show(before);
                tell('Your reaction was not saved. Please try again.', { bad: true });
            } finally {
                saving.current--;
            }
        });
    }
    return { ...now, react };
}

/**
 * "React": a press gives a like or takes the reaction back. All six appear when a
 * mouse rests on it, after a long press, and behind the arrow for keyboards.
 * `end` is where the row ends: who reacted.
 */
export function ReactionButton({ item, small = false, children }: { item: Item; small?: boolean; children?: React.ReactNode }) {
    const { counts, mine, react } = useReactions(item);
    const [open, setOpen] = useState(false);
    const [listOpen, setListOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const picker = useRef<HTMLDivElement>(null);
    const timer = useRef<number | undefined>(undefined);
    const held = useRef(false);
    const byKeyboard = useRef(false);
    const later = (action: () => void, ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(action, ms); };

    useEffect(() => () => window.clearTimeout(timer.current), []);
    useEffect(() => {
        if (!open) return;
        if (byKeyboard.current) picker.current?.querySelector('button')?.focus();
        const onPress = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') { setOpen(false); root.current?.querySelector('button')?.focus(); }
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            const stops = [...picker.current?.querySelectorAll('button') ?? []];
            const at = stops.indexOf(document.activeElement as HTMLButtonElement);
            if (at >= 0) stops[(at + (event.key === 'ArrowRight' ? 1 : -1) + stops.length) % stops.length].focus();
        };
        document.addEventListener('pointerdown', onPress);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('pointerdown', onPress); document.removeEventListener('keydown', onKey); };
    }, [open]);

    const choose = (type: ReactionType) => {
        window.clearTimeout(timer.current);
        if (byKeyboard.current) root.current?.querySelector('button')?.focus();
        setOpen(false);
        react(type);
    };
    const chosen = REACTIONS.find(reaction => reaction.type === mine);
    const Icon = chosen?.icon ?? ThumbsUp;
    const text = small ? 'text-xs' : 'text-sm';

    return <>
        <div ref={root} className="group/react relative flex items-center"
            onPointerEnter={event => { if (event.pointerType === 'mouse') { byKeyboard.current = false; later(() => setOpen(true), 250); } }}
            onPointerLeave={event => { if (event.pointerType === 'mouse') later(() => setOpen(false), 200); }}>
            <button type="button" aria-pressed={!!mine} disabled={APP_CONFIG.demo.enabled}
                aria-label={chosen ? `${chosen.label}: your reaction. Press to take it back.` : 'React'}
                onClick={() => { if (held.current) { held.current = false; return; } choose(mine ?? 'like'); }}
                onTouchStart={() => { held.current = false; byKeyboard.current = false; later(() => { held.current = true; setOpen(true); navigator.vibrate?.(30); }, 450); }}
                onTouchEnd={() => window.clearTimeout(timer.current)} onTouchMove={() => window.clearTimeout(timer.current)} onTouchCancel={() => window.clearTimeout(timer.current)}
                onContextMenu={event => { if (held.current) event.preventDefault(); }}
                className={`flex min-h-11 select-none items-center gap-2 rounded-xl px-2 font-medium transition-colors [-webkit-touch-callout:none] hover:bg-pb-raised ${text} ${chosen ? 'text-pb-text' : 'text-pb-muted hover:text-pb-text'}`}>
                <Icon className={`${small ? 'h-4 w-4' : 'h-5 w-5'} ${chosen?.color ?? ''}`} aria-hidden="true" />{chosen?.label ?? 'React'}
            </button>
            {!APP_CONFIG.demo.enabled && (
                <button type="button" aria-label="Choose a reaction" aria-expanded={open} onClick={() => { byKeyboard.current = true; setOpen(!open); }}
                    className="sr-only rounded-lg text-pb-muted focus-visible:not-sr-only focus-visible:p-2"><ChevronUp className="h-4 w-4" /></button>
            )}
            {open && (
                <div className="absolute bottom-full left-0 z-20 pb-1">
                    <div ref={picker} role="group" aria-label="Reactions" className="flex animate-scale-in rounded-full border border-pb-border bg-pb-surface p-0.5">
                        {REACTIONS.map(({ type, label, icon: Choice, color }) => (
                            <button key={type} type="button" title={label} aria-label={label} aria-pressed={mine === type} onClick={() => choose(type)}
                                className={`flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-200 hover:scale-125 ${mine === type ? 'bg-pb-accent/15' : ''} ${color}`}>
                                <Choice className="h-5 w-5" />
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
        {children}
        {counts.total > 0 && (
            <button type="button" onClick={() => setListOpen(true)} aria-label={`${counts.total} ${counts.total === 1 ? 'reaction' : 'reactions'}`}
                className={`ml-auto flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-pb-muted transition-colors hover:bg-pb-raised hover:text-pb-text ${text}`}>
                <span className="flex -space-x-1" aria-hidden="true">
                    {REACTIONS.filter(({ type }) => counts[type] > 0).slice(0, 3).map(({ type, icon: Shown, color }) => (
                        <span key={type} className={`flex items-center justify-center rounded-full border border-pb-border bg-pb-surface ${small ? 'h-5 w-5' : 'h-6 w-6'} ${color}`}><Shown className={small ? 'h-3 w-3' : 'h-3.5 w-3.5'} /></span>
                    ))}
                </span>
                <span className="num">{counts.total}</span>
            </button>
        )}
        {listOpen && <ReactorListModal onClose={() => setListOpen(false)} reactableType={item.kind} reactableId={item.id} reactionCounts={counts} />}
    </>;
}
