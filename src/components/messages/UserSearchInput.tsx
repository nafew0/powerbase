import { useEffect, useMemo, useState } from 'react';
import debounce from 'lodash/debounce';
import { Search } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { searchUsers } from '@/services/message';
import type { Profile } from '@/types/database';
import { Avatar, Skeleton } from '@/ui';

export type FoundMember = Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>;

interface UserSearchInputProps {
    onUserSelect: (user: FoundMember) => void;
    /** Shown until something is typed. */
    suggestions?: { title: string; members: FoundMember[] };
}

/** Finds a member by name. The answers stand under the field. */
export default function UserSearchInput({ onUserSelect, suggestions }: UserSearchInputProps) {
    const me = useAuth().user?.id;
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<FoundMember[]>();
    const wanted = query.trim();

    const search = useMemo(() => {
        let turn = 0;
        return debounce(async (text: string) => {
            const mine = ++turn;
            const found = await searchUsers(text);
            if (mine === turn) setResults(found);
        }, 300);
    }, []);
    useEffect(() => {
        setResults(undefined);
        if (wanted.length >= 2) void search(wanted);
        return () => search.cancel();
    }, [wanted, search]);

    const searching = wanted.length >= 2;
    const members = (searching ? results : suggestions?.members)?.filter(member => member.id !== me);
    return (
        <div>
            <label className="relative block">
                <span className="sr-only">Search for a member</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-pb-muted" aria-hidden="true" />
                <input type="search" autoFocus autoComplete="off" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by name" className="input min-h-11 pl-10 text-base sm:text-sm" />
            </label>
            <div className="mt-3 min-h-40" aria-live="polite">
                {!searching && !members?.length && <p className="text-sm text-pb-muted">Type at least two letters of a name.</p>}
                {!searching && !!members?.length && <h3 className="eyebrow mb-1">{suggestions?.title}</h3>}
                {searching && !results && <div className="space-y-1" role="status" aria-label="Searching">{[1, 2].map(n => <Skeleton key={n} className="h-14 w-full" rounded="rounded-xl" />)}</div>}
                {searching && results && !members?.length && <p className="text-sm text-pb-muted">No member with this name.</p>}
                {!!members?.length && (
                    <ul className="-mx-2">
                        {members.map(member => (
                            <li key={member.id}>
                                <button type="button" onClick={() => onUserSelect(member)} className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-pb-raised">
                                    <Avatar name={member.display_name} src={member.avatar_url} size={40} />
                                    <span className="min-w-0"><span className="block truncate text-sm font-semibold text-pb-text">{member.display_name}</span><span className="block truncate text-xs text-pb-muted">@{member.username}</span></span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}
