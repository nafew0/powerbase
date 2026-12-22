import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getEventAttendees } from '../../services';
import type { RSVPStatus } from '../../types/database';
import { Avatar, Skeleton } from '@/ui';

interface Attendee {
    id: string;
    status: RSVPStatus;
    user?: { username: string; display_name: string; avatar_url?: string | null } | null;
}

const GROUPS: Array<{ status: RSVPStatus; label: string }> = [
    { status: 'going', label: 'Going' },
    { status: 'maybe', label: 'Maybe' },
    { status: 'not_going', label: "Can't go" },
];

/** Who answered. `revision` changes when an answer does, to load the list again. */
export default function AttendeeList({ eventId, revision }: { eventId: string; revision: string }) {
    const [attendees, setAttendees] = useState<Attendee[]>();
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        getEventAttendees(eventId)
            .then(rows => { if (active) { setAttendees(rows as Attendee[]); setFailed(false); } })
            .catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, [eventId, revision]);

    if (failed) return <p className="text-sm text-pb-muted">The list could not be loaded.</p>;
    if (!attendees) return <Skeleton className="h-10 w-full" />;
    if (!attendees.length) return <p className="text-sm text-pb-muted">No answers yet. Be the first.</p>;

    return (
        <div className="space-y-4">
            {GROUPS.map(({ status, label }) => {
                const people = attendees.filter(attendee => attendee.status === status && attendee.user);
                return people.length > 0 && (
                    <div key={status}>
                        <p className="eyebrow mb-2">{label} · {people.length}</p>
                        <ul className="flex flex-wrap gap-2">
                            {people.map(({ id, user }) => user && (
                                <li key={id}>
                                    <Link to={`/profile/${user.username}`} className="flex min-h-11 items-center gap-2 rounded-xl border border-pb-border px-2 pr-3 text-sm text-pb-text hover:border-pb-accent">
                                        <Avatar name={user.display_name} src={user.avatar_url} size={28} />{user.display_name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                );
            })}
        </div>
    );
}
