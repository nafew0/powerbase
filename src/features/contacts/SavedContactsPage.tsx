import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Star, Users } from 'lucide-react';
import { Button, EmptyState, Skeleton } from '@/ui';
import ListingCard from '../directory/ListingCard';
import { listSavedContacts, type SavedContact } from '../profile-business/business';
import NoteEditor from './NoteEditor';

export default function SavedContactsPage() {
    const [contacts, setContacts] = useState<SavedContact[]>();
    const [failed, setFailed] = useState(false);
    const [query, setQuery] = useState('');
    const load = useCallback(async () => {
        setFailed(false);
        try { setContacts(await listSavedContacts()); } catch { setFailed(true); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const visible = contacts?.filter(c => {
        const text = [c.display_name, c.trade, c.area, c.headline, c.note].join(' ').toLowerCase();
        return words.every(word => text.includes(word));
    });
    return (
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-pb-text">Saved contacts</h1>
                    <p className="mt-1 text-sm text-pb-muted">Your own list, with notes only you can see.</p>
                </div>
                <Link to="/directory" className="btn-secondary min-h-11"><Users className="h-4 w-4" />Directory</Link>
            </div>
            {Boolean(contacts?.length) && (
                <div className="relative mb-6 max-w-md">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pb-muted" />
                    <input type="search" className="input min-h-11 pl-9" aria-label="Search your saved contacts" placeholder="Search names, trades and notes"
                        value={query} onChange={e => setQuery(e.target.value)} />
                </div>
            )}
            {failed ? <EmptyState title="Your contacts could not be loaded." action={<Button onClick={() => void load()}>Try again</Button>} />
                : !visible ? <div className="grid gap-4 sm:grid-cols-2">{[0, 1].map(i => <Skeleton key={i} className="h-64 w-full" rounded="rounded-2xl" />)}</div>
                    : visible.length ? (
                        <ul className="grid gap-4 sm:grid-cols-2">
                            {visible.map(contact => (
                                <li key={contact.user_id} className="min-w-0">
                                    <ListingCard member={contact} saved onSavedChange={() => setContacts(list => list?.filter(c => c.user_id !== contact.user_id))}>
                                        <NoteEditor userId={contact.user_id} name={contact.display_name} note={contact.note}
                                            onSaved={note => setContacts(list => list?.map(c => c.user_id === contact.user_id ? { ...c, note } : c))} />
                                    </ListingCard>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState icon={<Star className="h-12 w-12 text-pb-accent-text" />}
                            title={words.length ? 'No saved contact matches.' : 'Tap the star on a member to keep them here.'}
                            action={!words.length && <Link to="/directory" className="btn-primary">Open the directory</Link>} />
                    )}
        </div>
    );
}
