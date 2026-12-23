import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDays, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns';
import { Plus } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { useAuth } from '@/contexts/AuthContext';
import { CalendarView } from '@/components/calendar';
import { EventCard, EventDetails, EventForm, type EventFormData } from '@/components/events';
import { createEvent, deleteEvent, getEventsInRange, getUpcomingEvents, rsvpToEvent, updateEvent } from '@/services';
import { getLinkedEvent } from '@/services/event';
import { getGroups, type GroupWithDetails } from '@/services/group';
import { groupKind } from '@/lib/groupKind';
import type { EventWithDetails } from '@/types';
import type { RSVPStatus } from '@/types/database';
import { Button } from '@/ui';

function nextHour() {
    const start = new Date();
    start.setHours(start.getHours() + 1, 0, 0, 0);
    return { start, end: new Date(start.getTime() + 60 * 60 * 1000) };
}

export default function Calendar() {
    const { user, isPlatformAdmin } = useAuth();
    const userId = user?.id;
    const [params, setParams] = useSearchParams();
    // A classroom or league links here with its own filter.
    const groupId = params.get('group') || undefined;
    const [events, setEvents] = useState<EventWithDetails[]>([]);
    const [upcoming, setUpcoming] = useState<EventWithDetails[]>();
    const [failed, setFailed] = useState(false);
    const [groups, setGroups] = useState<GroupWithDetails[]>([]);
    const [selectedId, setSelectedId] = useState<string>();
    // An alert opens one event: /calendar?event=<id>, also outside this month.
    const linkedId = params.get('event') ?? undefined;
    const [linked, setLinked] = useState<EventWithDetails | null>();
    const [form, setForm] = useState<{ event?: EventWithDetails; defaults?: { start: Date; end: Date; groupId?: string } }>();
    const request = useRef(0);
    const [range, setRange] = useState(() => {
        const now = new Date();
        // The month grid also shows days of the weeks around it, and the list the next 30 days.
        const gridEnd = endOfWeek(endOfMonth(now));
        const listEnd = addDays(now, 31);
        return { start: startOfWeek(startOfMonth(now)), end: gridEnd > listEnd ? gridEnd : listEnd };
    });

    useEffect(() => {
        if (!userId) return;
        let active = true;
        getGroups({ userId, includePrivate: true, limit: 100 })
            .then(result => { if (active) setGroups([...result.groups].sort((a, b) => a.name.localeCompare(b.name))); })
            .catch(() => undefined);
        return () => { active = false; };
    }, [userId]);

    const managed = useMemo(() => groups.filter(group => isPlatformAdmin || group.user_role === 'admin' || group.user_role === 'moderator'), [groups, isPlatformAdmin]);
    const canCreate = !APP_CONFIG.demo.enabled && (isPlatformAdmin || managed.length > 0);
    const canManage = (event: EventWithDetails) => isPlatformAdmin || managed.some(group => group.id === event.group_id);

    const loadEvents = useCallback(async () => {
        const id = ++request.current;
        try {
            const rows = await getEventsInRange(range.start, range.end, groupId, userId);
            if (id !== request.current) return;
            setEvents(rows);
            setFailed(false);
        } catch {
            if (id === request.current) setFailed(true);
        }
    }, [groupId, range, userId]);

    const loadUpcoming = useCallback(async () => {
        try {
            setUpcoming(await getUpcomingEvents(groupId, 5, userId));
        } catch {
            setFailed(true);
        }
    }, [groupId, userId]);

    useEffect(() => { void loadEvents(); }, [loadEvents]);
    useEffect(() => { void loadUpcoming(); }, [loadUpcoming]);

    const loadLinked = useCallback(async () => {
        if (!linkedId || !userId) return setLinked(undefined);
        try { setLinked(await getLinkedEvent(linkedId, userId)); setSelectedId(linkedId); } catch { setLinked(null); }
    }, [linkedId, userId]);
    useEffect(() => { void loadLinked(); }, [loadLinked]);
    const closeEvent = () => {
        setSelectedId(undefined);
        if (linkedId) setParams(groupId ? { group: groupId } : {}, { replace: true });
    };

    const refresh = () => Promise.all([loadEvents(), loadUpcoming(), loadLinked()]);
    const selected = [...events, ...(upcoming ?? []), ...(linked ? [linked] : [])].find(event => event.id === selectedId) ?? null;

    async function save(data: EventFormData) {
        if (!userId) return;
        if (form?.event) await updateEvent(form.event.id, data);
        else await createEvent({ ...data, created_by: userId });
        await refresh();
    }

    async function answer(status: RSVPStatus) {
        if (!userId || !selected) return;
        await rsvpToEvent(selected.id, userId, status);
        await refresh();
    }

    async function remove() {
        if (!selected) return;
        await deleteEvent(selected.id);
        setSelectedId(undefined);
        await refresh();
    }

    // A group manager can only add to their own groups, even from another filter.
    // Admins may add to every group, also before the list of groups is here.
    const defaultGroup = isPlatformAdmin || managed.some(group => group.id === groupId) ? groupId : undefined;
    const openForm = (times: { start: Date; end: Date }) => setForm({ defaults: { ...times, groupId: defaultGroup } });

    return (
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-pb-text">Calendar</h1>
                    <p className="mt-1 text-sm text-pb-muted">Live classes, meetups and community events.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <select aria-label="Show events for" className="input w-auto max-w-full" value={groupId ?? ''}
                        onChange={event => setParams(event.target.value ? { group: event.target.value } : {}, { replace: true })}>
                        <option value="">All events</option>
                        {(['league', 'classroom'] as const).map(kind => {
                            const rows = groups.filter(group => groupKind(group) === kind);
                            return rows.length > 0 && (
                                <optgroup key={kind} label={kind === 'league' ? 'Leagues' : 'Classrooms'}>
                                    {rows.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
                                </optgroup>
                            );
                        })}
                    </select>
                    {canCreate && <Button onClick={() => openForm(nextHour())}><Plus className="h-4 w-4" />New event</Button>}
                </div>
            </div>

            {linked === null && <p role="status" className="mb-4 text-sm text-pb-muted">This event is no longer in the calendar.</p>}
            {failed && (
                <p role="alert" className="mb-4 flex flex-wrap items-center gap-3 text-sm text-danger">
                    Events could not be loaded. <Button size="sm" variant="secondary" onClick={() => void refresh()}>Try again</Button>
                </p>
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
                <section aria-label="Coming up" className="space-y-3 xl:order-2">
                    <h2 className="text-lg font-semibold text-pb-text">Coming up</h2>
                    {upcoming?.length === 0 && <p className="text-sm text-pb-muted">{canCreate ? 'Nothing planned yet. Add the first event.' : 'Nothing planned yet.'}</p>}
                    <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-1">
                        {upcoming?.map(event => <EventCard key={event.id} event={event} onClick={() => setSelectedId(event.id)} />)}
                    </div>
                </section>
                <div className="min-w-0 xl:order-1">
                    <CalendarView
                        events={events}
                        onRangeChange={setRange}
                        onSelectEvent={event => setSelectedId(event.id)}
                        onSelectSlot={canCreate ? (start, end) => openForm({ start, end }) : undefined}
                    />
                </div>
            </div>

            <EventDetails
                event={form ? null : selected}
                canManage={Boolean(selected && canManage(selected))}
                onClose={closeEvent}
                onRSVP={answer}
                onEdit={() => { if (selected) setForm({ event: selected }); }}
                onDelete={remove}
            />
            <EventForm
                isOpen={Boolean(form)}
                onClose={() => setForm(undefined)}
                onSubmit={save}
                event={form?.event}
                defaults={form?.defaults}
                groups={managed}
                canAddCommunity={isPlatformAdmin}
            />
        </div>
    );
}
