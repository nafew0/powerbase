import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { joinGroup } from '@/services/group';
import { searchUsers } from '@/services/message';
import { Avatar, Button } from '@/ui';

type Person = Awaited<ReturnType<typeof searchUsers>>[number];

/** Adds an approved member to a classroom; the only way into a private one. */
export default function AddMember({ groupId, onAdded }: { groupId: string; onAdded: () => void }) {
    const [query, setQuery] = useState('');
    const [people, setPeople] = useState<Person[]>([]);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        let active = true;
        const timer = setTimeout(() => {
            void searchUsers(query, 6).then(rows => { if (active) setPeople(rows); });
        }, 250);
        return () => { active = false; clearTimeout(timer); };
    }, [query]);

    async function add(person: Person) {
        setBusy(true);
        try {
            await joinGroup(groupId, person.id);
            setNotice(`${person.display_name} is in this classroom.`);
            setQuery('');
            onAdded();
        } catch {
            setNotice(`${person.display_name} could not be added.`);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="card space-y-3 p-4">
            <label className="block text-sm text-pb-muted">
                Add a member
                <input className="input mt-1" value={query} placeholder="Search by name" onChange={event => { setQuery(event.target.value); setNotice(''); }} />
            </label>
            {notice && <p role="status" className="text-sm text-pb-muted">{notice}</p>}
            {query.trim().length > 1 && (
                <ul className="space-y-1">
                    {people.map(person => (
                        <li key={person.id} className="flex items-center gap-3">
                            <Avatar name={person.display_name} src={person.avatar_url} size={32} />
                            <span className="min-w-0 flex-1 truncate text-sm text-pb-text">{person.display_name}</span>
                            <Button size="sm" variant="secondary" className="min-h-11" disabled={busy} onClick={() => void add(person)}><UserPlus className="h-4 w-4" />Add</Button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
