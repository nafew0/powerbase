import { MemberAvatar } from '@/components/common/MemberAvatar';
import { askFirst, tell } from '@/ui';
import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Users, Crown, Shield, ChevronRight, MoreVertical, UserMinus, ShieldPlus, ShieldMinus, Loader2 } from 'lucide-react';
import { PB_FEATURES } from '@/config/features';
import { getGroupMembers, updateMemberRole, removeMember } from '@/services/group';
import type { GroupMemberWithProfile } from '@/services/group';
import type { GroupRole } from '@/types';
import { useAuth } from '@/contexts/AuthContext';

interface GroupMembersProps {
    groupId: string;
    userRole: GroupRole | null;
    compact?: boolean;
    limit?: number;
    onMemberChange?: () => void;
}

const MEMBERS_PER_PAGE = 20;

export default function GroupMembers({
    groupId,
    userRole,
    compact = true,
    limit = 5,
    onMemberChange,
}: GroupMembersProps) {
    const { user } = useAuth();
    const [members, setMembers] = useState<GroupMemberWithProfile[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [offset, setOffset] = useState(0);
    const [menuOpen, setMenuOpen] = useState<string | null>(null);
    const observerTarget = useRef<HTMLDivElement>(null);

    const canManageMembers = userRole === 'admin' || userRole === 'moderator';
    const canPromote = userRole === 'admin';

    // Use different page size for compact vs full view
    const pageSize = compact ? limit : MEMBERS_PER_PAGE;

    const fetchMembers = useCallback(async () => {
        try {
            setIsLoading(true);
            setOffset(0);

            const { members: data, hasMore: more } = await getGroupMembers(groupId, {
                limit: pageSize,
                offset: 0,
            });
            setMembers(data);
            setHasMore(more);
        } catch (error) {
            console.error('Error fetching members:', error);
        } finally {
            setIsLoading(false);
            setLoadingMore(false);
        }
    }, [groupId, pageSize]);

    const loadMore = useCallback(async () => {
        if (!hasMore || loadingMore) return;

        setLoadingMore(true);
        const newOffset = offset + pageSize;
        setOffset(newOffset);

        try {
            const { members: data, hasMore: more } = await getGroupMembers(groupId, {
                limit: pageSize,
                offset: newOffset,
            });

            setMembers(prev => [...prev, ...data]);
            setHasMore(more);
        } catch (error) {
            console.error('Error loading more members:', error);
        } finally {
            setLoadingMore(false);
        }
    }, [groupId, hasMore, loadingMore, offset, pageSize]);

    useEffect(() => {
        setMembers([]);
        setOffset(0);
        setHasMore(false);
        void fetchMembers();
    }, [fetchMembers]);

    // Infinite scroll observer (only for non-compact view)
    useEffect(() => {
        if (compact) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasMore && !loadingMore && !isLoading) {
                    void loadMore();
                }
            },
            { threshold: 0.1 }
        );

        if (observerTarget.current) {
            observer.observe(observerTarget.current);
        }

        return () => observer.disconnect();
    }, [compact, hasMore, loadingMore, isLoading, loadMore]);

    const handleRoleChange = async (memberId: string, newRole: GroupRole) => {
        try {
            await updateMemberRole(groupId, memberId, newRole);
            setMenuOpen(null);
            await fetchMembers();
            onMemberChange?.();
        } catch (error) {
            console.error('Error updating role:', error);
            tell(error instanceof Error ? error.message : 'The role was not changed.', { bad: true });
        }
    };

    const handleRemoveMember = async (memberId: string) => {
        const name = members.find(member => member.user_id === memberId)?.profile.display_name ?? 'this member';
        if (!await askFirst({ title: `Remove ${name}?`, text: 'They leave this group. Their account and posts stay.', action: 'Remove', danger: true })) return;

        try {
            await removeMember(groupId, memberId);
            setMenuOpen(null);
            // Remove from local state and refetch
            setMembers(prev => prev.filter(m => m.user_id !== memberId));
            onMemberChange?.();
        } catch (error) {
            console.error('Error removing member:', error);
            tell(error instanceof Error ? error.message : 'The member was not removed.', { bad: true });
        }
    };

    const getRoleIcon = (role: GroupRole) => {
        switch (role) {
            case 'admin':
                return <Crown className="w-3.5 h-3.5 text-pb-accent-text" />;
            case 'moderator':
                return <Shield className="w-3.5 h-3.5 text-warning" />;
            default:
                return null;
        }
    };

    if (isLoading) {
        return (
            <div className="card p-6">
                <h3 className="font-semibold text-pb-text mb-4 flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    Members
                </h3>
                <div className="space-y-3">
                    {[...Array(3)].map((_, i) => (
                        <div key={i} className="flex items-center gap-3 animate-pulse">
                            <div className="w-8 h-8 rounded-full bg-pb-raised" />
                            <div className="flex-1">
                                <div className="h-4 w-24 bg-pb-raised rounded" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (compact) {
        return (
            <div className="card p-6">
                <h3 className="font-semibold text-pb-text mb-4 flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    Members
                </h3>
                <div className="space-y-3">
                    {members.map((member) => (
                        <Link
                            key={member.id}
                            to={`/profile/${member.profile.username}`}
                            className="flex items-center gap-3 group"
                        >
                            {member.profile.avatar_url ? (
                                <img
                                    src={member.profile.avatar_url}
                                    alt={member.profile.display_name}
                                    className="w-8 h-8 rounded-full object-cover"
                                />
                            ) : (
                                <MemberAvatar name={member.profile.display_name} className="h-8 w-8 text-sm" />
                            )}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-sm font-medium text-pb-text truncate group-hover:text-pb-accent-text transition-colors">
                                        {member.profile.display_name}
                                    </span>
                                    {member.role && getRoleIcon(member.role)}
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>
                {hasMore && (
                    <Link
                        to={PB_FEATURES.directory ? `/directory?league=${groupId}` : '/members'}
                        className="flex items-center justify-center gap-1 mt-4 pt-4 border-t border-pb-border text-sm text-pb-accent-text hover:text-pb-accent-text font-medium"
                    >
                        {PB_FEATURES.directory ? 'Open the directory' : 'View all members'}
                        <ChevronRight className="w-4 h-4" />
                    </Link>
                )}
            </div>
        );
    }

    // Full member list view
    return (
        <div className="card">
            <div className="p-6 border-b border-pb-border">
                <h3 className="font-semibold text-pb-text flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    Members ({members.length}{hasMore ? '+' : ''})
                </h3>
            </div>
            <div className="divide-y divide-pb-border">
                {members.map((member) => (
                    <div
                        key={member.id}
                        className="flex items-center gap-4 p-4 hover:bg-pb-raised/50"
                    >
                        <Link
                            to={`/profile/${member.profile.username}`}
                            className="flex items-center gap-3 flex-1 min-w-0 group"
                        >
                            {member.profile.avatar_url ? (
                                <img
                                    src={member.profile.avatar_url}
                                    alt={member.profile.display_name}
                                    className="w-10 h-10 rounded-full object-cover"
                                />
                            ) : (
                                <MemberAvatar name={member.profile.display_name} />
                            )}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="font-medium text-pb-text truncate group-hover:text-pb-accent-text transition-colors">
                                        {member.profile.display_name}
                                    </span>
                                    {member.role && getRoleIcon(member.role)}
                                </div>
                                <span className="text-sm text-pb-muted">
                                    @{member.profile.username}
                                </span>
                            </div>
                        </Link>

                        {/* Role badge */}
                        <span className={`
                            text-xs px-2 py-1 rounded-full font-medium
                            ${member.role === 'admin' ? 'bg-pb-accent/15 text-pb-accent-text' :
                                member.role === 'moderator' ? 'bg-warning/15 text-warning' :
                                    'bg-pb-raised text-pb-muted'}
                        `}>
                            {member.role && (member.role.charAt(0).toUpperCase() + member.role.slice(1))}
                        </span>

                        {/* Actions menu */}
                        {canManageMembers && member.user_id !== user?.id && member.role !== 'admin' && (
                            <div className="relative">
                                <button
                                    onClick={() => setMenuOpen(menuOpen === member.id ? null : member.id)}
                                    aria-label={`Actions for ${member.profile.display_name}`}
                                    className="btn-ghost min-h-11 min-w-11 p-2"
                                >
                                    <MoreVertical className="w-4 h-4 text-pb-muted" />
                                </button>

                                {menuOpen === member.id && (
                                    <div className="absolute right-0 top-full mt-1 w-48 bg-pb-surface rounded-lg border border-pb-border py-1 z-10">
                                        {canPromote && member.role === 'member' && (
                                            <button
                                                onClick={() => handleRoleChange(member.user_id, 'moderator')}
                                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-pb-text hover:bg-pb-raised/50"
                                            >
                                                <ShieldPlus className="w-4 h-4" />
                                                Make moderator
                                            </button>
                                        )}
                                        {canPromote && member.role === 'moderator' && (
                                            <>
                                                <button
                                                    onClick={() => handleRoleChange(member.user_id, 'admin')}
                                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-pb-text hover:bg-pb-raised/50"
                                                >
                                                    <Crown className="w-4 h-4" />
                                                    Make admin
                                                </button>
                                                <button
                                                    onClick={() => handleRoleChange(member.user_id, 'member')}
                                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-pb-text hover:bg-pb-raised/50"
                                                >
                                                    <ShieldMinus className="w-4 h-4" />
                                                    Remove as moderator
                                                </button>
                                            </>
                                        )}
                                        <button
                                            onClick={() => handleRemoveMember(member.user_id)}
                                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-danger hover:bg-danger/15"
                                        >
                                            <UserMinus className="w-4 h-4" />
                                            Remove member
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                ))}

                {/* Infinite scroll trigger */}
                {hasMore && (
                    <div ref={observerTarget} className="py-6 text-center">
                        {loadingMore ? (
                            <div className="flex items-center justify-center gap-2 text-pb-muted">
                                <Loader2 className="w-5 h-5 animate-spin" />
                                <span className="text-sm">Loading more members...</span>
                            </div>
                        ) : (
                            <span className="text-sm text-pb-muted">
                                Scroll for more
                            </span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
