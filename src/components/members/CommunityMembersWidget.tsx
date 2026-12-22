import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PB_FEATURES } from '@/config/features';
import { searchMembers } from '@/services/profile';
import type { Profile } from '@/types/database';

export function CommunityMembersWidget() {
    const [activeTab, setActiveTab] = useState<'active' | 'newest'>('active');
    const [members, setMembers] = useState<Profile[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        const fetchMembers = async () => {
            setLoading(true);
            try {
                const results = await searchMembers({
                    sort: activeTab === 'active' ? 'last_active' : 'newest',
                    limit: 5
                });
                if (!cancelled) setMembers(results);
            } catch (error) {
                console.error('Error fetching widget members:', error);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchMembers();
        return () => { cancelled = true; };
    }, [activeTab]);

    return (
        <div className="card bg-pb-surface border border-pb-border rounded-xl overflow-hidden shadow-none">
            <div className="p-4 border-b border-pb-border flex items-center justify-between">
                <h3 className="font-semibold text-pb-text">Community Members</h3>
                <Link to={PB_FEATURES.directory ? '/directory' : '/members'} className="text-xs text-pb-accent-text hover:underline">
                    {PB_FEATURES.directory ? 'Directory' : 'View All'}
                </Link>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-pb-border">
                <button
                    onClick={() => setActiveTab('active')}
                    className={`flex-1 py-3 text-sm font-medium transition-colors ${activeTab === 'active'
                        ? 'text-pb-accent-text bg-pb-raised'
                        : 'text-pb-muted hover:bg-pb-raised/50'
                        }`}
                >
                    Active
                </button>
                <button
                    onClick={() => setActiveTab('newest')}
                    className={`flex-1 py-3 text-sm font-medium transition-colors ${activeTab === 'newest'
                        ? 'text-pb-accent-text bg-pb-raised'
                        : 'text-pb-muted hover:bg-pb-raised/50'
                        }`}
                >
                    Newest
                </button>
            </div>

            {/* List */}
            <div className="p-4 space-y-4">
                {loading ? (
                    // Skeleton
                    [...Array(3)].map((_, i) => (
                        <div key={i} className="flex items-center gap-3 animate-pulse">
                            <div className="w-10 h-10 rounded-full bg-pb-raised" />
                            <div className="flex-1 space-y-2">
                                <div className="h-4 w-20 bg-pb-raised rounded" />
                                <div className="h-3 w-12 bg-pb-raised rounded" />
                            </div>
                        </div>
                    ))
                ) : (
                    members.map((member) => (
                        <Link
                            key={member.id}
                            to={`/profile/${member.username}`}
                            className="flex items-center gap-3 group"
                        >
                            <div className="relative">
                                <div className="w-10 h-10 rounded-full overflow-hidden bg-pb-raised ring-1 ring-pb-border group-hover:ring-pb-accent transition-all">
                                    {member.avatar_url ? (
                                        <img
                                            src={member.avatar_url}
                                            alt={member.display_name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-sm font-bold text-pb-muted">
                                            {(member.display_name || member.username || '?')[0].toUpperCase()}
                                        </div>
                                    )}
                                </div>
                                {member.is_online && (
                                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-success border-2 border-pb-border rounded-full" />
                                )}
                            </div>

                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-pb-text truncate group-hover:text-pb-accent-text transition-colors">
                                    {member.display_name || member.username}
                                </p>
                                <p className="text-xs text-pb-muted truncate">
                                    @{member.username}
                                </p>
                            </div>
                        </Link>
                    ))
                )}

                {!loading && members.length === 0 && (
                    <div className="text-center py-4 text-pb-muted text-sm">
                        No members found.
                    </div>
                )}
            </div>
        </div>
    );
}
