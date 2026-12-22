import { useCallback, useId, useState } from 'react';
import { supabase } from '@/services/supabase';
import { Button, Modal } from '@/ui';
import { deleteAccount } from './account';

/** What happens, in the same words in Settings and on /delete-account. */
export function DeletionFacts() {
    return (
        <div className="space-y-3 text-sm text-pb-text">
            <div>
                <p className="font-semibold">Deleted at once, for good</p>
                <p className="text-pb-muted">Your profile, listing, photos and contact details, your points and badges, your requests, your saved contacts and notes, and your chats. A chat also disappears for the other person.</p>
            </div>
            <div>
                <p className="font-semibold">Stays, without your name</p>
                <p className="text-pb-muted">The text of your posts and comments, shown as “Former member”. Delete a post first if you want it gone too.</p>
            </div>
            <p className="text-pb-muted">If an admin removed you, we keep a scrambled form of your email address with the reason, so the admins notice a new application.</p>
        </div>
    );
}

/** The last step in both places: type DELETE. */
export function DeleteAccountDialog({ open, onClose, token, onDeleted }: { open: boolean; onClose: () => void; token?: string; onDeleted: () => void }) {
    const form = useId();
    const [typed, setTyped] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const close = useCallback(() => { setTyped(''); setError(''); onClose(); }, [onClose]);
    async function remove() {
        setBusy(true);
        setError('');
        try {
            const access = token ?? (await supabase.auth.getSession()).data.session?.access_token;
            if (!access) throw new Error('Please sign in again.');
            await deleteAccount(access);
            onDeleted();
        } catch (e) { setError((e as Error).message); setBusy(false); }
    }
    return (
        <Modal open={open} onClose={close} title="Delete your account?" footer={<>
            <Button variant="secondary" onClick={close}>Keep my account</Button>
            <Button type="submit" form={form} variant="danger" disabled={busy || typed.trim() !== 'DELETE'}>{busy ? 'Deleting…' : 'Delete for good'}</Button>
        </>}>
            <form id={form} className="space-y-4 text-sm text-pb-text" onSubmit={event => { event.preventDefault(); void remove(); }}>
                <DeletionFacts />
                <label className="block">Type DELETE to confirm
                    <input className="input mt-2 w-full" value={typed} onChange={event => setTyped(event.target.value)} autoComplete="off" autoCapitalize="characters" />
                </label>
                {error && <p role="alert" className="text-danger">{error}</p>}
            </form>
        </Modal>
    );
}
