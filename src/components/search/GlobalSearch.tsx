import { PB_FEATURES } from '@/config/features';
import { groupPath } from '@/lib/groupKind';
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, User, FileText, Users, Crown, Loader2 } from 'lucide-react';
import { debounce } from '@/lib/debounce';
import { useAuth } from '@/contexts/AuthContext';
import {
    globalSearch,
    truncateText,
    type SearchResults,
    type SearchResultUser,
    type SearchResultPost,
    type SearchResultGroup,
} from '@/services/search';

interface GlobalSearchProps {
    className?: string;
    placeholder?: string;
    onClose?: () => void;
    autoFocus?: boolean;
}

export default function GlobalSearch({
    className = '',
    placeholder = 'Search...',
    onClose,
    autoFocus = false,
}: GlobalSearchProps) {
    const { user, isPremium } = useAuth();
    const navigate = useNavigate();
    const inputRef = useRef<HTMLInputElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const searchVersion = useRef(0);

    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResults>({ users: [], posts: [], groups: [] });
    const [isSearching, setIsSearching] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);

    // Calculate if we have any results
    const hasResults = results.users.length > 0 || results.posts.length > 0 || results.groups.length > 0;

    // Debounced search function
    const debouncedSearch = useMemo(
        () =>
            debounce(async (searchQuery: string, version: number) => {
                if (searchQuery.trim().length < 2) {
                    setResults({ users: [], posts: [], groups: [] });
                    setIsSearching(false);
                    return;
                }

                if (!user) {
                    setIsSearching(false);
                    return;
                }

                setIsSearching(true);
                try {
                    const searchResults = await globalSearch(searchQuery, user.id, isPremium);
                    if (version !== searchVersion.current) return;
                    setResults(searchResults);
                } catch (error) {
                    if (version !== searchVersion.current) return;
                    console.error('Search error:', error);
                    setResults({ users: [], posts: [], groups: [] });
                } finally {
                    if (version === searchVersion.current) setIsSearching(false);
                }
            }, 300),
        [user, isPremium]
    );

    // Handle input change
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        const version = ++searchVersion.current;
        setQuery(value);
        setResults({ users: [], posts: [], groups: [] });
        setIsSearching(value.trim().length >= 2);
        setIsDropdownOpen(value.trim().length >= 2);
        debouncedSearch(value, version);
    };

    // Clear search
    const handleClear = () => {
        debouncedSearch.cancel();
        searchVersion.current++;
        setIsSearching(false);
        setQuery('');
        setResults({ users: [], posts: [], groups: [] });
        setIsDropdownOpen(false);
        inputRef.current?.focus();
    };

    // Handle result click
    const handleResultClick = useCallback(
        (result: SearchResultUser | SearchResultPost | SearchResultGroup) => {
            debouncedSearch.cancel();
            searchVersion.current++;
            setIsSearching(false);
            setQuery('');
            setResults({ users: [], posts: [], groups: [] });
            setIsDropdownOpen(false);
            onClose?.();

            if (result.type === 'user') {
                navigate(`/profile/${result.username}`);
            } else if (result.type === 'post') {
                // Navigate to post detail page
                navigate(`/post/${result.id}`);
            } else if (result.type === 'group') {
                // Check premium access
                if (PB_FEATURES.payments && result.is_premium && !isPremium) {
                    navigate('/upgrade');
                } else {
                    navigate(groupPath(result));
                }
            }
        },
        [navigate, isPremium, onClose, debouncedSearch]
    );

    // Close dropdown on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node) &&
                inputRef.current &&
                !inputRef.current.contains(event.target as Node)
            ) {
                setIsDropdownOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Handle keyboard navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsDropdownOpen(false);
                inputRef.current?.blur();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Cleanup debounce on unmount
    useEffect(() => {
        const invalidatePendingSearch = () => { searchVersion.current++; };
        return () => {
            debouncedSearch.cancel();
            invalidatePendingSearch();
        };
    }, [debouncedSearch]);

    // Auto focus if requested
    useEffect(() => {
        if (autoFocus && inputRef.current) {
            inputRef.current.focus();
        }
    }, [autoFocus]);

    // Arrow keys walk from the field through the results and back.
    const walk = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const stops = [inputRef.current, ...(dropdownRef.current?.querySelectorAll('button') ?? [])];
        const next = stops[stops.indexOf(document.activeElement as HTMLButtonElement) + (e.key === 'ArrowDown' ? 1 : -1)];
        if (!next) return;
        e.preventDefault();
        next.focus();
    };

    return (
        <div className={`relative ${className}`} onKeyDown={walk}>
            {/* Search Input */}
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-pb-muted" />
                <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={handleInputChange}
                    onFocus={() => query.trim().length >= 2 && setIsDropdownOpen(true)}
                    placeholder={placeholder}
                    aria-label={placeholder}
                    className="min-h-11 w-full rounded-xl border-0 bg-pb-raised pl-10 pr-16 text-sm text-pb-text placeholder:text-pb-muted focus:bg-pb-surface focus:ring-2 focus:ring-pb-accent"
                    autoFocus={autoFocus}
                    name='global-search'
                />
                {/* Loading indicator or clear button */}
                {isSearching && (
                    <Loader2 aria-label="Searching" className="absolute right-11 top-[calc(50%-0.5rem)] w-4 h-4 text-pb-muted animate-spin" />
                )}
                {query.length > 0 && (
                    <button
                        aria-label="Clear search"
                        onClick={handleClear}
                        type="button"
                        className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-pb-muted hover:text-pb-text"
                    >
                        <X className="w-4 h-4" />
                    </button>
                )}
            </div>

            {/* Search Results Dropdown */}
            {isDropdownOpen && query.trim().length >= 2 && (
                <div
                    ref={dropdownRef}
                    className="absolute top-full left-0 right-0 mt-2 bg-pb-surface border border-pb-border rounded-2xl z-50 max-h-[70vh] overflow-y-auto"
                >
                    {isSearching && !hasResults ? (
                        <div className="p-4 text-center text-pb-muted">
                            <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                            <span className="text-sm">Searching…</span>
                        </div>
                    ) : !hasResults ? (
                        <div className="p-4 text-center text-pb-muted text-sm">
                            Nothing matches “{query}”. In the directory you can also search by trade and area.
                        </div>
                    ) : (
                        <div className="py-2">
                            {/* Users Section */}
                            {results.users.length > 0 && (
                                <div>
                                    <div className="px-3 py-1.5 text-xs font-semibold text-pb-muted">
                                        Members
                                    </div>
                                    {results.users.map((user) => (
                                        <UserResult
                                            key={user.id}
                                            user={user}
                                            onClick={() => handleResultClick(user)}
                                        />
                                    ))}
                                </div>
                            )}

                            {/* Posts Section */}
                            {results.posts.length > 0 && (
                                <div>
                                    {results.users.length > 0 && (
                                        <div className="border-t border-pb-border my-1" />
                                    )}
                                    <div className="px-3 py-1.5 text-xs font-semibold text-pb-muted">
                                        Posts
                                    </div>
                                    {results.posts.map((post) => (
                                        <PostResult
                                            key={post.id}
                                            post={post}
                                            onClick={() => handleResultClick(post)}
                                        />
                                    ))}
                                </div>
                            )}

                            {/* Groups Section */}
                            {results.groups.length > 0 && (
                                <div>
                                    {(results.users.length > 0 || results.posts.length > 0) && (
                                        <div className="border-t border-pb-border my-1" />
                                    )}
                                    <div className="px-3 py-1.5 text-xs font-semibold text-pb-muted">
                                        Leagues and classrooms
                                    </div>
                                    {results.groups.map((group) => (
                                        <GroupResult
                                            key={group.id}
                                            group={group}
                                            isPremium={isPremium}
                                            onClick={() => handleResultClick(group)}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

// User Result Item
function UserResult({
    user,
    onClick,
}: {
    user: SearchResultUser;
    onClick: () => void;
}) {
    return (
        <button
            onClick={onClick}
            className="w-full flex items-center gap-3 min-h-11 px-3 py-2 hover:bg-pb-raised/50 transition-colors text-left focus-visible:ring-inset focus-visible:ring-offset-0"
        >
            <div className="relative flex-shrink-0">
                {user.avatar_url ? (
                    <img
                        src={user.avatar_url}
                        alt={user.display_name}
                        className="w-8 h-8 rounded-full object-cover"
                    />
                ) : (
                    <div className="w-8 h-8 rounded-full bg-pb-accent/15 flex items-center justify-center">
                        <User className="w-4 h-4 text-pb-accent-text" />
                    </div>
                )}
                {user.is_online && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-success border-2 border-pb-border rounded-full" />
                )}
            </div>
            <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-pb-text truncate">
                    {user.display_name}
                </div>
                <div className="text-xs text-pb-muted truncate">
                    @{user.username}
                </div>
            </div>
        </button>
    );
}

// Post Result Item
function PostResult({
    post,
    onClick,
}: {
    post: SearchResultPost;
    onClick: () => void;
}) {
    return (
        <button
            onClick={onClick}
            className="w-full flex items-start gap-3 min-h-11 px-3 py-2 hover:bg-pb-raised/50 transition-colors text-left focus-visible:ring-inset focus-visible:ring-offset-0"
        >
            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-pb-raised flex items-center justify-center">
                <FileText className="w-4 h-4 text-pb-muted" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-pb-text truncate">
                    {post.title || truncateText(post.content, 50)}
                </div>
                <div className="text-xs text-pb-muted truncate flex items-center gap-1">
                    <span>by {post.author.display_name}</span>
                    {post.group_name && (
                        <>
                            <span>in</span>
                            <span className="font-medium">{post.group_name}</span>
                            {PB_FEATURES.payments && post.group_is_premium && (
                                <Crown className="w-3 h-3 text-warning" />
                            )}
                        </>
                    )}
                </div>
            </div>
        </button>
    );
}

// Group Result Item
function GroupResult({
    group,
    isPremium,
    onClick,
}: {
    group: SearchResultGroup;
    isPremium: boolean;
    onClick: () => void;
}) {
    const isLocked = PB_FEATURES.payments && group.is_premium && !isPremium;

    return (
        <button
            onClick={onClick}
            className="w-full flex items-center gap-3 min-h-11 px-3 py-2 hover:bg-pb-raised/50 transition-colors text-left focus-visible:ring-inset focus-visible:ring-offset-0"
        >
            <div className="relative flex-shrink-0">
                {group.avatar_url ? (
                    <img
                        src={group.avatar_url}
                        alt={group.name}
                        className="w-8 h-8 rounded-lg object-cover"
                    />
                ) : (
                    <div className="w-8 h-8 rounded-lg bg-pb-accent/15 flex items-center justify-center">
                        <Users className="w-4 h-4 text-pb-accent-text" />
                    </div>
                )}
                {PB_FEATURES.payments && group.is_premium && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-warning rounded-full flex items-center justify-center">
                        <Crown className="w-2.5 h-2.5 text-white" />
                    </span>
                )}
            </div>
            <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-pb-text truncate flex items-center gap-1.5">
                    {group.name}
                    {isLocked && (
                        <span className="text-xs font-normal text-warning">
                            (Premium)
                        </span>
                    )}
                </div>
                <div className="text-xs text-pb-muted truncate">
                    {group.member_count} {group.member_count === 1 ? 'member' : 'members'}
                    {group.description && ` • ${truncateText(group.description, 40)}`}
                </div>
            </div>
        </button>
    );
}
