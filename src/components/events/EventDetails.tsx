import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CalendarPlus, Edit2, MapPin, Trash2, Video } from 'lucide-react';
import type { EventWithDetails } from '../../types';
import type { RSVPStatus } from '../../types/database';
import { groupPath } from '@/lib/groupKind';
import { Avatar, Button, Modal, askFirst } from '@/ui';
import RSVPButton from './RSVPButton';
import AttendeeList from './AttendeeList';
import { downloadCalendarFile, eventState, eventTimes, safeMeetingUrl } from './eventTime';

interface EventDetailsProps {
    event: EventWithDetails | null;
    canManage: boolean;
    onClose: () => void;
    onRSVP: (status: RSVPStatus) => Promise<void>;
    onEdit: () => void;
    onDelete: () => Promise<void>;
}

export default function EventDetails({ event, canManage, onClose, onRSVP, onEdit, onDelete }: EventDetailsProps) {
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState('');
    if (!event) return null;

    const state = eventState(event);
    const times = eventTimes(event);
    const link = safeMeetingUrl(event.meeting_url);
    const counts = event.attendeeCount;

    const remove = async () => {
        if (!await askFirst({ title: `Delete “${event.title}”?`, text: 'Everyone’s answers go too.', action: 'Delete', danger: true })) return;
        setDeleting(true);
        setError('');
        try {
            await onDelete();
        } catch {
            setError('The event could not be deleted. Please try again.');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            title={event.title}
            footer={canManage ? <>
                <Button variant="ghost" className="hover:text-danger" disabled={deleting} onClick={() => void remove()}><Trash2 className="h-4 w-4" />{deleting ? 'Deleting…' : 'Delete'}</Button>
                <Button disabled={deleting} onClick={onEdit}><Edit2 className="h-4 w-4" />Edit event</Button>
            </> : undefined}
        >
            <div className="space-y-5 text-sm text-pb-text">
                {error && <p role="alert" className="text-danger">{error}</p>}
                <p className="text-pb-accent-text">
                    {event.group ? <Link className="underline" to={groupPath(event.group)}>{event.group.name}</Link> : 'Whole community'}
                    {state === 'live' && <span className="ml-3 inline-flex items-center gap-1.5 font-medium text-pb-text"><span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />Happening now</span>}
                    {state === 'past' && <span className="ml-2 text-pb-muted">This event has ended</span>}
                </p>

                <div className="flex gap-3">
                    <Calendar className="mt-0.5 h-5 w-5 flex-shrink-0 text-pb-muted" />
                    <div>
                        <p>{times.day}</p>
                        <p className="text-pb-muted">{times.hours}</p>
                        {state !== 'past' && (
                            <button type="button" onClick={() => downloadCalendarFile(event)} className="mt-1 inline-flex min-h-11 items-center gap-2 text-pb-accent-text underline">
                                <CalendarPlus className="h-4 w-4" />Add to my calendar
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex items-start gap-3">
                    {event.is_virtual ? <Video className="mt-0.5 h-5 w-5 flex-shrink-0 text-pb-muted" /> : <MapPin className="mt-0.5 h-5 w-5 flex-shrink-0 text-pb-muted" />}
                    {!event.is_virtual ? <p className="break-words">{event.location || 'Place to be announced'}</p>
                        : link && state !== 'past' ? <a className="btn-primary" href={link} target="_blank" rel="noopener noreferrer">Join online</a>
                            : <p>{state === 'past' ? 'Online event' : 'Online. The link will be added before it starts.'}</p>}
                </div>

                {event.description && <p className="whitespace-pre-wrap break-words">{event.description}</p>}

                {event.creator && (
                    <p className="flex items-center gap-2 text-pb-muted">
                        <Avatar name={event.creator.display_name} src={event.creator.avatar_url} size={28} />
                        Hosted by <Link className="text-pb-text underline" to={`/profile/${event.creator.username}`}>{event.creator.display_name}</Link>
                    </p>
                )}

                <div className="space-y-4 border-t border-pb-border pt-4">
                    {state !== 'past' && <RSVPButton currentStatus={event.userRSVP ?? null} onRSVP={onRSVP} attendeeCounts={counts} />}
                    <AttendeeList eventId={event.id} revision={`${event.userRSVP}-${counts?.going}-${counts?.maybe}-${counts?.not_going}`} />
                </div>
            </div>
        </Modal>
    );
}
