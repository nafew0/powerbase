import { useCallback, useEffect, useId, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import type { Tables } from '@/types';
import { Button, Modal } from '@/ui';
import { getMyReports, reportPoints } from './api';
import { easternDate } from './format';

interface PointsReportDialogProps {
    open: boolean;
    onClose: () => void;
}

const MIN = 10;
const MAX = 1000;

/** "Points look wrong": a member asks an admin to check, and finds earlier answers. Opened from the Me page. */
export function PointsReportDialog({ open, onClose }: PointsReportDialogProps) {
    const id = useId();
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(false);
    const { user } = useAuth();
    const userId = user?.id;
    const [reports, setReports] = useState<Tables<'point_reports'>[]>([]);

    useEffect(() => {
        if (!open || !userId) return;
        let active = true;
        // Earlier reports are extra: without them the form still works.
        getMyReports(userId).then(rows => { if (active) setReports(rows); }, () => undefined);
        return () => { active = false; };
    }, [open, userId, sent]);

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
            {reports.length > 0 && (
                <section className="mt-6 border-t border-pb-border pt-4 text-sm">
                    <h3 className="eyebrow">Your reports</h3>
                    <ul className="mt-3 space-y-4">
                        {reports.map(report => (
                            <li key={report.id} className="space-y-2">
                                <p className="break-words text-pb-text">{report.message}</p>
                                {report.answer ? (
                                    <p className="break-words border-l-2 border-pb-accent pl-3 text-pb-text">
                                        <span className="block text-xs text-pb-muted">Answer, {easternDate(report.answered_at!)}</span>{report.answer}
                                    </p>
                                ) : <p className="text-xs text-pb-muted">Sent {easternDate(report.created_at)}. Waiting for an answer.</p>}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </Modal>
    );
}

export default PointsReportDialog;
