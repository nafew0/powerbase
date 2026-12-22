import { useEffect, useState } from 'react';
import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';
import { Avatar, Button, Card, EmptyState, Skeleton, askFirst } from '@/ui';
import { AdminPage, adminPost, useChoices } from './shared';

export default function AdminApplicationsPage() {
    return <AdminPage title="Applications"><Queue /></AdminPage>;
}

function Queue() {
    const { choices, error } = useChoices();
    const [rows, setRows] = useState<Tables<'applications'>[]>();
    const [sources, setSources] = useState<Record<string,string>>({});
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        async function load() {
            const [queue, qr] = await Promise.all([
                supabase.from('applications').select('*').eq('status','pending').order('submitted_at'),
                supabase.from('qr_sources').select('label,code'),
            ]);
            if (queue.error || qr.error) return setNotice('Could not load applications. Refresh to try again.');
            setRows(queue.data);
            setSources(Object.fromEntries(qr.data.map(s => [s.code,s.label])));
        }
        void load();
    }, []);

    async function review(row: Tables<'applications'>, approve: boolean, reason: string) {
        if (!await askFirst(approve ? { title: `Approve ${row.name}?`, text: 'They get an email and can use PowerBase at once.', action: 'Approve' }
            : { title: `Decline ${row.name}?`, text: reason.trim() ? 'They get an email with your reason.' : 'They get an email without a reason. You can still write one first.', action: 'Decline', danger: true })) return;
        setBusy(true);
        try {
            const { sent } = await adminPost('join/review', { userId: row.user_id, approve, reason });
            setRows(list => list?.filter(r => r.user_id !== row.user_id));
            setNotice(`${row.name} ${approve ? 'approved' : 'declined'}. ${sent ? 'Email sent.' : 'Decision saved, but email delivery failed.'}`);
        } catch (e) { setNotice((e as Error).message); }
        finally { setBusy(false); }
    }

    return <>
        {(notice || error) && <p role="status">{notice || error}</p>}
        {!rows && !notice && <div className="space-y-3" role="status" aria-label="Loading applications">{[0, 1].map(n => <Skeleton key={n} className="h-64 w-full" rounded="rounded-2xl" />)}</div>}
        {rows?.length === 0 && <EmptyState title="Nobody is waiting. New applications appear here." />}
        {rows?.map(row => <Card key={row.user_id} className="space-y-4 break-words">
            <div className="flex items-center gap-3">
                <Avatar name={row.name} src={row.avatar_url} size={48} />
                <div className="min-w-0">
                    <h2 className="font-sans text-lg font-semibold">{row.name}</h2>
                    <p className="text-pb-muted">{row.email} · {new Date(row.submitted_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
                </div>
            </div>
            <dl className="grid gap-2 sm:grid-cols-[10rem_1fr]">
                <dt className="text-pb-muted">Wants to</dt><dd>{row.intent === 'both' ? 'Find and offer services' : row.intent === 'offer' ? 'Offer services' : 'Find services'}</dd>
                <dt className="text-pb-muted">Leagues</dt><dd>{choices?.leagues.filter(g => row.league_ids.includes(g.id)).map(g => g.name).join(', ')}</dd>
                {row.trade_id && <>
                    <dt className="text-pb-muted">Trade and area</dt>
                    <dd>{choices?.trades.find(t => t.id === row.trade_id)?.name} · {choices?.markets.find(m => m.id === row.market_id)?.name}</dd>
                </>}
                <dt className="text-pb-muted">Adds value by</dt><dd>{row.contribution}</dd>
                <dt className="text-pb-muted">Heard about us</dt><dd>{row.heard_from}</dd>
                <dt className="text-pb-muted">QR code</dt><dd>{row.source_code ? sources[row.source_code] || row.source_code : 'None'}</dd>
            </dl>
            <form className="flex flex-wrap gap-2" onSubmit={e => {
                e.preventDefault();
                const submitter = (e.nativeEvent as SubmitEvent).submitter;
                if (submitter) void review(row, submitter.getAttribute('value') === 'approve', String(new FormData(e.currentTarget).get('reason')));
            }}>
                <input name="reason" className="input min-w-0 flex-auto" aria-label={`Reason for ${row.name}`} placeholder="Reason, sent to them (optional)" maxLength={500} />
                <Button type="submit" className="min-h-11" value="approve" disabled={busy || !choices}>Approve</Button>
                <Button type="submit" className="min-h-11" value="decline" variant="secondary" disabled={busy || !choices}>Decline</Button>
            </form>
        </Card>)}
    </>;
}
