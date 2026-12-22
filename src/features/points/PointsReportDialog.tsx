import { useCallback, useId, useState } from 'react';
import { Button, Modal } from '@/ui';
import { reportPoints } from './api';

interface PointsReportDialogProps {
    open: boolean;
    onClose: () => void;
}

const MIN = 10;
const MAX = 1000;

/** "Points look wrong": a member asks an admin to check. P6 opens it from the Me page. */
export function PointsReportDialog({ open, onClose }: PointsReportDialogProps) {
    const id = useId();
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(false);

    // Modal moves the focus whenever this changes, so it must stay the same.
    const close = useCallback(() => {
        setSent(false);
        setError('');
        onClose();
    }, [onClose]);

    async function send() {
        setBusy(true);
        setError('');
        try {
            await reportPoints(message);
            setMessage('');
            setSent(true);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <Modal
            open={open}
            onClose={close}
            title="Points look wrong"
            footer={sent ? <Button onClick={close}>Done</Button> : <>
                <Button variant="secondary" onClick={close}>Cancel</Button>
                <Button type="submit" form={id} disabled={busy || message.trim().length < MIN}>{busy ? 'Sending…' : 'Send'}</Button>
            </>}
        >
            {sent ? (
                <p role="status" className="text-sm text-pb-text">Sent. An admin will check, and the answer comes to your notifications.</p>
            ) : (
                <form id={id} className="space-y-3 text-sm" onSubmit={e => { e.preventDefault(); void send(); }}>
                    <label htmlFor={`${id}-message`} className="block text-pb-text">What is missing or wrong?</label>
                    <textarea
                        id={`${id}-message`}
                        className="input min-h-28 w-full"
                        value={message}
                        onChange={e => setMessage(e.target.value)}
                        maxLength={MAX}
                        placeholder="My comment on Tuesday evening is not in the list."
                        aria-describedby={`${id}-help`}
                    />
                    <p id={`${id}-help`} className="text-pb-muted">
                        Comments need 20 characters and count on other members’ posts. Ten comments and three posts count each day, Eastern Time.
                    </p>
                    {error && <p role="alert" className="text-danger">{error}</p>}
                </form>
            )}
        </Modal>
    );
}

export default PointsReportDialog;
