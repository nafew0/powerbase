import { useEffect, useState } from 'react';
import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';
import { Button, Card, EmptyState, Skeleton, askFirst } from '@/ui';
import { AdminPage, adminPost, useChoices, LeaguePicker } from './shared';

export default function AdminInvitesPage() {
    return <AdminPage title="Email invitations"><Invites /></AdminPage>;
}

function Invites() {
    const { choices, error } = useChoices();
    const [rows, setRows] = useState<Tables<'invites'>[]>();
    const [ids, setIds] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [revision, reload] = useState(0);
    useEffect(() => {
        void supabase.from('invites').select('*').order('sent_at', { ascending: false }).then(({ data, error }) => {
            if (error) setNotice('Could not load invitations.');
            else setRows(data);
        });
    }, [revision]);

    async function change(action: 'send' | 'resend' | 'revoke', body: object, form?: HTMLFormElement) {
        if (action === 'revoke' && !await askFirst({ title: 'Take back this invitation?', text: 'The link in the email stops working.', action: 'Take back', danger: true })) return;
        setBusy(true); setNotice('');
        try {
            const { sent } = await adminPost(action === 'revoke' ? 'invites/revoke' : 'invites', body);
            setNotice(action === 'revoke' ? 'Invitation taken back.' : sent ? 'Invitation sent.' : 'Invitation saved. Email failed. Use Resend to try again.');
            if (form) { form.reset(); setIds([]); }
            reload(n => n + 1);
        } catch (e) { setNotice((e as Error).message); }
        finally { setBusy(false); }
    }

    return <>
        <Card>
            <form className="space-y-4" onSubmit={e => {
                e.preventDefault();
                const form = e.currentTarget;
                const data = new FormData(form);
                void change('send', { name: data.get('name'), email: data.get('email'), leagues: ids }, form);
            }}>
                <p className="text-pb-muted">Invited people skip the queue, and their full profile is open from the first day. An invitation works for 14 days.</p>
                <h2 className="sr-only">New invitation</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label>Full name<input name="name" maxLength={80} required className="input mt-2 w-full" /></label>
                    <label>Email address<input name="email" type="email" required className="input mt-2 w-full" /></label>
                </div>
                {choices && <fieldset><legend className="mb-2">Leagues</legend><LeaguePicker choices={choices} ids={ids} change={setIds} /></fieldset>}
                <Button className="min-h-11" disabled={!ids.length || busy} type="submit">Send invitation</Button>
            </form>
        </Card>
        {!rows && !notice && <div role="status" aria-label="Loading invitations"><Skeleton className="h-24 w-full" rounded="rounded-2xl" /></div>}
        {rows?.length === 0 && <EmptyState title="Nobody is invited yet." />}
        {(notice || error) && <p role="status">{notice || error}</p>}
        {rows?.map(row => {
            const state = row.accepted_at ? 'Accepted' : row.revoked_at ? 'Taken back' :
                Date.parse(row.expires_at) <= Date.now() ? 'Expired' : 'Open';
            return <Card key={row.id} className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 break-words">
                    <h2 className="font-sans text-base font-semibold">{row.name}</h2>
                    <p className="break-all">{row.email}</p>
                    <p className="text-pb-muted"><span className={state === 'Open' ? 'text-pb-text' : ''}>{state}</span> · {choices?.leagues.filter(g => row.league_ids.includes(g.id)).map(g => g.name).join(', ')}
                        {state === 'Open' && ' · Expires ' + new Date(row.expires_at).toLocaleDateString()}</p>
                </div>
                {!row.accepted_at && !row.revoked_at && <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" className="min-h-11" disabled={busy} aria-label={`Resend the invitation to ${row.name}`} onClick={() => void change('resend', { id: row.id })}>Resend</Button>
                    <Button variant="ghost" className="min-h-11" disabled={busy} aria-label={`Take back the invitation to ${row.name}`} onClick={() => void change('revoke', { id: row.id })}>Take back</Button>
                </div>}
            </Card>;
        })}
    </>;
}
