import { useCallback, useId, useState } from 'react';
import { Button, Modal } from '@/ui';
import { blockMember, decide, reportItem, REASONS, type Decision, type ItemKind, type ReasonCode } from './api';

const THING: Record<ItemKind, string> = { post: 'post', comment: 'comment', message: 'message', member: 'member' };

export function ReportDialog({ open, onClose, kind, id, name, onBlock }: {
    open: boolean; onClose: () => void; kind: ItemKind; id: string; name: string; onBlock?: () => void;
}) {
    const form = useId();
    const [reason, setReason] = useState<ReasonCode>();
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(false);
    const close = useCallback(() => { setError(''); setSent(false); setReason(undefined); setNote(''); onClose(); }, [onClose]);

    async function send() {
        if (!reason) return setError('Choose a reason.');
        setBusy(true);
        setError('');
        try { await reportItem(kind, id, reason, note); setSent(true); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    }

    return (
        <Modal open={open} onClose={close} title={sent ? 'Report sent' : `Report this ${THING[kind]}`} footer={sent
            ? <>{onBlock && <Button variant="secondary" onClick={() => { close(); onBlock(); }}>Block {name}</Button>}<Button onClick={close}>Done</Button></>
            : <><Button variant="secondary" onClick={close}>Cancel</Button><Button type="submit" form={form} disabled={busy}>{busy ? 'Sending…' : 'Send report'}</Button></>}>
            {sent ? <p role="status" className="text-sm text-pb-text">Thank you. An admin will look at it. {name} is not told who reported it.</p> : (
                <form id={form} className="space-y-4 text-sm text-pb-text" onSubmit={event => { event.preventDefault(); void send(); }}>
                    <fieldset>
                        <legend className="mb-2">What is wrong?</legend>
                        <div className="space-y-1">
                            {REASONS.map(item => (
                                <label key={item.value} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 ${reason === item.value ? 'border-pb-accent bg-pb-accent/10' : 'border-pb-border'}`}>
                                    <input type="radio" name="reason" value={item.value} checked={reason === item.value} onChange={() => setReason(item.value)} className="h-4 w-4 accent-pb-accent" />
                                    {item.label}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <label className="block">Anything the admins should know? (optional)
                        <textarea className="input mt-2 min-h-20 w-full" value={note} maxLength={500} onChange={event => setNote(event.target.value)} />
                    </label>
                    {kind === 'message' && <p className="text-pb-muted">Admins see this message and the two before and after it, not the rest of your chat.</p>}
                    {error && <p role="alert" className="text-danger">{error}</p>}
                </form>
            )}
        </Modal>
    );
}

export function BlockDialog({ open, onClose, id, name }: { open: boolean; onClose: () => void; id: string; name: string }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const close = useCallback(() => { setError(''); onClose(); }, [onClose]);
    async function block() {
        setBusy(true);
        setError('');
        try { await blockMember(id); close(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    }
    return (
        <Modal open={open} onClose={close} title={`Block ${name}?`} footer={<>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="danger" disabled={busy} onClick={() => void block()}>{busy ? 'Blocking…' : 'Block'}</Button>
        </>}>
            <div className="space-y-3 text-sm text-pb-text">
                <p>You no longer see each other’s posts, comments, profiles and requests. Your chat is hidden, and neither of you can write to the other.</p>
                <p className="text-pb-muted">{name} is not told. You can undo this in Settings, under Privacy.</p>
                {error && <p role="alert" className="text-danger">{error}</p>}
            </div>
        </Modal>
    );
}

const DECISIONS: Record<Decision, { title: (thing: string, name: string) => string; effect: (thing: string, name: string) => string; button: string; danger?: boolean; hint: string }> = {
    dismiss: { title: () => 'Dismiss this report', effect: () => 'Nothing changes, and nobody is told.', button: 'Dismiss', hint: 'For the log' },
    hide: { title: thing => `Hide this ${thing}`, effect: (thing, name) => `Only ${name} and the admins still see it. Points for this ${thing} are taken back.`, button: 'Hide', danger: true, hint: 'The writer reads this' },
    restore: { title: thing => `Show this ${thing} again`, effect: () => 'Everyone sees it again, and its points come back.', button: 'Show again', hint: 'The writer reads this' },
    warn: { title: (_thing, name) => `Warn ${name}`, effect: (_thing, name) => `${name} gets an alert and an email with your words. The warning stays on record.`, button: 'Send warning', hint: 'The member reads this' },
    remove: { title: (_thing, name) => `Remove ${name}`, effect: (_thing, name) => `${name} can no longer open PowerBase. You can undo this in Users.`, button: 'Remove member', danger: true, hint: 'The member reads this' },
};

/** One decision with its reason. Every decision is logged with the admin's name. */
export function DecisionDialog({ action, onClose, kind, id, name, onDone }: {
    action: Decision | null; onClose: () => void; kind: ItemKind; id: string; name: string; onDone: (action: Decision) => void;
}) {
    const form = useId();
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const close = useCallback(() => { setError(''); setReason(''); onClose(); }, [onClose]);
    const text = action ? DECISIONS[action] : null;
    async function save() {
        if (!action) return;
        setBusy(true);
        setError('');
        try { await decide(kind, id, action, reason.trim()); close(); onDone(action); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    }
    return (
        <Modal open={!!action} onClose={close} title={text?.title(THING[kind], name) ?? ''} footer={<>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button type="submit" form={form} variant={text?.danger ? 'danger' : 'primary'} disabled={busy || reason.trim().length < 3}>{busy ? 'Saving…' : text?.button}</Button>
        </>}>
            <form id={form} className="space-y-4 text-sm text-pb-text" onSubmit={event => { event.preventDefault(); void save(); }}>
                <p>{text?.effect(THING[kind], name)}</p>
                <label className="block">Reason <span className="text-pb-muted">({text?.hint})</span>
                    <textarea className="input mt-2 min-h-20 w-full" value={reason} maxLength={200} onChange={event => setReason(event.target.value)} />
                </label>
                {error && <p role="alert" className="text-danger">{error}</p>}
            </form>
        </Modal>
    );
}
