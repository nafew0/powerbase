import { PB_FEATURES } from '@/config/features';
import { MemberAvatar } from '../../components/common/MemberAvatar';
import { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Crown, MoreVertical, Search, Shield, ShieldCheck, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Modal, askFirst, tell } from '../../ui';
import { BanUserModal } from '../../components/admin';
import {
    getUsers,
    unbanUser,
    updateUserRole,
    updateMembershipType,
    checkIsSuperadmin,
} from '../../services';
import type { UserWithBanInfo } from '../../services';
import type { UserRole } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';

const ROLES: UserRole[] = ['user', 'moderator', 'admin'];
const ROLE_NAMES: Record<string, string> = { user: 'Member', moderator: 'Moderator', admin: 'Admin', superadmin: 'Superadmin' };
const ROLE_COLORS: Record<string, string> = {
    user: 'bg-pb-raised text-pb-muted',
    moderator: 'bg-pb-accent/15 text-pb-accent-text',
    admin: 'bg-pb-accent/15 text-pb-accent-text',
    superadmin: 'bg-pb-accent/15 text-pb-accent-text',
};
const ROLE_ICONS: Record<string, typeof Shield> = { user: UserRound, moderator: Shield, admin: ShieldCheck, superadmin: Crown };
const ROLE_EFFECT: Record<string, string> = {
    user: 'They keep their account and lose access to the admin pages.',
    moderator: 'They can hide and delete posts and comments, and review reports.',
    admin: 'They can approve members, change points, edit guides and see every admin page.',
};

/** Someone who waits is not active yet, even though the account exists. */
function statusOf(user: UserWithBanInfo) {
    if (user.is_banned) return { label: user.ban_expires_at ? 'Suspended' : 'Removed', look: 'badge-error' };
    if (user.member_status === 'pending') return { label: 'Waiting', look: 'badge-warning' };
    if (user.member_status === 'declined') return { label: 'Declined', look: 'bg-pb-raised text-pb-muted' };
    return { label: 'Active', look: 'badge-success' };
}

export default function AdminUsers() {
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState<UserWithBanInfo[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const closeMenu = useCallback(() => setActionMenuUser(null), []);
    const [isSuperadmin, setIsSuperadmin] = useState(false);
    const [selectedUser, setSelectedUser] = useState<UserWithBanInfo | null>(null);
    const [showBanModal, setShowBanModal] = useState(false);
    const [actionMenuUser, setActionMenuUser] = useState<string | null>(null);
    const pageSize = 20;

    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const { users: data, total: count } = await getUsers({
                page,
                pageSize,
                search,
                role: roleFilter,
                showBanned: true,
            });
            setUsers(data);
            setTotal(count);
            setFailed(false);
        } catch (err) {
            console.error('Failed to load users:', err);
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }, [page, search, roleFilter]);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    useEffect(() => {
        if (currentUser) {
            checkIsSuperadmin(currentUser.id).then(setIsSuperadmin);
        }
    }, [currentUser]);

    const handleBan = (user: UserWithBanInfo) => {
        setSelectedUser(user);
        setShowBanModal(true);
        setActionMenuUser(null);
    };

    const handleUnban = async (userId: string) => {
        if (!currentUser) return;
        try {
            await unbanUser(userId, currentUser.id);
            loadUsers();
        } catch (err) {
            console.error('Failed to unban user:', err);
            tell('That did not work. Please try again.', { bad: true });
        }
        setActionMenuUser(null);
    };

    const handleRoleChange = async (user: UserWithBanInfo, newRole: UserRole) => {
        setActionMenuUser(null);
        if (!await askFirst({ title: `Make ${user.display_name} ${newRole === 'admin' ? 'an admin' : newRole === 'moderator' ? 'a moderator' : 'a member'}?`, text: ROLE_EFFECT[newRole], action: 'Change role' })) return;
        try {
            await updateUserRole(user.id, newRole);
            tell(`${user.display_name} is now ${ROLE_NAMES[newRole].toLowerCase()}.`);
            loadUsers();
        } catch (err) {
            console.error('Failed to update role:', err);
            tell(err instanceof Error ? err.message : 'The role was not changed. Please try again.', { bad: true });
        }
        setActionMenuUser(null);
    };

    const handleMembershipChange = async (userId: string, newType: 'free' | 'premium') => {
        try {
            await updateMembershipType(userId, newType);
            loadUsers();
        } catch (err) {
            console.error('Failed to update membership:', err);
            tell(err instanceof Error ? err.message : 'The membership was not changed.', { bad: true });
        }
        setActionMenuUser(null);
    };

    const totalPages = Math.ceil(total / pageSize);
    const payments = PB_FEATURES.payments;
    const columns = payments ? 6 : 5;
    const head = 'px-4 py-3 text-left text-xs font-semibold text-pb-muted sm:px-6';
    const managed = users.find(user => user.id === actionMenuUser);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl text-pb-text">Members</h1>
                <p className="mt-1 text-sm text-pb-muted">Everyone with an account, also people who wait for approval.</p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pb-muted" aria-hidden="true" />
                    <input
                        type="search"
                        aria-label="Search by name or username"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        placeholder="Name or username"
                        className="input min-h-11 pl-10"
                    />
                </div>
                <select
                    aria-label="Role"
                    value={roleFilter}
                    onChange={(e) => {
                        setRoleFilter(e.target.value as UserRole | 'all');
                        setPage(1);
                    }}
                    className="input min-h-11 sm:w-48"
                >
                    <option value="all">All roles</option>
                    <option value="user">Members</option>
                    <option value="moderator">Moderators</option>
                    <option value="admin">Admins</option>
                    <option value="superadmin">Superadmins</option>
                </select>
            </div>

            <div className="card overflow-hidden">
                <table className="w-full">
                    <thead className="border-b border-pb-border bg-pb-raised/50">
                        <tr>
                            <th className={head}>Member</th>
                            <th className={`${head} hidden sm:table-cell`}>Role</th>
                            {payments && <th className={`${head} hidden md:table-cell`}>Membership</th>}
                            <th className={head}>Status</th>
                            <th className={`${head} hidden md:table-cell`}>Signed up</th>
                            <th className={head}><span className="sr-only">Actions</span></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-pb-border">
                        {loading || failed || users.length === 0 ? (
                            <tr>
                                <td colSpan={columns} className="px-6 py-8 text-center text-sm text-pb-muted" role={failed ? 'alert' : 'status'}>
                                    {loading ? 'Loading members…' : failed ? 'The list did not load. Refresh the page to try again.' : 'Nobody matches.'}
                                </td>
                            </tr>
                        ) : users.map((user) => {
                            const RoleIcon = ROLE_ICONS[user.role || 'user'];
                            const state = statusOf(user);
                            return (
                                <tr key={user.id}>
                                    <td className="px-4 py-3 sm:px-6">
                                        <Link to={`/profile/${user.username}`} className="flex min-w-0 items-center gap-3 hover:underline">
                                            <MemberAvatar src={user.avatar_url} name={user.display_name} className="h-10 w-10" />
                                            <span className="min-w-0">
                                                <span className="block break-words text-sm font-medium text-pb-text">{user.display_name}</span>
                                                <span className="block text-xs text-pb-muted"><span className="break-all">@{user.username}</span>{user.role && user.role !== 'user' && <span className="block sm:hidden">{ROLE_NAMES[user.role]}</span>}</span>
                                            </span>
                                        </Link>
                                    </td>
                                    <td className="hidden px-6 py-3 sm:table-cell">
                                        <span className={`badge ${ROLE_COLORS[user.role || 'user']}`}>
                                            <RoleIcon className="h-3.5 w-3.5" aria-hidden="true" />{ROLE_NAMES[user.role || 'user']}
                                        </span>
                                    </td>
                                    {payments && <td className="hidden px-6 py-3 text-sm text-pb-muted md:table-cell">{user.membership_type === 'premium' ? 'Premium' : 'Free'}</td>}
                                    <td className="px-4 py-3 sm:px-6">
                                        <span className={`badge ${state.look}`}>{state.label}</span>
                                        {user.is_banned && user.ban_expires_at && <p className="mt-1 text-xs text-pb-muted">Until {new Date(user.ban_expires_at).toLocaleDateString()}</p>}
                                    </td>
                                    <td className="hidden px-6 py-3 text-sm text-pb-muted md:table-cell">{user.created_at ? new Date(user.created_at).toLocaleDateString() : ''}</td>
                                    <td className="px-2 py-3 text-right sm:px-6">
                                        {user.id !== currentUser?.id && (
                                            <button type="button" onClick={() => setActionMenuUser(user.id)} aria-label={`Actions for ${user.display_name}`} className="btn-ghost min-h-11 min-w-11 p-2">
                                                <MoreVertical className="h-5 w-5" />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>

                {totalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-pb-border px-4 py-3 text-sm sm:px-6">
                        <p className="text-pb-muted num">{(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total}</p>
                        <div className="flex items-center gap-2">
                            <button type="button" aria-label="Previous page" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary min-h-11 min-w-11 p-2"><ChevronLeft className="h-5 w-5" /></button>
                            <span className="num">Page {page} of {totalPages}</span>
                            <button type="button" aria-label="Next page" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn-secondary min-h-11 min-w-11 p-2"><ChevronRight className="h-5 w-5" /></button>
                        </div>
                    </div>
                )}
            </div>

            <Modal open={Boolean(managed)} onClose={closeMenu} title={managed?.display_name ?? ''}>
                {managed && (
                    <div className="space-y-2 text-sm">
                        <Link to={`/profile/${managed.username}`} className="btn-secondary min-h-11 w-full">Open the profile</Link>
                        {PB_FEATURES.adminPoints && managed.member_status === 'approved' && <Link to={`/admin/points?member=${managed.id}`} className="btn-secondary min-h-11 w-full">Points and streak</Link>}
                        {managed.member_status === 'pending' && PB_FEATURES.adminApplications && <Link to="/admin/applications" className="btn-secondary min-h-11 w-full">Go to applications</Link>}
                        {isSuperadmin && managed.role !== 'superadmin' && managed.member_status === 'approved' && ROLES.filter(role => role !== (managed.role ?? 'user')).map(role => (
                            <Button key={role} variant="secondary" block className="min-h-11" onClick={() => void handleRoleChange(managed, role)}>Make {ROLE_NAMES[role].toLowerCase()}</Button>
                        ))}
                        {payments && <Button variant="secondary" block className="min-h-11" onClick={() => void handleMembershipChange(managed.id, managed.membership_type === 'premium' ? 'free' : 'premium')}>
                            {managed.membership_type === 'premium' ? 'Remove premium' : 'Make premium'}
                        </Button>}
                        {managed.is_banned
                            ? <Button variant="secondary" block className="min-h-11" onClick={() => void handleUnban(managed.id)}>Let back in</Button>
                            : <Button variant="danger" block className="min-h-11" onClick={() => handleBan(managed)}>Remove or suspend</Button>}
                    </div>
                )}
            </Modal>

            {showBanModal && selectedUser && currentUser && (
                <BanUserModal
                    user={selectedUser}
                    adminUserId={currentUser.id}
                    onClose={() => {
                        setShowBanModal(false);
                        setSelectedUser(null);
                    }}
                    onBanned={loadUsers}
                />
            )}
        </div>
    );
}
