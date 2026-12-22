import { useEffect, useId, useState } from 'react';
import { format } from 'date-fns';
import type { EventWithDetails } from '../../types';
import { groupKind } from '@/lib/groupKind';
import type { GroupWithDetails } from '../../services/group';
import { Button, Modal } from '@/ui';
import { safeMeetingUrl, zoneName } from './eventTime';

export interface EventFormData {
    title: string;
    description: string | null;
    start_time: string;
    end_time: string;
    location: string | null;
    meeting_url: string | null;
    is_virtual: boolean;
    group_id: string | null;
}

interface EventFormProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: EventFormData) => Promise<void>;
    /** The event being edited; leave out for a new one. */
    event?: EventWithDetails | null;
    /** Times and group a new event starts with. */
    defaults?: { start: Date; end: Date; groupId?: string };
    /** Leagues and classrooms this member may add events to. */
    groups: GroupWithDetails[];
    canAddCommunity: boolean;
}

const LOCAL = "yyyy-MM-dd'T'HH:mm";

export default function EventForm({ isOpen, onClose, onSubmit, event, defaults, groups, canAddCommunity }: EventFormProps) {
    const formId = useId();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [start, setStart] = useState('');
    const [end, setEnd] = useState('');
    const [online, setOnline] = useState(true);
    const [location, setLocation] = useState('');
    const [link, setLink] = useState('');
    const [groupId, setGroupId] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        const from = event ? new Date(event.start_time) : defaults?.start;
        const to = event ? new Date(event.end_time) : defaults?.end;
        setTitle(event?.title ?? '');
        setDescription(event?.description ?? '');
        setStart(from ? format(from, LOCAL) : '');
        setEnd(to ? format(to, LOCAL) : '');
        setOnline(event ? event.is_virtual : true);
        setLocation(event?.location ?? '');
        setLink(event?.meeting_url ?? '');
        setGroupId(event ? event.group_id ?? '' : defaults?.groupId ?? '');
        setError('');
        // Filled once per opening, so a background refresh cannot undo typing.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, event?.id]);

    const chosen = groupId || (canAddCommunity ? '' : groups[0]?.id ?? '');

    function changeStart(value: string) {
        const length = new Date(end).getTime() - new Date(start).getTime();
        if (value && length > 0) setEnd(format(new Date(new Date(value).getTime() + length), LOCAL));
        setStart(value);
    }

    async function save() {
        if (!(new Date(end) > new Date(start))) return setError('The end must be after the start.');
        if (online && link.trim() && !safeMeetingUrl(link.trim())) return setError('The meeting link must start with https:// or http://.');
        setSaving(true);
        setError('');
        try {
            await onSubmit({
                title: title.trim(),
                description: description.trim() || null,
                start_time: new Date(start).toISOString(),
                end_time: new Date(end).toISOString(),
                is_virtual: online,
                location: online ? null : location.trim() || null,
                meeting_url: online ? link.trim() || null : null,
                group_id: chosen || null,
            });
            onClose();
        } catch {
            setError('The event could not be saved. Please try again.');
        } finally {
            setSaving(false);
        }
    }

    const kinds = [
        { label: 'Leagues', rows: groups.filter(group => groupKind(group) === 'league') },
        { label: 'Classrooms', rows: groups.filter(group => groupKind(group) === 'classroom') },
    ];
    const field = 'block text-sm text-pb-muted';

    return (
        <Modal
            open={isOpen}
            onClose={() => { if (!saving) onClose(); }}
            title={event ? 'Edit event' : 'New event'}
            size="lg"
            footer={<>
                <Button variant="ghost" disabled={saving} onClick={onClose}>Cancel</Button>
                <Button type="submit" form={formId} disabled={saving}>{saving ? 'Saving…' : event ? 'Save changes' : 'Create event'}</Button>
            </>}
        >
            <form id={formId} className="space-y-4" onSubmit={submit => { submit.preventDefault(); void save(); }}>
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                <label className={field}>Title
                    <input className="input mt-1" value={title} onChange={e => setTitle(e.target.value)} required minLength={2} maxLength={200} placeholder="e.g. Monday live class" />
                </label>
                <label className={field}>Who is it for?
                    <select className="input mt-1" value={chosen} onChange={e => setGroupId(e.target.value)}>
                        {canAddCommunity && <option value="">Whole community</option>}
                        {kinds.map(kind => kind.rows.length > 0 && (
                            <optgroup key={kind.label} label={kind.label}>
                                {kind.rows.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
                            </optgroup>
                        ))}
                    </select>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className={field}>Starts
                        <input className="input mt-1" type="datetime-local" required value={start} onChange={e => changeStart(e.target.value)} />
                    </label>
                    <label className={field}>Ends
                        <input className="input mt-1" type="datetime-local" required value={end} min={start} onChange={e => setEnd(e.target.value)} />
                    </label>
                </div>
                {start && <p className="text-xs text-pb-muted">Your time zone ({zoneName(new Date(start))}). Members see it in theirs.</p>}
                <div className="flex gap-2" role="group" aria-label="Where">
                    {[{ value: true, label: 'Online' }, { value: false, label: 'In person' }].map(option => (
                        <button key={option.label} type="button" aria-pressed={online === option.value} onClick={() => setOnline(option.value)}
                            className={`min-h-11 flex-1 rounded-xl border px-3 text-sm transition-colors ${online === option.value ? 'border-pb-accent bg-pb-accent/15 text-pb-accent-text' : 'border-pb-border text-pb-muted hover:text-pb-text'}`}>
                            {option.label}
                        </button>
                    ))}
                </div>
                {online ? (
                    <label className={field}>Meeting link (you can add it later)
                        <input className="input mt-1" type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://zoom.us/j/…" />
                    </label>
                ) : (
                    <label className={field}>Place
                        <input className="input mt-1" value={location} onChange={e => setLocation(e.target.value)} maxLength={300} placeholder="Address or venue" />
                    </label>
                )}
                <label className={field}>Details
                    <textarea className="input mt-1" rows={4} value={description} onChange={e => setDescription(e.target.value)} maxLength={5000} placeholder="What to expect and what to bring" />
                </label>
            </form>
        </Modal>
    );
}
