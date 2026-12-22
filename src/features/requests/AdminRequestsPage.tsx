import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, Chip, Countdown, EmptyState, askFirst } from '@/ui';
import { AdminPage } from '../join/shared';
import { MemberPicker, PersonLink, type Person } from '../profile-business/AdminBadgesPage';
import { searchDirectory, useLookups } from '../profile-business/business';
import { day } from './RequestCard';
import { ADMIN_PAGE, buyerStatus, getAdminRequests, recommendMember, type AdminRequest, type FollowUpAnswer } from './requests';

const STATUS = [['', 'Every status'], ['holder', 'With the badge holder'], ['open', 'Open to everyone'], ['waiting', 'Nobody interested yet'], ['closed', 'Closed']] as const;
const ANSWER: Record<FollowUpAnswer, string> = { yes: 'talked to someone', no: 'not yet', looking: 'still looking' };

export default function AdminRequestsPage() {
    return <AdminPage title="Service requests"><Requests /></AdminPage>;
}

function Requests() {
    const { lookups, failed: listsFailed } = useLookups();
    const [params, setParams] = useSearchParams();
    const status = params.get('status') ?? '', league = params.get('league') ?? '', trade = params.get('trade') ?? '';
    const [found, setFound] = useState<{ total: number; rows: AdminRequest[] }>();
    const [error, setError] = useState('');
    const [picking, setPicking] = useState<AdminRequest>();
    const latest = useRef(0);

    const load = useCallback(async (offset = 0) => {
        const turn = ++latest.current;
        try {
            const page = await getAdminRequests({ status, league, trade, offset });
            if (turn !== latest.current) return;
            setFound(current => offset && current ? { total: page.total, rows: [...current.rows, ...page.rows.filter(r => !current.rows.some(seen => seen.id === r.id))] } : page);
            setError('');
        } catch { if (turn === latest.current) setError('Requests could not be loaded. Refresh to try again.'); }
    }, [status, league, trade]);
    useEffect(() => { setFound(undefined); void load(); }, [load]);

    const filter = (key: string, value: string) => setParams(current => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value); else next.delete(key);
        return next;
    }, { replace: true });
    const close = useCallback(() => setPicking(undefined), []);
    // Nobody typed yet: suggest the people who match. A name searches everyone.
    const search = useCallback(async (text: string): Promise<Person[]> => (await searchDirectory(text || !picking ? { query: text } : { trade: picking.trade_id, area: picking.market_id }))
        .filter(row => row.user_id !== picking?.buyer.user_id)
        .map(row => ({ id: row.user_id, username: row.username, display_name: row.display_name, avatar_url: row.avatar_url })), [picking]);

    async function takeBack(request: AdminRequest) {
        if (!await askFirst({ title: `Take back ${request.recommendation?.display_name}?`, text: 'The buyer no longer sees this recommendation.', action: 'Take back' })) return;
        try { await recommendMember(request.id, null); await load(); } catch (e) { setError((e as Error).message); }
    }
    return (
        <>
            <p className="text-pb-muted">Who asked for what, who has it, and whether they talked. Members never see this list.</p>
            <div className="flex flex-wrap gap-2">
                <select className="input min-h-11 w-auto max-w-full" aria-label="Status" value={status} onChange={e => filter('status', e.target.value)}>
                    {STATUS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <select className="input min-h-11 w-auto max-w-full" aria-label="League" value={league} disabled={!lookups} onChange={e => filter('league', e.target.value)}>
                    <option value="">All leagues</option>
                    {lookups?.leagues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <select className="input min-h-11 w-auto max-w-full" aria-label="Trade" value={trade} disabled={!lookups} onChange={e => filter('trade', e.target.value)}>
                    <option value="">All trades</option>
                    {lookups?.trades.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
            </div>
            {listsFailed && <p role="alert" className="text-danger">The league and trade filters could not be loaded.</p>}
            {error && <p role="alert" className="text-danger">{error}</p>}
            {!found ? !error && <p role="status" className="text-pb-muted">Loading requests…</p> : !found.rows.length ? <EmptyState title="No request matches." /> : (
                <Card padded={false}>
                    <p className="border-b border-pb-border px-5 py-3 text-pb-muted num">{found.total} {found.total === 1 ? 'request' : 'requests'}</p>
                    <ul className="divide-y divide-pb-border">
                        {found.rows.map(request => <Row key={request.id} request={request} onRecommend={() => setPicking(request)} onTakeBack={() => void takeBack(request)} />)}
                    </ul>
                    {found.rows.length < found.total && (
                        <div className="border-t border-pb-border p-4 text-center">
                            <Button variant="secondary" className="min-h-11" onClick={() => void load(found.rows.length)}>Show {Math.min(ADMIN_PAGE, found.total - found.rows.length)} more</Button>
                        </div>
                    )}
                </Card>
            )}
            {picking && (
                <MemberPicker title={`${picking.trade} in ${picking.area}`} hint={`${picking.buyer.display_name} sees who you recommend, with your name. Type to search the whole directory.`}
                    search={search} onClose={close} onPick={async person => {
                        try { await recommendMember(picking.id, person.id); } catch (e) { return (e as Error).message; }
                        close();
                        await load();
                    }} />
            )}
        </>
    );
}

function Row({ request, onRecommend, onTakeBack }: { request: AdminRequest; onRecommend: () => void; onTakeBack: () => void }) {
    const open = request.status === 'open';
    const answers = request.follow_ups.map(f => `Day ${f.day}: ${f.answer ? ANSWER[f.answer] : 'no answer'}`);
    return (
        <li className="grid gap-x-6 gap-y-3 px-5 py-4 lg:grid-cols-[1.6fr_1fr_1fr]">
            <div className="min-w-0 space-y-2">
                <h2 className="font-sans text-base font-semibold">{request.trade} in {request.area}</h2>
                <div className="flex flex-wrap items-center gap-3 text-pb-muted">
                    <Chip league={request.league}>{request.league}</Chip><PersonLink person={{ ...request.buyer, id: request.buyer.user_id }} /><span className="text-xs">Sent {day(request.created_at)}</span>
                </div>
                <p className="whitespace-pre-line break-words">{request.details}</p>
            </div>
            <div className="min-w-0 space-y-2">
                {request.with_holder && <Countdown endsAt={request.opens_at} size={32} />}
                <p>{buyerStatus(request).replace('Closed. You connected.', 'Closed. The buyer connected with someone.').replace('when you left', 'when the buyer left')}</p>
                {open && request.connected && <p className="text-success">Talked{request.connected_with ? ` to ${request.connected_with}` : ' to someone'}</p>}
                {answers.length > 0 && <p className="text-xs text-pb-muted">{answers.join('. ')}</p>}
                {request.interested.length > 0 && (
                    <ul className="space-y-1">{request.interested.map(person => <li key={person.user_id}><PersonLink person={{ ...person, id: person.user_id }} /></li>)}</ul>
                )}
            </div>
            <div className="min-w-0 space-y-2">
                {request.recommendation && (
                    <div><p className="mb-1 text-xs text-pb-muted">Recommended by {request.recommendation.recommended_by ?? 'an admin'}</p>
                        <PersonLink person={{ ...request.recommendation, id: request.recommendation.user_id }} /></div>
                )}
                {open && (
                    <div className="flex flex-wrap gap-1">
                        <Button size="sm" variant="secondary" className="min-h-11" aria-label={`${request.recommendation ? 'Change the recommendation' : 'Recommend a member'} for ${request.buyer.display_name}`} onClick={onRecommend}>{request.recommendation ? 'Change' : 'Recommend'}</Button>
                        {request.recommendation && <Button size="sm" variant="ghost" className="min-h-11" aria-label={`Take back the recommendation for ${request.buyer.display_name}`} onClick={onTakeBack}>Take back</Button>}
                    </div>
                )}
            </div>
        </li>
    );
}
