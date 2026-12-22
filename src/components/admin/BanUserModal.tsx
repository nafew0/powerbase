import { useState } from 'react';
import { Button, Chip, Modal } from '../../ui';
import { BAN_DURATIONS, banUser } from '../../services';
import type { Profile } from '../../types/database';

interface BanUserModalProps {
    user: Profile;
    adminUserId: string;
    onClose: () => void;
    onBanned: () => void;
}

export default function BanUserModal({
    user,
    adminUserId,
    onClose,
    onBanned,
}: BanUserModalProps) {
    const [reason, setReason] = useState('');
    const [duration, setDuration] = useState<string | null>('1 day');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleBan = async () => {
        setLoading(true);
        setError(null);

        try {
            await banUser(user.id, adminUserId, reason || undefined, duration);
            onBanned();
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'That was not saved. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal open onClose={onClose} title={`Remove ${user.display_name}?`} footer={<>
            <Button variant="secondary" className="min-h-11" onClick={onClose}>Cancel</Button>
            <Button variant="danger" className="min-h-11" disabled={loading} onClick={() => void handleBan()}>{loading ? 'Saving…' : duration ? 'Suspend' : 'Remove'}</Button>
        </>}>
            <div className="space-y-5 text-sm">
                <fieldset>
                    <legend className="mb-2 font-medium">For how long?</legend>
                    <div className="flex flex-wrap gap-2">
                        {BAN_DURATIONS.map(({ label, value }) => (
                            <Chip key={label} className="min-h-11" selected={duration === value} onClick={() => setDuration(value)}>{value ? label.toLowerCase() : 'For good'}</Chip>
                        ))}
                    </div>
                </fieldset>
                <label className="block">Reason
                    <textarea className="input mt-2" rows={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="They see this when they sign in" />
                </label>
                <p className="text-pb-muted">They cannot open PowerBase {duration ? 'until then' : 'anymore'}. Their posts stay. You can undo this here.</p>
                {error && <p role="alert" className="text-danger">{error}</p>}
            </div>
        </Modal>
    );
}
