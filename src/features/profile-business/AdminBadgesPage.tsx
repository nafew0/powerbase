import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/services/supabase';
import { Avatar, Button, Card, Modal, askFirst } from '@/ui';
import { AdminPage } from '../join/shared';
import { sayError, searchDirectory, useLookups } from './business';

export type Person = { id: string; username: string; display_name: string; avatar_url: string | null };
type Name = { display_name: string } | null;
interface BadgeRow { id: string; group_id: string; trade_id: string; assigned_at: string; removed_at: string | null; holder: Person; assigner: Name; remover: Name }
interface VerifiedRow { id: string; verified_at: string; removed_at: string | null; member: Person; verifier: Name; remover: Name }

const day = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const by = (name: Name) => name?.display_name ?? 'someone who left';
const PERSON = 'id,username,display_name,avatar_url';

export default function AdminBadgesPage() {
    return <AdminPage title="Badges and verification"><Badges /><Verified /></AdminPage>;
}

export function PersonLink({ person }: { person: Person }) {
    return (
        <Link to={`/profile/${person.username}`} className="flex min-w-0 items-center gap-2 text-pb-text hover:text-pb-accent-text">
            <Avatar name={person.display_name} src={person.avatar_url} size={28} /><span className="truncate">{person.display_name}</span>
        </Link>
    );
}

/** Finds a member by name and hands them back. */
export function MemberPicker({ title, hint, search, onPick, onClose }: {
    title: string; hint: string; search: (text: string) => Promise<Person[]>; onPick: (person: Person) => Promise<string | void>; onClose: () => void;
}) {
    const [text, setText] = useState('');
    const [people, setPeople] = useState<Person[]>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        let active = true;
        const timer = window.setTimeout(() => {
            void search(text.trim()).then(found => { if (active) setPeople(found); }, () => { if (active) setError('Members could not be loaded.'); });
        }, 250);
        return () => { active = false; window.clearTimeout(timer); };
    }, [text, search]);
    return (
        <Modal open onClose={onClose} title={title}>
            <p className="mb-3 text-sm text-pb-muted">{hint}</p>
            <input type="search" className="input min-h-11" aria-label="Search members" placeholder="Search by name" value={text} onChange={e => setText(e.target.value)} />
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
            <ul className="mt-3 divide-y divide-pb-border">
                {people?.map(person => (
                    <li key={person.id} className="flex items-center justify-between gap-3 py-2">
                        <PersonLink person={person} />
                        <Button size="sm" className="min-h-11" disabled={busy} aria-label={`Choose ${person.display_name}`} onClick={async () => {
                            setBusy(true); setError('');
                            const problem = await onPick(person);
                            if (problem) { setError(problem); setBusy(false); }
                        }}>Choose</Button>
                    </li>
                ))}
            </ul>
            {people?.length === 0 && <p className="mt-3 text-sm text-pb-muted">{text ? 'Nobody matches.' : 'Type a name.'}</p>}
        </Modal>
    );
}

function History({ children, empty }: { children: ReactNode; empty: boolean }) {
    return (
        <details className="text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center text-pb-accent-text">History</summary>
            {empty ? <p className="text-pb-muted">Nothing yet.</p> : <ul className="space-y-1.5 text-pb-muted">{children}</ul>}
        </details>
    );
}

function Badges() {
    const { lookups, failed } = useLookups();
    const [chosen, setChosen] = useState('');
    const [rows, setRows] = useState<BadgeRow[]>();
    const [error, setError] = useState('');
    const [picking, setPicking] = useState<{ id: string; name: string }>();
    const league = lookups?.leagues.find(l => l.id === chosen) ?? lookups?.leagues[0];
    const load = useCallback(async () => {
        const { data, error } = await supabase.from('trade_badges')
            .select(`id,group_id,trade_id,assigned_at,removed_at,holder:profiles!trade_badges_user_id_fkey(${PERSON}),assigner:profiles!trade_badges_assigned_by_fkey(display_name),remover:profiles!trade_badges_removed_by_fkey(display_name)`)
            .order('assigned_at', { ascending: false });
        if (error) return setError('Badges could not be loaded. Refresh to try again.');
        setRows(data as unknown as BadgeRow[]);
    }, []);
    useEffect(() => { void load(); }, [load]);

    const leagueId = league?.id;
    const search = useCallback(async (text: string) => (await searchDirectory({ query: text, league: leagueId, limit: 20 }))
        .map(row => ({ id: row.user_id, username: row.username, display_name: row.display_name, avatar_url: row.avatar_url })), [leagueId]);
    const close = useCallback(() => setPicking(undefined), []);

    if (failed) return <p role="alert" className="text-danger">Leagues and trades could not be loaded. Refresh to try again.</p>;
    const scope = league?.slug === 'esmg' ? 'esmg' : 'regional';
    const trades = lookups?.trades.filter(t => t.scope === 'all' || t.scope === scope) ?? [];
    const tradeName = (id: string) => lookups?.trades.find(t => t.id === id)?.name ?? '';
    const inLeague = rows?.filter(r => r.group_id === league?.id) ?? [];

    async function remove(row: BadgeRow) {
        if (!await askFirst({ title: `Remove the badge from ${row.holder.display_name}?`, text: `Nobody holds the ${tradeName(row.trade_id)} badge then. New requests open to everyone with that trade at once.`, action: 'Remove', danger: true })) return;
        setError('');
        const { error } = await supabase.rpc('remove_trade_badge', { p_badge: row.id });
        if (error) setError(sayError(error, 'The badge could not be removed. Please try again.'));
        await load();
    }
    return (
        <Card className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="text-xl">Trade badges</h2>
                    <p className="text-pb-muted">One holder per trade in each league. They see new requests first and can show a website.</p>
                </div>
                <select className="input min-h-11 w-auto" aria-label="League" value={league?.id ?? ''} onChange={e => setChosen(e.target.value)}>
                    {lookups?.leagues.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
            </div>
            {error && <p role="alert" className="text-danger">{error}</p>}
            {!rows || !lookups ? <p className="text-pb-muted">Loading badges…</p> : (
                <ul className="divide-y divide-pb-border">
                    {trades.map(trade => {
                        const current = inLeague.find(r => r.trade_id === trade.id && !r.removed_at);
                        return (
                            <li key={trade.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                                <span className="min-w-0 flex-1 gap-4 sm:grid sm:grid-cols-[1fr_1.4fr] sm:items-center">
                                <span className="block font-medium">{trade.name}</span>
                                {current ? (
                                    <span className="min-w-0"><PersonLink person={current.holder} />
                                        <span className="mt-0.5 block text-xs text-pb-muted">Since {day(current.assigned_at)}, by {by(current.assigner)}</span></span>
                                ) : <span className="text-pb-muted">No holder</span>}
                                </span>
                                <span className="flex gap-1 sm:w-52 sm:justify-end">
                                    <Button size="sm" variant="secondary" className="min-h-11" aria-label={`${current ? 'Change' : 'Choose'} the ${trade.name} holder`} onClick={() => setPicking(trade)}>{current ? 'Change' : 'Choose'}</Button>
                                    {current && <Button size="sm" variant="ghost" className="min-h-11" aria-label={`Remove the ${trade.name} badge`} onClick={() => void remove(current)}>Remove</Button>}
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
            <History empty={!inLeague.length}>
                {inLeague.map(r => (
                    <li key={r.id}><span className="text-pb-text">{tradeName(r.trade_id)}: {r.holder.display_name}</span>, given {day(r.assigned_at)} by {by(r.assigner)}
                        {r.removed_at && `, ended ${day(r.removed_at)}${r.remover ? ` by ${r.remover.display_name}` : ''}`}</li>
                ))}
            </History>
            {picking && league && (
                <MemberPicker title={`${picking.name}, ${league.name}`} hint={`Members of ${league.name} who offer services.`} search={search} onClose={close}
                    onPick={async person => {
                        const { error } = await supabase.rpc('set_trade_badge', { p_league: league.id, p_trade: picking.id, p_member: person.id });
                        if (error) return sayError(error, 'The badge could not be given. Please try again.');
                        close();
                        await load();
                    }} />
            )}
        </Card>
    );
}

function Verified() {
    const [rows, setRows] = useState<VerifiedRow[]>();
    const [error, setError] = useState('');
    const [picking, setPicking] = useState(false);
    const load = useCallback(async () => {
        const { data, error } = await supabase.from('member_verifications')
            .select(`id,verified_at,removed_at,member:profiles!member_verifications_user_id_fkey(${PERSON}),verifier:profiles!member_verifications_verified_by_fkey(display_name),remover:profiles!member_verifications_removed_by_fkey(display_name)`)
            .order('verified_at', { ascending: false });
        if (error) return setError('Verified members could not be loaded. Refresh to try again.');
        setRows(data as unknown as VerifiedRow[]);
    }, []);
    useEffect(() => { void load(); }, [load]);
    const search = useCallback(async (text: string): Promise<Person[]> => {
        if (!text) return [];
        const { data, error } = await supabase.rpc('search_users', { p_search_term: text });
        if (error) throw error;
        return data;
    }, []);
    const close = useCallback(() => setPicking(false), []);
    async function change(person: Person, verified: boolean) {
        const { error } = await supabase.rpc('set_member_verified', { p_member: person.id, p_verified: verified });
        if (error) return sayError(error, 'This could not be saved. Please try again.');
        await load();
    }
    const current = rows?.filter(r => !r.removed_at) ?? [];
    return (
        <Card className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="text-xl">Verified members</h2>
                    <p className="text-pb-muted">For people you have met and know to be real. Members cannot set this.</p>
                </div>
                <Button variant="secondary" className="min-h-11" onClick={() => setPicking(true)}>Verify a member</Button>
            </div>
            {error && <p role="alert" className="text-danger">{error}</p>}
            {!rows ? !error && <p className="text-pb-muted">Loading members…</p> : !current.length ? <p className="text-pb-muted">Nobody is verified yet.</p> : (
                <ul className="divide-y divide-pb-border">
                    {current.map(r => (
                        <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <span className="min-w-0"><PersonLink person={r.member} /><span className="mt-0.5 block text-xs text-pb-muted">Since {day(r.verified_at)}, by {by(r.verifier)}</span></span>
                            <Button size="sm" variant="ghost" className="min-h-11" aria-label={`Remove verification from ${r.member.display_name}`} onClick={async () => {
                                if (!await askFirst({ title: `Remove the verified mark from ${r.member.display_name}?`, text: 'You can give it back at any time.', action: 'Remove', danger: true })) return;
                                setError(await change(r.member, false) ?? '');
                            }}>Remove</Button>
                        </li>
                    ))}
                </ul>
            )}
            <History empty={!rows?.length}>
                {rows?.map(r => <li key={r.id}><span className="text-pb-text">{r.member.display_name}</span>, verified {day(r.verified_at)} by {by(r.verifier)}
                    {r.removed_at && `, ended ${day(r.removed_at)} by ${by(r.remover)}`}</li>)}
            </History>
            {picking && <MemberPicker title="Verify a member" hint="Any approved member." search={search} onClose={close}
                onPick={async person => { const problem = await change(person, true); if (!problem) close(); return problem; }} />}
        </Card>
    );
}
