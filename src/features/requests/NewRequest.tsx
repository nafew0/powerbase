import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/services/supabase';
import { Avatar, Button, Card, Chip, EmptyState, Skeleton } from '@/ui';
import { useLookups } from '../profile-business/business';
import { previewRequest, sendRequest, type Preview } from './requests';

/** The directory can fill in the trade and area through the address. */
export default function NewRequest() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const { lookups, failed } = useLookups();
    const [memberOf, setMemberOf] = useState<string[]>();
    const [league, setLeague] = useState('');
    const [trade, setTrade] = useState(params.get('trade') ?? '');
    const [area, setArea] = useState(params.get('area') ?? '');
    const [details, setDetails] = useState('');
    const [preview, setPreview] = useState<Preview>();
    const [round, setRound] = useState(0);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const userId = user?.id;
    useEffect(() => {
        if (!userId) return;
        let active = true;
        void supabase.from('group_members').select('group_id').eq('user_id', userId)
            .then(({ data, error }) => { if (active) { if (error) setError('Your leagues could not be loaded. Refresh to try again.'); else setMemberOf(data.map(row => row.group_id)); } });
        return () => { active = false; };
    }, [userId]);

    const leagues = lookups?.leagues.filter(item => memberOf?.includes(item.id)) ?? [];
    const fromArea = lookups?.markets.find(item => item.id === area)?.group_id;
    const chosen = leagues.find(item => item.id === (league || fromArea)) ?? (leagues.length === 1 ? leagues[0] : undefined);
    const scope = chosen?.slug === 'esmg' ? 'esmg' : 'regional';
    // "Other" goes last: it reaches only members who chose it themselves.
    const trades = lookups?.trades.filter(item => item.scope === 'all' || item.scope === scope).sort((a, b) => Number(a.scope === 'all') - Number(b.scope === 'all')) ?? [];
    const areas = lookups?.markets.filter(item => item.group_id === chosen?.id) ?? [];
    const pickedTrade = trades.find(item => item.id === trade);
    const pickedArea = areas.find(item => item.id === area);
    const target = chosen && pickedTrade && pickedArea ? { league: chosen.id, trade: pickedTrade.id, area: pickedArea.id } : null;
    const key = target ? `${target.league} ${target.trade} ${target.area}` : '';

    useEffect(() => {
        setPreview(undefined);
        if (!key) return;
        const [league, trade, area] = key.split(' ') as [string, string, string];
        let active = true;
        previewRequest({ league, trade, area }).then(answer => { if (active) setPreview(answer); }, (e: Error) => { if (active) setError(e.message); });
        return () => { active = false; };
    }, [key, round]);

    async function send(event: FormEvent) {
        event.preventDefault();
        if (!target || !preview) return;
        setBusy(true); setError('');
        try {
            const id = await sendRequest(target, details, preview.holder?.user_id ?? null);
            navigate(`/requests/${id}`, { state: { sentTo: preview.holder?.display_name ?? 'every matching provider' } });
        } catch (e) {
            setError((e as Error).message);
            setRound(n => n + 1); // the holder may have changed
            setBusy(false);
        }
    }

    if (failed) return <EmptyState title="The form could not be loaded. Refresh to try again." />;
    if (!lookups || !memberOf) return error ? <p role="alert" className="text-sm text-danger">{error}</p> : <Skeleton className="h-96 w-full" rounded="rounded-2xl" />;
    if (!leagues.length) return <EmptyState title="Join a league first. Requests go to the members of one league." />;
    return (
        <Card>
            <form className="space-y-5" onSubmit={send}>
                {leagues.length > 1 && (
                    <fieldset>
                        <legend className="mb-2 text-sm font-medium text-pb-text">League</legend>
                        <div className="flex flex-wrap gap-2">
                            {leagues.map(item => <Chip key={item.id} className="min-h-11" league={item.name} selected={item.id === chosen?.id}
                                onClick={() => { setLeague(item.id); setError(''); if (item.id !== chosen?.id) { setArea(''); if (!trades.some(t => t.id === trade && t.scope === 'all')) setTrade(''); } }}>{item.name}</Chip>)}
                        </div>
                    </fieldset>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-pb-text">Trade
                        <select className="input mt-2 min-h-11 font-normal" required disabled={!chosen} value={pickedTrade ? trade : ''} onChange={e => { setTrade(e.target.value); setError(''); }}>
                            <option value="">{chosen ? 'Choose a trade' : 'Choose a league first'}</option>
                            {trades.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                    </label>
                    <label className="block text-sm font-medium text-pb-text">Area
                        <select className="input mt-2 min-h-11 font-normal" required disabled={!chosen} value={pickedArea ? area : ''} onChange={e => { setArea(e.target.value); setError(''); }}>
                            <option value="">{chosen ? 'Choose an area' : 'Choose a league first'}</option>
                            {areas.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                    </label>
                </div>
                {pickedTrade?.scope === 'all' && <p className="text-sm text-pb-muted">“Other” reaches only members who chose “Other” themselves. Pick the closest trade if you can.</p>}
                <div>
                    <label htmlFor="request-details" className="block text-sm font-medium text-pb-text">What do you need?</label>
                    <textarea id="request-details" className="input mt-2 min-h-32" required minLength={10} maxLength={1000} value={details} onChange={e => setDetails(e.target.value)}
                        aria-describedby="request-privacy" placeholder="A two-minute film for my café opening on the 12th." />
                    <p id="request-privacy" className="mt-2 text-xs text-pb-muted">Providers see your name and photo, never your phone or email. Leave those out here too.</p>
                </div>
                {target && pickedTrade && pickedArea && <First preview={preview} trade={pickedTrade.name} area={pickedArea.name} />}
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                <Button type="submit" size="lg" block disabled={busy || !preview || details.trim().length < 10}>{busy ? 'Sending…' : 'Send request'}</Button>
            </form>
        </Card>
    );
}

/** Who gets it first, always shown before sending (document 17). */
function First({ preview, trade, area }: { preview?: Preview; trade: string; area: string }) {
    return (
        <div aria-live="polite" className="flex min-h-20 items-center gap-3 rounded-xl border border-pb-border p-4 text-sm">
            {!preview ? <span className="text-pb-muted">Checking who gets this first…</span> : preview.holder ? (
                <>
                    <Avatar name={preview.holder.display_name} src={preview.holder.avatar_url} size={44} marks={['holder']} />
                    <p className="min-w-0 text-pb-muted"><span className="block font-semibold text-pb-text">{preview.holder.display_name} gets this first</span>
                        {preview.holder.display_name} holds the {trade} badge and has it alone for 24 hours. Then it opens to everyone with this trade in {area}.</p>
                </>
            ) : (
                <>
                    <Users className="h-6 w-6 shrink-0 text-pb-accent-text" />
                    <p className="min-w-0 text-pb-muted">
                        {preview.providers > 0
                            ? <><span className="block font-semibold text-pb-text">Every provider with this trade in {area} gets this now</span>{trade}: {preview.providers} {preview.providers === 1 ? 'member' : 'members'} today.</>
                            : <><span className="block font-semibold text-pb-text">Nobody offers this in {area} yet</span>You can still send it. New members who match will see it, and an admin can recommend someone.</>}
                    </p>
                </>
            )}
        </div>
    );
}
