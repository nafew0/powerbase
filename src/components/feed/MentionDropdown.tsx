import { useCallback, useEffect, useRef, useState } from 'react';
import { searchUsers, type SearchResultUser } from '@/services/search';
import { Avatar } from '@/ui';

interface MentionDropdownProps {
    query: string;
    onSelect: (user: SearchResultUser) => void;
    onClose: () => void;
}

/** Members whose name starts like the text after "@". Arrow keys and Enter work from the field. */
export default function MentionDropdown({ query, onSelect, onClose }: MentionDropdownProps) {
    const [results, setResults] = useState<SearchResultUser[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);

    const searchVersion = useRef(0);
    const search = useCallback(async (q: string, version: number) => {
        if (q.length < 1) return;
        try {
            const users = await searchUsers(q, 6);
            if (version !== searchVersion.current) return;
            setResults(users);
            setSelectedIndex(0);
        } catch (error) {
            console.error('Error searching users:', error);
        } finally {
            if (version === searchVersion.current) setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        const version = ++searchVersion.current;
        setResults([]);
        setSelectedIndex(0);
        setIsLoading(query.length > 0);
        const timer = setTimeout(() => search(query, version), 300);
        return () => { clearTimeout(timer); searchVersion.current = version + 1; };
    }, [query, search]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((prev) => Math.max(0, Math.min(prev + 1, results.length - 1)));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((prev) => Math.max(prev - 1, 0));
            } else if (e.key === 'Enter' && results.length > 0) {
                e.preventDefault();
                onSelect(results[selectedIndex]);
            } else if (e.key === 'Escape') {
                onClose();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [results, selectedIndex, onSelect, onClose]);

    if (query.length < 1) return null;

    return (
        <div aria-label="Mention suggestions" role="group" className="absolute left-0 top-full z-30 mt-1 w-72 max-w-full overflow-hidden rounded-xl border border-pb-border bg-pb-surface">
            {isLoading ? <p role="status" className="p-3 text-sm text-pb-muted">Searching…</p>
                : results.length === 0 ? <p role="status" className="p-3 text-sm text-pb-muted">No member with this name.</p>
                    : (
                        <div className="max-h-56 overflow-y-auto py-1">
                            {results.map((user, index) => (
                                <button type="button" key={user.id} onClick={() => onSelect(user)}
                                    className={`flex min-h-11 w-full items-center gap-3 px-3 py-1.5 text-left transition-colors ${index === selectedIndex ? 'bg-pb-accent/15' : 'hover:bg-pb-raised'}`}>
                                    <Avatar name={user.display_name} src={user.avatar_url} size={32} />
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-medium text-pb-text">{user.display_name}</span>
                                        <span className="block truncate text-xs text-pb-muted">@{user.username}</span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
        </div>
    );
}
