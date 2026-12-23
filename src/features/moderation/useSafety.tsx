import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Ban, Eye, EyeOff, Flag } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { isFormerMember, isStaffRole, type Decision, type ItemKind } from './api';
import { BlockDialog, DecisionDialog, ReportDialog } from './dialogs';
import type { MenuItem } from './MoreMenu';

interface Subject {
    kind: ItemKind;
    id: string;
    author: { id: string; username: string; display_name: string; role?: string | null };
    hidden?: boolean;
    onDecided?: (action: Decision) => void;
}
const NOUN: Record<ItemKind, string> = { post: 'post', comment: 'comment', message: 'message', member: 'member' };

/** Report, block and (for admins) hide, for one post, comment, message or member. Put `items` in a menu and `dialogs` anywhere outside it. */
export function useSafety({ kind, id, author, hidden = false, onDecided }: Subject): { items: MenuItem[]; dialogs: ReactNode } {
    const { user, profile, isPlatformAdmin } = useAuth();
    const [open, setOpen] = useState<'report' | 'block' | null>(null);
    const [decision, setDecision] = useState<Decision | null>(null);
    const close = useCallback(() => setOpen(null), []);
    const closeDecision = useCallback(() => setDecision(null), []);
    // A page has one of these per post, comment and message: the dialogs wait for their first use.
    const used = useRef(false);
    if (open || decision) used.current = true;
    if (!user || user.id === author.id) return { items: [], dialogs: null };

    const former = isFormerMember(author);
    const name = author.display_name;
    // Staff look after the place, so a block never comes between them and a member.
    const mayBlock = !former && !isStaffRole(author.role) && !isStaffRole(profile?.role);
    const items: MenuItem[] = [];
    if (isPlatformAdmin && (kind === 'post' || kind === 'comment')) {
        items.push(hidden
            ? { label: `Show ${NOUN[kind]} again`, icon: Eye, onSelect: () => setDecision('restore') }
            : { label: `Hide ${NOUN[kind]}`, icon: EyeOff, danger: true, onSelect: () => setDecision('hide') });
    } else items.push({ label: `Report ${NOUN[kind]}`, icon: Flag, onSelect: () => setOpen('report') });
    if (mayBlock) items.push({ label: `Block ${name}`, icon: Ban, danger: true, onSelect: () => setOpen('block') });

    return {
        items,
        dialogs: used.current && <>
            <ReportDialog open={open === 'report'} onClose={close} kind={kind} id={id} name={name} onBlock={mayBlock ? () => setOpen('block') : undefined} />
            {mayBlock && <BlockDialog open={open === 'block'} onClose={close} id={author.id} name={name} />}
            <DecisionDialog action={decision} onClose={closeDecision} kind={kind} id={id} name={name} onDone={action => onDecided?.(action)} />
        </>,
    };
}

export function HiddenNote({ kind, mine }: { kind: 'post' | 'comment'; mine: boolean }) {
    return (
        <p className="mb-3 flex items-start gap-2 rounded-xl border border-pb-border bg-pb-raised px-3 py-2 text-xs text-pb-muted">
            <EyeOff className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
            {mine ? `An admin hid this ${kind}. Only you and the admins see it. The reason is in your alerts.` : `Hidden. Only the writer and the admins see this ${kind}.`}
        </p>
    );
}
