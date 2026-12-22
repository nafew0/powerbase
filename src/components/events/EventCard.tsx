import { Clock, MapPin, Users, Video } from 'lucide-react';
import { format } from 'date-fns';
import type { EventWithDetails } from '../../types';
import { eventState, eventTimes } from './eventTime';

const ANSWER = { going: 'You are going', maybe: 'You said maybe', not_going: "You can't go" } as const;

/** A row in the upcoming list: date, title, time and place. Opens the event. */
export default function EventCard({ event, onClick }: { event: EventWithDetails; onClick: () => void }) {
    const start = new Date(event.start_time);
    const going = event.attendeeCount?.going ?? 0;
    const live = eventState(event) === 'live';

    return (
        <button type="button" onClick={onClick} className="card-hover flex w-full items-start gap-3 p-3 text-left">
            <span className="flex w-12 flex-shrink-0 flex-col items-center rounded-xl border border-pb-border bg-pb-raised py-1.5">
                <span className="font-narrow text-xs font-semibold uppercase tracking-button text-pb-accent-text">{format(start, 'MMM')}</span>
                <span className="num text-lg font-semibold leading-tight text-pb-text">{format(start, 'd')}</span>
            </span>
            <span className="min-w-0 flex-1 space-y-1 text-xs text-pb-muted">
                <span className="line-clamp-2 text-sm font-medium text-pb-text">{event.title}</span>
                {live && <span className="flex items-center gap-1.5 font-medium text-pb-text"><span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />Happening now</span>}
                <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 flex-shrink-0" />{format(start, 'EEE')}, {eventTimes(event).hours}</span>
                {(event.is_virtual || event.location) && (
                    <span className="flex items-center gap-1.5">
                        {event.is_virtual ? <Video className="h-3.5 w-3.5 flex-shrink-0" /> : <MapPin className="h-3.5 w-3.5 flex-shrink-0" />}
                        <span className="truncate">{event.is_virtual ? 'Online' : event.location}</span>
                    </span>
                )}
                <span className="block truncate text-pb-accent-text">{event.group?.name ?? 'Whole community'}</span>
                {(going > 0 || event.userRSVP) && (
                    <span className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 flex-shrink-0" />
                        {[going > 0 && `${going} going`, event.userRSVP && ANSWER[event.userRSVP]].filter(Boolean).join(' · ')}
                    </span>
                )}
            </span>
        </button>
    );
}
