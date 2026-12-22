import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ClipboardList } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useRewardContext } from '@/game';
import { Avatar, Button, Card, Countdown, EmptyState, Modal, Skeleton } from '@/ui';
import ListingCard from '../directory/ListingCard';
import { ContactButtons } from '../profile-business/BusinessSections';
import { RequestFacts } from './RequestCard';
import {
    answerFollowUp, buyerStatus, closeRequest, contactsOf, expressInterest, getRequest, nextOpening, providerStatus, useLiveReload, withdrawInterest,
    type BuyerRequest, type ProviderRequest, type RequestBase, type RequestMember,
} from './requests';

/** /requests/<id>: the buyer's page or the provider's, or nothing at all. */
export default function RequestDetail() {
    const { id = '' } = useParams();
    const { user } = useAuth();
    const sentTo = (useLocation().state as { sentTo?: string } | null)?.sentTo;
    const [request, setRequest] = useState<BuyerRequest | ProviderRequest | null>();
    const [failed, setFailed] = useState(false);
    const load = useCallback(async () => {
        try { setRequest(await getRequest(id)); setFailed(false); } catch { setFailed(true); }
    }, [id]);
    useEffect(() => { setRequest(undefined); void load(); }, [load]);
    useLiveReload(user?.id, load, request ? nextOpening([request]) : null);

    return (
        <div className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:px-6">
            <Link to={request ? `/requests?tab=${request.role === 'buyer' ? 'mine' : 'for-me'}` : '/requests'} className="inline-flex min-h-11 items-center gap-2 text-sm text-pb-muted hover:text-pb-text">
                <ArrowLeft className="h-4 w-4" />Requests
            </Link>
            {failed && request === undefined ? <EmptyState title="This request could not be loaded." action={<Button onClick={() => void load()}>Try again</Button>} />
                : request === undefined ? <Skeleton className="h-72 w-full" rounded="rounded-2xl" />
                    : request === null ? <EmptyState icon={<ClipboardList className="h-12 w-12 text-pb-accent-text" />}
                        title="This request is not available. It may be closed, or meant for someone else." action={<Link to="/requests" className="btn-primary">Open Requests</Link>} />
                        : request.role === 'buyer' ? <BuyerView request={request} reload={load} sentTo={sentTo} /> : <ProviderView request={request} reload={load} />}
        </div>
    );
}

function Head({ request, status, eyebrow, children }: { request: RequestBase; status: string; eyebrow?: ReactNode; children?: ReactNode }) {
    return (
        <Card className="space-y-4">
            {eyebrow}
            <h1 className="text-2xl font-semibold text-pb-text">{request.trade}</h1>
            <RequestFacts request={request} />
            <p className="whitespace-pre-line break-words text-base text-pb-text">{request.details}</p>
            <div className="flex flex-wrap items-center gap-3 border-t border-pb-border pt-4">
                {request.with_holder && <Countdown endsAt={request.opens_at} size={52} />}
                <p role="status" className="min-w-0 text-sm text-pb-muted">{status}</p>
            </div>
            {children}
        </Card>
    );
}

// ---------------------------------------------------------------- the buyer

function BuyerView({ request, reload, sentTo }: { request: BuyerRequest; reload: () => Promise<void>; sentTo?: string }) {
    const { celebrate } = useRewardContext();
    const [closing, setClosing] = useState(false);
    const [notice, setNotice] = useState('');
    const first = request.interested[0];
    const open = request.status === 'open';

    // Tier 3: the first interested provider (docs/DESIGN.md §7.1), once per request.
    useEffect(() => {
        if (!first || !open) return;
        const key = `pb-request-first-${request.id}`;
        try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { return; }
        celebrate({ tier: 3, title: `${first.display_name} is interested`, detail: `${request.trade} in ${request.area}` });
    }, [first, open, request.id, request.trade, request.area, celebrate]);

    const close = useCallback(() => setClosing(false), []);
    const recommendation = request.recommendation;
    const recommendedBy = recommendation && `Recommended by ${recommendation.recommended_by ?? 'an admin'}`;
    // Someone who is both recommended and interested gets one card, on top.
    const both = request.interested.find(person => person.user_id === recommendation?.user_id);
    const people = both ? [both, ...request.interested.filter(person => person !== both)] : request.interested;
    return (
        <>
            {sentTo && open && !first && <p role="status" className="rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-pb-text">Sent to {sentTo}. You will get a notification when someone is interested.</p>}
            {notice && <p role="status" className="rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-pb-text">{notice}</p>}
            {request.follow_up && <FollowUp request={request} onDone={async message => { setNotice(message); await reload(); }} />}
            <Head request={request} status={buyerStatus(request)}>
                {open && <Button variant="secondary" className="min-h-11" onClick={() => setClosing(true)}>Close request</Button>}
            </Head>
            {recommendation && !both && (
                <section className="space-y-3">
                    <h2 className="text-lg font-medium text-pb-text">{recommendedBy}</h2>
                    <PersonCard key={recommendation.user_id} person={recommendation} />
                </section>
            )}
            {(open || first) && (
                <section className="space-y-3">
                    <h2 className="text-lg font-medium text-pb-text">Interested</h2>
                    {first ? <ul className="space-y-4">{people.map(person => <li key={person.user_id}><PersonCard person={person} note={person.note} mark={person === both ? recommendedBy : null} /></li>)}</ul>
                        : <p className="text-sm text-pb-muted">When a provider is interested, you see their note and how to reach them here.</p>}
                </section>
            )}
            {closing && <CloseDialog request={request} onClose={close} onDone={async () => { close(); setNotice(''); await reload(); }} />}
        </>
    );
}

function PersonCard({ person, note, mark }: { person: RequestMember; note?: string; mark?: string | null }) {
    const [saved, setSaved] = useState(person.saved);
    return (
        <ListingCard member={person} saved={saved} onSavedChange={setSaved}>
            {mark && <p className="text-sm font-medium text-pb-accent-text">{mark}</p>}
            {note && <blockquote className="break-words border-l-2 border-pb-accent pl-3 text-sm text-pb-text">{note}</blockquote>}
            {person.contacts && Object.values(person.contacts).some(Boolean) && <ContactButtons contacts={person.contacts} />}
        </ListingCard>
    );
}

/** "With whom": the people on this request, or someone else (an empty value). */
function WithWhom({ request, value, onChange }: { request: BuyerRequest; value?: string; onChange: (value: string) => void }) {
    return (
        <fieldset className="space-y-1">
            <legend className="mb-1 text-sm font-medium text-pb-text">With whom?</legend>
            {[...contactsOf(request), { user_id: '', display_name: 'Someone else' }].map(person => (
                <Choice key={person.user_id} name="with-whom" checked={value === person.user_id} onChange={() => onChange(person.user_id)}>{person.display_name}</Choice>
            ))}
        </fieldset>
    );
}
function Choice({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
    return (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-pb-text">
            <input type="radio" name={name} className="h-4 w-4 accent-pb-accent" checked={checked} onChange={onChange} />{children}
        </label>
    );
}

function FollowUp({ request, onDone }: { request: BuyerRequest; onDone: (message: string) => Promise<void> }) {
    const [asking, setAsking] = useState(false);
    const [who, setWho] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function answer(value: 'yes' | 'no' | 'looking') {
        setBusy(true); setError('');
        try {
            await answerFollowUp(request.id, value, who || undefined);
            await onDone(value === 'yes' ? 'Good to hear. Close the request when you have what you need.' : 'Thank you. Your request stays as it is.');
        } catch (e) { setError((e as Error).message); setBusy(false); }
    }
    return (
        <Card className="space-y-4 border-pb-accent">
            <h2 className="text-xl font-medium text-pb-text">Have you talked to anyone?</h2>
            {!asking ? (
                <div className="grid gap-2 sm:grid-cols-3">
                    <Button className="min-h-11" disabled={busy} onClick={() => setAsking(true)}>Yes</Button>
                    <Button variant="secondary" className="min-h-11" disabled={busy} onClick={() => void answer('no')}>No</Button>
                    <Button variant="secondary" className="min-h-11" disabled={busy} onClick={() => void answer('looking')}>Still looking</Button>
                </div>
            ) : (
                <>
                    <WithWhom request={request} value={who} onChange={setWho} />
                    <div className="flex gap-2">
                        <Button className="min-h-11" disabled={busy || who === undefined} onClick={() => void answer('yes')}>{busy ? 'Saving…' : 'Save'}</Button>
                        <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => { setAsking(false); setWho(undefined); }}>Back</Button>
                    </div>
                </>
            )}
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </Card>
    );
}

const OUTCOMES = [
    ['connected', 'I connected with someone'], ['not_needed', 'I no longer need this'], ['no_match', 'I did not find the right person'],
] as const;
function CloseDialog({ request, onClose, onDone }: { request: BuyerRequest; onClose: () => void; onDone: () => Promise<void> }) {
    const [outcome, setOutcome] = useState<(typeof OUTCOMES)[number][0] | undefined>(request.connected ? 'connected' : undefined);
    // Already answered in a follow-up: the database keeps that name.
    const askWho = outcome === 'connected' && !request.connected;
    const [who, setWho] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function save() {
        if (!outcome) return;
        setBusy(true); setError('');
        try { await closeRequest(request.id, outcome, askWho ? who || undefined : undefined); await onDone(); }
        catch (e) { setError((e as Error).message); setBusy(false); }
    }
    return (
        <Modal open onClose={onClose} title="Close this request" footer={
            <Button className="min-h-11" disabled={busy || !outcome || (askWho && who === undefined)} onClick={() => void save()}>{busy ? 'Closing…' : 'Close request'}</Button>}>
            <fieldset className="space-y-1">
                <legend className="mb-1 text-sm text-pb-muted">Providers can no longer answer after this. How did it end?</legend>
                {OUTCOMES.map(([value, label]) => <Choice key={value} name="outcome" checked={outcome === value} onChange={() => setOutcome(value)}>{label}</Choice>)}
            </fieldset>
            {askWho && <div className="mt-4 border-t border-pb-border pt-4"><WithWhom request={request} value={who} onChange={setWho} /></div>}
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
        </Modal>
    );
}

// ------------------------------------------------------------- the provider

function ProviderView({ request, reload }: { request: ProviderRequest; reload: () => Promise<void> }) {
    const [editing, setEditing] = useState(false);
    const [note, setNote] = useState(request.my_interest?.note ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const name = request.buyer.display_name;
    async function run(work: () => Promise<void>) {
        setBusy(true); setError('');
        try { await work(); setEditing(false); } catch (e) { setError((e as Error).message); }
        // Also after an error: the request may have closed in the meantime.
        await reload();
        setBusy(false);
    }
    const send = (event: FormEvent) => { event.preventDefault(); void run(() => expressInterest(request.id, note)); };
    const mine = request.my_interest;
    return (
        <>
            <Head request={request} status={providerStatus(request)} eyebrow={(
                <p className="flex items-center gap-3 text-sm text-pb-muted">
                    <Avatar name={name} src={request.buyer.avatar_url} size={40} /><span className="min-w-0"><span className="block font-semibold text-pb-text">{name}</span>is looking for</span>
                </p>
            )} />
            {(mine || request.can_answer) && (
                <Card className="space-y-4">
                    {mine && !editing ? (
                        <>
                            <h2 className="text-lg font-medium text-pb-text">Your note</h2>
                            <blockquote className="break-words border-l-2 border-pb-accent pl-3 text-sm text-pb-text">{mine.note}</blockquote>
                            {request.status === 'open' && (
                                <>
                                    <p className="text-sm text-pb-muted">{name} sees your card and contact buttons, and chooses who to contact. Now it is their turn.</p>
                                    <div className="flex flex-wrap gap-2">
                                        {request.can_answer && <Button variant="secondary" className="min-h-11" disabled={busy} onClick={() => { setNote(mine.note); setEditing(true); }}>Change note</Button>}
                                        <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => { if (window.confirm('Withdraw? Your note and card disappear from this request.')) void run(() => withdrawInterest(request.id)); }}>Withdraw</Button>
                                    </div>
                                </>
                            )}
                        </>
                    ) : (
                        <form className="space-y-3" onSubmit={send}>
                            <label htmlFor="interest-note" className="block text-lg font-medium text-pb-text">{mine ? 'Change your note' : 'Can you help?'}</label>
                            <textarea id="interest-note" className="input min-h-24" required maxLength={300} value={note} onChange={e => setNote(e.target.value)}
                                aria-describedby="interest-help" placeholder="Say how you can help and when you are free." />
                            <p id="interest-help" className="text-xs text-pb-muted num">{name} sees this note with your card and contact buttons. {300 - note.length} characters left.</p>
                            <div className="flex gap-2">
                                <Button type="submit" className="min-h-11 flex-1 sm:flex-none" disabled={busy || !note.trim()}>{busy ? 'Saving…' : mine ? 'Save note' : 'Interested'}</Button>
                                {mine && <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => setEditing(false)}>Cancel</Button>}
                            </div>
                        </form>
                    )}
                    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                </Card>
            )}
        </>
    );
}
