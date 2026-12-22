import { useMemo, useState } from 'react';
import { Calendar as BigCalendar, dateFnsLocalizer } from 'react-big-calendar';
import type { View } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import './calendar.css';
import type { CalendarEvent, EventWithDetails } from '../../types';
import { eventState } from '../events/eventTime';

const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales: { 'en-US': enUS } });
// Week and day views open on the working day, not at midnight.
const MORNING = new Date(1970, 0, 1, 7);
const VIEWS: View[] = ['month', 'week', 'day', 'agenda'];

interface CalendarViewProps {
    events: EventWithDetails[];
    onSelectEvent: (event: EventWithDetails) => void;
    /** Set for members who may add events: picks the time of a new one. */
    onSelectSlot?: (start: Date, end: Date) => void;
    onRangeChange: (range: { start: Date; end: Date }) => void;
}

export default function CalendarView({ events, onSelectEvent, onSelectSlot, onRangeChange }: CalendarViewProps) {
    // Seven columns are too narrow to read on a phone, so it starts with the list.
    const [view, setView] = useState<View>(() => window.matchMedia?.('(max-width: 640px)').matches ? 'agenda' : 'month');
    const [date, setDate] = useState(() => new Date());

    const rows = useMemo<CalendarEvent[]>(() => events.map(event => ({
        id: event.id, title: event.title, start: new Date(event.start_time), end: new Date(event.end_time), resource: event,
    })), [events]);

    return (
        <div className="pb-calendar card p-3 sm:p-4">
            <BigCalendar
                localizer={localizer}
                events={rows}
                style={{ height: view === 'agenda' ? 'auto' : 620 }}
                view={view}
                views={VIEWS}
                onView={setView}
                date={date}
                onNavigate={setDate}
                messages={{ agenda: 'List', noEventsInRange: 'No events in these weeks.', previous: 'Back' }}
                popup
                scrollToTime={MORNING}
                selectable={Boolean(onSelectSlot)}
                onSelectSlot={({ start, end, action }) => {
                    if (!onSelectSlot || action === 'doubleClick') return;
                    // A day in the month view has no time: suggest the evening.
                    if (view === 'month') {
                        const evening = new Date(start);
                        evening.setHours(18, 0, 0, 0);
                        onSelectSlot(evening, new Date(evening.getTime() + 60 * 60 * 1000));
                    } else {
                        onSelectSlot(start, end);
                    }
                }}
                onSelectEvent={event => onSelectEvent(event.resource)}
                onRangeChange={range => {
                    const start = Array.isArray(range) ? range[0] : range.start;
                    const end = new Date(Array.isArray(range) ? range[range.length - 1] : range.end);
                    end.setHours(23, 59, 59, 999);
                    onRangeChange({ start, end });
                }}
                eventPropGetter={({ resource }) => view === 'agenda' ? {} : {
                    className: [resource.userRSVP === 'going' && 'pb-event-going', eventState(resource) === 'past' && 'pb-event-past'].filter(Boolean).join(' '),
                }}
                components={{
                    agenda: {
                        event: ({ event }) => (
                            <button type="button" className="min-h-11 w-full text-left font-medium text-pb-accent-text" onClick={() => onSelectEvent(event.resource)}>{event.title}</button>
                        ),
                    },
                }}
            />
        </div>
    );
}
