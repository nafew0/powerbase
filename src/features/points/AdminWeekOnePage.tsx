import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Button, Card, Chip, EmptyState, Modal, Skeleton, Tabs } from '@/ui';
import { AdminPage } from '../join/shared';
import { decideWeekOne, getWeekOne, type WeekOneAction, type WeekOneCheck, type WeekOneDecision } from './api';
import { easternDate, plural } from './format';

export default function AdminWeekOnePage() {
    return <AdminPage title="Week-one review"><WeekOne /></AdminPage>;
}

type View = 'review' | 'warned' | 'all';
type Entry = { member: WeekOneCheck['member']; checks: WeekOneCheck[]; actions: WeekOneAction[] };

/** "Day 7: 11 points · Warned" */
function resultText({ check_day, points, outcome }: WeekOneCheck): string {
    const label = outcome === 'target' ? 'Goal reached' : outcome === 'almost' ? 'Almost there'
        : outcome === 'warning' ? (check_day === 7 ? 'Warned' : 'Still low') : '';
    return `Day ${check_day}: ${plural(points, 'point')}${label && ` · ${label}`}`;
}

const DECISION: Record<string, string> = { kept: 'Kept', contacted: 'Sent a note', removed: 'Removed' };

const needsReview = (entry: Entry) => entry.checks.some(check => check.needs_review);
/** Warned on day 7, still inside the second week. */
const isWaiting = (entry: Entry) => !needsReview(entry) && entry.checks.length === 1 && entry.checks[0].outcome === 'warning' && !entry.member.is_banned;

function WeekOne() {
    const [data, setData] = useState<Awaited<ReturnType<typeof getWeekOne>>>();
    const [failed, setFailed] = useState(false);
    const [view, setView] = useState<View>('review');
    const [notice, setNotice] = useState('');

    const load = useCallback(async () => {
        setFailed(false);
        try { setData(await getWeekOne()); } catch { setFailed(true); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const entries = useMemo(() => {
        const byMember = new Map<string, Entry>();
        for (const check of data?.checks ?? []) {
            const entry = byMember.get(check.user_id) ?? { member: check.member, checks: [], actions: [] };
            entry.checks.push(check);
            byMember.set(check.user_id, entry);
        }
        for (const action of data?.actions ?? []) byMember.get(action.user_id)?.actions.push(action);
        byMember.forEach(entry => entry.checks.sort((a, b) => b.check_day - a.check_day));
        return [...byMember.values()];
    }, [data]);

    if (failed) return <Card className="space-y-3">
        <p role="alert">The list did not load. Check your connection and try again.</p>
        <Button variant="secondary" onClick={() => void load()}>Try again</Button>
    </Card>;
    if (!data) return <div className="space-y-3" role="status" aria-label="Loading">
        {[0, 1, 2].map(n => <Skeleton key={n} className="h-32 w-full" rounded="rounded-2xl" />)}
    </div>;

    const lists: Record<View, Entry[]> = { review: entries.filter(needsReview), warned: entries.filter(isWaiting), all: entries };
    const empty: Record<View, string> = {
        review: 'Nobody needs a decision right now.',
        warned: 'Nobody is waiting for the second check.',
        all: 'The first results come seven days after a member is approved.',
    };

    return <>
        <p className="max-w-2xl text-pb-muted">
            Points are checked 7 days after approval, and again on day 14 for members with 25 or fewer. Invited members are not checked. Nobody is removed automatically: you decide.
        </p>
        <div className="max-w-full overflow-x-auto">
            <Tabs value={view} onChange={setView} tabs={[
                { value: 'review', label: 'Review', count: lists.review.length },
                { value: 'warned', label: 'Warned', count: lists.warned.length },
                { value: 'all', label: 'All' },
            ]} />
        </div>
        {notice && <p role="status">{notice}</p>}
        {lists[view].length === 0 && <EmptyState title={empty[view]} />}
        {lists[view].map(entry => <EntryCard key={entry.member.id} entry={entry} onSaved={message => { setNotice(message); void load(); }} />)}
    </>;
}

function EntryCard({ entry, onSaved }: { entry: Entry; onSaved: (message: string) => void }) {
    const { member, checks, actions } = entry;
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [confirming, setConfirming] = useState(false);
    const closeConfirm = useCallback(() => setConfirming(false), []);
    // Checks are newest first: someone who recovered by day 14 needs no decision.
    const canDecide = !member.is_banned && (checks[0].outcome === 'none' || checks[0].outcome === 'warning');
    const secondCheck = member.approved_at ? new Date(new Date(member.approved_at).getTime() + 14 * 86_400_000) : null;

    async function decide(action: WeekOneDecision) {
        setBusy(true);
        setError('');
        setConfirming(false);
        try {
            await decideWeekOne(member.id, action, note);
            setNote('');
            onSaved(action === 'kept' ? `${member.display_name} stays. Your note is saved.`
                : action === 'contacted' ? `Your note was sent to ${member.display_name}.` : `${member.display_name} was removed.`);
        } catch (e) { setError((e as Error).message); }
        finally { setBusy(false); }
    }

    return <Card className="space-y-4 break-words">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
                <Avatar name={member.display_name} src={member.avatar_url} size={40} />
                <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold">{member.display_name}</h2>
                    <p className="text-pb-muted">Approved {member.approved_at ? easternDate(member.approved_at) : 'earlier'}{member.is_banned && ' · Removed'}</p>
                </div>
            </div>
            <Link className="btn-secondary px-3 py-1.5 text-xs" to={`/admin/points?member=${member.id}`}>Check points</Link>
        </div>
        <ul className="flex flex-wrap gap-2">
            {checks.map(check => <li key={check.check_day}>
                <Chip>{resultText(check)}</Chip>
            </li>)}
        </ul>
        {isWaiting(entry) && secondCheck && <p className="text-pb-muted">Checked again on {easternDate(secondCheck)}.</p>}
        {actions.length > 0 && <ul className="space-y-1 border-l-2 border-pb-border pl-3">
            {actions.map(action => <li key={action.id}>
                {DECISION[action.action]}: {action.note}
                <span className="text-pb-muted"> · {action.admin?.display_name ?? 'A former admin'}, {easternDate(action.created_at)}</span>
            </li>)}
        </ul>}
        {canDecide && <div className="space-y-2">
            <input className="input w-full" value={note} onChange={e => setNote(e.target.value)} maxLength={500}
                aria-label={`Note about ${member.display_name}`} placeholder="Note: why, or what to tell the member" />
            {error && <p role="alert" className="text-danger">{error}</p>}
            <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={busy || note.trim().length < 3} onClick={() => void decide('kept')}>Keep</Button>
                <Button size="sm" variant="secondary" disabled={busy || note.trim().length < 3} onClick={() => void decide('contacted')}>Send as a message</Button>
                <Button size="sm" variant="danger" disabled={busy || note.trim().length < 3} onClick={() => setConfirming(true)}>Remove member</Button>
            </div>
        </div>}
        <Modal open={confirming} onClose={closeConfirm} title={`Remove ${member.display_name}?`} footer={<>
            <Button variant="secondary" onClick={closeConfirm}>Cancel</Button>
            <Button variant="danger" onClick={() => void decide('removed')}>Remove member</Button>
        </>}>
            <p className="text-sm">They can no longer open PowerBase, and they see your note as the reason. Their posts stay. You can undo this in Users.</p>
        </Modal>
    </Card>;
}
