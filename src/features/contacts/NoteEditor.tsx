import { useId, useState } from 'react';
import { Lock } from 'lucide-react';
import { Button } from '@/ui';
import { saveContact } from '../profile-business/business';

/** The private note on a saved contact. The database lets only its owner read it. */
export default function NoteEditor({ userId, name, note, onSaved }: { userId: string; name: string; note: string | null; onSaved: (note: string | null) => void }) {
    const id = useId();
    const [text, setText] = useState(note ?? '');
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState<{ error?: boolean; text: string }>();
    const changed = text.trim() !== (note ?? '');
    return (
        <form className="space-y-2" onSubmit={async event => {
            event.preventDefault();
            setBusy(true); setStatus(undefined);
            try {
                await saveContact(userId, text);
                onSaved(text.trim() || null);
                setStatus({ text: 'Note saved.' });
            } catch (e) {
                setStatus({ error: true, text: (e as Error).message });
            } finally {
                setBusy(false);
            }
        }}>
            <label htmlFor={id} className="flex items-center gap-1.5 text-xs text-pb-muted">
                <Lock className="h-3.5 w-3.5" />Private note about {name}. Only you can see it.
            </label>
            <textarea id={id} className="input resize-y" rows={2} maxLength={1000} placeholder="How you met, what to ask next…"
                value={text} onChange={e => { setText(e.target.value); setStatus(undefined); }} />
            <div className="flex min-h-9 items-center justify-between gap-2">
                <span role="status" className={`text-xs ${status?.error ? 'text-danger' : 'text-pb-muted'}`}>{status?.text}</span>
                {changed && <Button type="submit" size="sm" className="min-h-9" disabled={busy}>{busy ? 'Saving…' : 'Save note'}</Button>}
            </div>
        </form>
    );
}
