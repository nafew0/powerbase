import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';
import { Button, Card, askFirst } from '@/ui';

type League = Pick<Tables<'groups'>, 'id' | 'name' | 'slug'>;
type Entry = { id: string; name: string };
type Choice = Pick<League, 'id' | 'name'>;
const scopes = [
    { id: 'regional', name: 'Regional trades' },
    { id: 'esmg', name: 'ESMG subjects' },
    { id: 'all', name: 'All leagues' },
];

function LookupEditor({ table, choices, rows, reload }: {
    table: 'trades' | 'markets';
    choices: Choice[];
    rows: (Tables<'trades'> | Tables<'markets'>)[];
    reload: () => Promise<void>;
}) {
    const [selection, select] = useState('');
    const [editing, edit] = useState<Entry>();
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const group = selection || choices[0]?.id;
    const visible = rows.filter(row => ('scope' in row ? row.scope : row.group_id) === group);
    const label = table === 'markets' ? 'Market' : 'Trade';

    function begin(row?: Entry) {
        edit(row);
        setName(row?.name ?? '');
        setError('');
    }

    async function save(remove?: Entry) {
        if (remove && !await askFirst({ title: `Remove ${remove.name}?`, text: 'Members can no longer choose it.', action: 'Remove', danger: true })) return;
        setBusy(true);
        setError('');
        try {
            const trimmed = name.trim();
            const query = remove ? supabase.from(table).delete().eq('id', remove.id)
                : editing ? supabase.from(table).update({ name: trimmed }).eq('id', editing.id)
                : table === 'markets' ? supabase.from('markets').insert({ group_id: group, name: trimmed })
                : supabase.from('trades').insert({ scope: group, name: trimmed });
            const { error } = await query.select('id').single();
            if (error) {
                setError(error.code === '23505' ? 'That name is already in the list.' : 'Could not save this change. Please try again.');
                return;
            }
            begin();
            await reload();
        } finally {
            setBusy(false);
        }
    }

    return (
        <Card className="min-w-0 space-y-4">
            <h2 className="font-display text-2xl">{table === 'markets' ? 'Markets' : 'Trades'}</h2>
            <select aria-label={table === 'markets' ? 'League' : 'Trade list'} className="input w-full"
                disabled={busy} value={group} onChange={e => { select(e.target.value); begin(); }}>
                {choices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <form onSubmit={e => { e.preventDefault(); void save(); }} className="flex flex-wrap gap-2">
                <input className="input min-w-0 basis-full sm:flex-1" required maxLength={80} disabled={busy}
                    aria-label={label + ' name'} placeholder={label + ' name'} value={name}
                    onChange={e => setName(e.target.value)} />
                <Button type="submit" disabled={busy || !group || !name.trim()}>{editing ? 'Save' : 'Add'}</Button>
                {editing && <Button variant="ghost" disabled={busy} onClick={() => begin()}>Cancel</Button>}
            </form>
            {error && <p role="alert" className="text-danger">{error}</p>}
            {!visible.length && <p className="text-pb-muted">No entries yet.</p>}
            <ul className="divide-y divide-pb-border">
                {visible.map(row => (
                    <li key={row.id} className="flex flex-wrap items-center gap-1 py-1">
                        <span className="mr-auto break-words max-w-full">{row.name}</span>
                        <Button size="sm" variant="ghost" className="min-h-11" disabled={busy}
                            aria-label={`Edit ${row.name}`} onClick={() => begin(row)}>Edit</Button>
                        <Button size="sm" variant="ghost" className="min-h-11" disabled={busy}
                            aria-label={`Remove ${row.name}`} onClick={() => void save(row)}>Remove</Button>
                    </li>
                ))}
            </ul>
        </Card>
    );
}

export default function AdminLeaguesPage() {
    const [data, setData] = useState<{ leagues: League[]; trades: Tables<'trades'>[]; markets: Tables<'markets'>[] }>();
    const [failed, setFailed] = useState(false);
    const reload = useCallback(async () => {
        const [leagues, trades, markets] = await Promise.all([
            supabase.from('groups').select('id,name,slug').eq('kind', 'league').order('name'),
            supabase.from('trades').select('*').order('name'),
            supabase.from('markets').select('*').order('name'),
        ]);
        if (leagues.error || trades.error || markets.error) return setFailed(true);
        setFailed(false);
        setData({ leagues: leagues.data, trades: trades.data, markets: markets.data });
    }, []);
    useEffect(() => { void reload(); }, [reload]);

    return (
        <div className="space-y-6 text-pb-text">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl md:text-4xl">Leagues, trades and markets</h1>
                <Link className="btn-secondary" to="/leagues">Manage leagues</Link>
            </div>
            {failed ? <Button onClick={reload}>Retry loading lists</Button> : !data ? <p>Loading lists…</p> : (
                <>
                    <nav aria-label="League settings" className="flex flex-wrap gap-4">
                        {data.leagues.map(g => <Link className="btn-secondary" key={g.id} to={`/leagues/${g.slug}/settings`}>{g.name} settings</Link>)}
                    </nav>
                    <div className="grid gap-6 xl:grid-cols-2">
                        <LookupEditor table="trades" choices={scopes} rows={data.trades} reload={reload} />
                        <LookupEditor table="markets" choices={data.leagues} rows={data.markets} reload={reload} />
                    </div>
                </>
            )}
        </div>
    );
}
