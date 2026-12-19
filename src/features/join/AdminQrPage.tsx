import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';
import { Button, Card } from '@/ui';
import { AdminPage, adminPost } from './shared';

export default function AdminQrPage() {
    return <AdminPage title="QR sources"><Sources /></AdminPage>;
}

type Source = Tables<'qr_sources'> & { applications: { status: string }[] };

function Sources() {
    const [rows, setRows] = useState<Source[]>([]);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [revision, reload] = useState(0);
    useEffect(() => {
        void supabase.from('qr_sources').select('*,applications(status)').order('created_at',{ ascending: false })
            .then(({ data, error }) => {
                if (error) setError('Could not load QR sources.');
                else setRows(data);
            });
    }, [revision]);

    return <>
        <form className="flex flex-wrap gap-3" onSubmit={async e => {
            e.preventDefault();
            const form = e.currentTarget;
            setBusy(true); setError('');
            try {
                await adminPost('qr', { label: new FormData(form).get('label') });
                form.reset(); reload(n => n + 1);
            } catch (e) { setError((e as Error).message); }
            finally { setBusy(false); }
        }}>
            <input name="label" aria-label="Source label" className="input min-w-0 flex-auto" required maxLength={80} placeholder="Source label, e.g. Miami business cards" />
            <Button type="submit" disabled={busy}>Create QR code</Button>
            <Button variant="secondary" onClick={() => reload(n => n + 1)}>Refresh counts</Button>
        </form>
        {error && <p role="alert">{error}</p>}
        {rows.map(row => <Code key={row.code} row={row} />)}
    </>;
}

function Code({ row }: { row: Source }) {
    const url = window.location.origin + '/join?src=' + row.code;
    const [png, setPng] = useState('');
    const [svg, setSvg] = useState('');
    useEffect(() => {
        void QRCode.toDataURL(url, { width: 1024 }).then(setPng);
        void QRCode.toString(url, { type: 'svg' }).then(text => setSvg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text)));
    }, [url]);
    return <Card className="flex flex-wrap items-center gap-5">
        {png && <img src={png} className="size-36" alt={`QR code for ${row.label}`} />}
        <div className="min-w-0 space-y-3 break-words">
            <h2 className="text-lg font-semibold">{row.label}</h2>
            <a className="break-all text-pb-accent-text" href={url}>{url}</a>
            <p>{row.applications.length} applications · {row.applications.filter(a => a.status === 'approved').length} approvals</p>
            <div className="flex flex-wrap gap-2">
                {png && <a download={row.code + '.png'} href={png} className="btn-secondary">PNG</a>}
                {svg && <a download={row.code + '.svg'} href={svg} className="btn-secondary">SVG</a>}
            </div>
        </div>
    </Card>;
}
