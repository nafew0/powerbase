import { tell } from '@/ui';
import { PB_FEATURES } from '@/config/features';
import { useState, useEffect, useCallback } from 'react';
import { Navigate, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, Loader2, AlertTriangle, LayoutGrid, Sidebar as SidebarIcon, GraduationCap, Crown, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getGroupBySlug, updateGroup, deleteGroup, hasPermission } from '@/services/group';
import type { GroupWithDetails } from '@/services/group';
import { GroupMembers, CreateGroupModal } from '@/components/groups';
import { groupKind, groupPath, kindWords, type GroupKind } from '@/lib/groupKind';
import type { Group } from '@/types';

export default function GroupSettings({ kind }: { kind: GroupKind }) {
    const words = kindWords(kind);
    const { slug } = useParams<{ slug: string }>();
    const navigate = useNavigate();
    const { user, isPlatformAdmin } = useAuth();
    const [group, setGroup] = useState<GroupWithDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isUpdatingLayout, setIsUpdatingLayout] = useState(false);
    const [isUpdatingAccess, setIsUpdatingAccess] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState('');
    const [error, setError] = useState<string | null>(null);

    const fetchGroup = useCallback(async () => {
        if (!slug) return;

        try {
            setIsLoading(true);
            setError(null);
            const data = await getGroupBySlug(slug, user?.id);
            if (!data) {
                setError(`${words.One} not found`);
            } else if (!isPlatformAdmin && !hasPermission(data.user_role, 'edit_settings')) {
                setError(`You do not have permission to edit this ${words.one}`);
            } else {
                setGroup(data);
            }
        } catch (err) {
            console.error('Error fetching group:', err);
            setError(`Failed to load ${words.one}`);
        } finally {
            setIsLoading(false);
        }
    }, [slug, user?.id, isPlatformAdmin, words]);

    useEffect(() => {
        fetchGroup();
    }, [fetchGroup]);

    const handleEditSuccess = (updatedGroup: Group) => {
        // If slug changed, navigate to new URL
        if (updatedGroup.slug !== slug) {
            navigate(groupPath(updatedGroup, '/settings'), { replace: true });
        }
        fetchGroup();
    };

    const handleLayoutChange = async (newLayout: 'default' | 'sidebar' | 'learn') => {
        if (!group) return;

        try {
            setIsUpdatingLayout(true);
            await updateGroup(group.id, { layout_mode: newLayout });
            fetchGroup();
        } catch (err) {
            console.error('Error updating layout:', err);
            tell('The layout was not changed.', { bad: true });
        } finally {
            setIsUpdatingLayout(false);
        }
    };

    const handleAccessTypeChange = async (isPremium: boolean) => {
        if (!group) return;

        try {
            setIsUpdatingAccess(true);
            await updateGroup(group.id, { is_premium: isPremium });
            fetchGroup();
        } catch (err) {
            console.error('Error updating access type:', err);
            tell('The access was not changed.', { bad: true });
        } finally {
            setIsUpdatingAccess(false);
        }
    };

    const handleDelete = async () => {
        if (!group || deleteConfirmText !== group.name) return;

        try {
            setIsDeleting(true);
            await deleteGroup(group.id);
            navigate(words.base, { replace: true });
        } catch (err) {
            console.error('Error deleting group:', err);
            tell(`The ${words.one} was not deleted.`, { bad: true });
        } finally {
            setIsDeleting(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 text-pb-accent-text animate-spin" />
            </div>
        );
    }

    if (error || !group) {
        return (
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="text-center py-12">
                    <h2 className="text-xl font-semibold text-pb-text mb-2">
                        {error || `${words.One} not found`}
                    </h2>
                    <button
                        onClick={() => navigate(words.base)}
                        className="mt-4 px-4 py-2 text-pb-accent-text font-medium hover:bg-pb-accent/15 rounded-lg transition-colors"
                    >
                        Browse {words.Many}
                    </button>
                </div>
            </div>
        );
    }

    if (groupKind(group) !== kind) return <Navigate to={groupPath(group, '/settings')} replace />;

    // PowerBase admins manage every classroom; the four leagues are protected.
    const canDelete = hasPermission(group.user_role, 'delete_group') || (kind === 'classroom' && isPlatformAdmin);

    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {/* Header */}
            <div className="flex items-center gap-4 mb-8">
                <button
                    onClick={() => navigate(groupPath(group))}
                    aria-label="Back"
                    className="btn-ghost min-h-11 min-w-11 p-2"
                >
                    <ArrowLeft className="w-5 h-5 text-pb-muted" />
                </button>
                <div>
                    <h1 className="text-2xl text-pb-text">{words.One} settings</h1>
                    <p className="text-pb-muted">{group.name}</p>
                </div>
            </div>

            <div className="space-y-8">
                {/* General Settings */}
                <section className="card">
                    <div className="p-6 border-b border-pb-border">
                        <h2 className="text-lg font-semibold text-pb-text">General</h2>
                        <p className="text-sm text-pb-muted mt-1">
                            Manage your {words.one}'s basic information
                        </p>
                    </div>
                    <div className="p-6">
                        <div className="flex items-start gap-4">
                            {/* Avatar */}
                            {group.avatar_url ? (
                                <img
                                    src={group.avatar_url}
                                    alt={group.name}
                                    className="w-16 h-16 rounded-xl object-cover"
                                />
                            ) : (
                                <div className="w-16 h-16 rounded-xl bg-pb-accent/15 flex items-center justify-center text-pb-accent-text text-2xl font-bold">
                                    {group.name.charAt(0).toUpperCase()}
                                </div>
                            )}
                            <div className="flex-1">
                                <h3 className="font-medium text-pb-text">{group.name}</h3>
                                <p className="text-sm text-pb-muted mt-1">
                                    {group.description || 'No description'}
                                </p>
                                <p className="text-sm text-pb-muted mt-2">
                                    {groupPath(group)}
                                </p>
                            </div>
                            <button
                                onClick={() => setShowEditModal(true)}
                                className="btn-secondary min-h-11"
                            >
                                Edit
                            </button>
                        </div>
                    </div>
                </section>

                {/* Layout Settings: a classroom always uses the lesson layout */}
                {kind === 'league' && (<section className="card">
                    <div className="p-6 border-b border-pb-border">
                        <h2 className="text-lg font-semibold text-pb-text">Layout</h2>
                        <p className="text-sm text-pb-muted mt-1">
                            Choose the {words.one} detail page layout
                        </p>
                    </div>
                    <div className="p-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {/* Default Layout */}
                            <button
                                onClick={() => handleLayoutChange('default')}
                                disabled={isUpdatingLayout}
                                className={`
                                    relative p-4 rounded-lg border-2 transition-all text-left
                                    ${group.layout_mode === 'default'
                                        ? 'border-pb-accent bg-pb-accent/15'
                                        : 'border-pb-border hover:border-pb-border'
                                    }
                                    disabled:opacity-50 disabled:cursor-not-allowed
                                `}
                            >
                                <div className="flex items-start gap-3">
                                    <LayoutGrid className={`w-5 h-5 mt-0.5 ${group.layout_mode === 'default' ? 'text-pb-accent-text' : 'text-pb-muted'}`} />
                                    <div>
                                        <h3 className={`font-medium ${group.layout_mode === 'default' ? 'text-pb-accent-text' : 'text-pb-text'}`}>
                                            Default Layout
                                        </h3>
                                        <p className="text-sm text-pb-muted mt-1">
                                            Header at top, tabs below, content in grid
                                        </p>
                                    </div>
                                </div>
                                {group.layout_mode === 'default' && (
                                    <div className="absolute top-3 right-3 w-5 h-5 bg-pb-accent rounded-full flex items-center justify-center">
                                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                )}
                            </button>

                            {/* Sidebar Layout */}
                            <button
                                onClick={() => handleLayoutChange('sidebar')}
                                disabled={isUpdatingLayout}
                                className={`
                                    relative p-4 rounded-lg border-2 transition-all text-left
                                    ${group.layout_mode === 'sidebar'
                                        ? 'border-pb-accent bg-pb-accent/15'
                                        : 'border-pb-border hover:border-pb-border'
                                    }
                                    disabled:opacity-50 disabled:cursor-not-allowed
                                `}
                            >
                                <div className="flex items-start gap-3">
                                    <SidebarIcon className={`w-5 h-5 mt-0.5 ${group.layout_mode === 'sidebar' ? 'text-pb-accent-text' : 'text-pb-muted'}`} />
                                    <div>
                                        <h3 className={`font-medium ${group.layout_mode === 'sidebar' ? 'text-pb-accent-text' : 'text-pb-text'}`}>
                                            Sidebar Layout
                                        </h3>
                                        <p className="text-sm text-pb-muted mt-1">
                                            Header in right sidebar, tabs inline with content
                                        </p>
                                    </div>
                                </div>
                                {group.layout_mode === 'sidebar' && (
                                    <div className="absolute top-3 right-3 w-5 h-5 bg-pb-accent rounded-full flex items-center justify-center">
                                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                )}
                            </button>

                            {/* Learn Mode Layout */}
                            <button
                                onClick={() => handleLayoutChange('learn')}
                                disabled={isUpdatingLayout}
                                className={`
                                    relative p-4 rounded-lg border-2 transition-all text-left
                                    ${group.layout_mode === 'learn'
                                        ? 'border-pb-accent bg-pb-accent/15'
                                        : 'border-pb-border hover:border-pb-border'
                                    }
                                    disabled:opacity-50 disabled:cursor-not-allowed
                                `}
                            >
                                <div className="flex items-start gap-3">
                                    <GraduationCap className={`w-5 h-5 mt-0.5 ${group.layout_mode === 'learn' ? 'text-pb-accent-text' : 'text-pb-muted'}`} />
                                    <div>
                                        <h3 className={`font-medium ${group.layout_mode === 'learn' ? 'text-pb-accent-text' : 'text-pb-text'}`}>
                                            Learn Mode
                                        </h3>
                                        <p className="text-sm text-pb-muted mt-1">
                                            Course-like layout with modules, lessons, and progress tracking
                                        </p>
                                    </div>
                                </div>
                                {group.layout_mode === 'learn' && (
                                    <div className="absolute top-3 right-3 w-5 h-5 bg-pb-accent rounded-full flex items-center justify-center">
                                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                )}
                            </button>
                        </div>
                    </div>
                </section>)}

                {/* Access Type Settings */}
                {PB_FEATURES.payments && (<section className="card">
                    <div className="p-6 border-b border-pb-border">
                        <h2 className="text-lg font-semibold text-pb-text">Access Type</h2>
                        <p className="text-sm text-pb-muted mt-1">
                            Control who can access this {words.one}
                        </p>
                    </div>
                    <div className="p-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Free Access */}
                            <button
                                onClick={() => handleAccessTypeChange(false)}
                                disabled={isUpdatingAccess}
                                className={`
                                    relative p-4 rounded-lg border-2 transition-all text-left
                                    ${!group.is_premium
                                        ? 'border-pb-accent bg-pb-accent/15'
                                        : 'border-pb-border hover:border-pb-border'
                                    }
                                    disabled:opacity-50 disabled:cursor-not-allowed
                                `}
                            >
                                <div className="flex items-start gap-3">
                                    <Users className={`w-5 h-5 mt-0.5 ${!group.is_premium ? 'text-pb-accent-text' : 'text-pb-muted'}`} />
                                    <div>
                                        <h3 className={`font-medium ${!group.is_premium ? 'text-pb-accent-text' : 'text-pb-text'}`}>
                                            Free Access
                                        </h3>
                                        <p className="text-sm text-pb-muted mt-1">
                                            All members can join this {words.one}
                                        </p>
                                    </div>
                                </div>
                                {!group.is_premium && (
                                    <div className="absolute top-3 right-3 w-5 h-5 bg-pb-accent rounded-full flex items-center justify-center">
                                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                )}
                            </button>

                            {/* Premium Only */}
                            <button
                                onClick={() => handleAccessTypeChange(true)}
                                disabled={isUpdatingAccess}
                                className={`
                                    relative p-4 rounded-lg border-2 transition-all text-left
                                    ${group.is_premium
                                        ? 'border-warning bg-warning/15'
                                        : 'border-pb-border hover:border-pb-border'
                                    }
                                    disabled:opacity-50 disabled:cursor-not-allowed
                                `}
                            >
                                <div className="flex items-start gap-3">
                                    <Crown className={`w-5 h-5 mt-0.5 ${group.is_premium ? 'text-warning' : 'text-pb-muted'}`} />
                                    <div>
                                        <h3 className={`font-medium ${group.is_premium ? 'text-warning' : 'text-pb-text'}`}>
                                            Premium Only
                                        </h3>
                                        <p className="text-sm text-pb-muted mt-1">
                                            Only premium members can access
                                        </p>
                                    </div>
                                </div>
                                {group.is_premium && (
                                    <div className="absolute top-3 right-3 w-5 h-5 bg-warning rounded-full flex items-center justify-center">
                                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                )}
                            </button>
                        </div>
                    </div>
                </section>)}

                {/* Members Management */}
                <section>
                    <div className="mb-4">
                        <h2 className="text-lg font-semibold text-pb-text">Members</h2>
                        <p className="text-sm text-pb-muted mt-1">
                            Manage {words.one} members and their roles
                        </p>
                    </div>
                    <GroupMembers
                        groupId={group.id}
                        userRole={kind === 'classroom' && isPlatformAdmin ? 'admin' : group.user_role}
                        compact={false}
                        limit={50}
                        onMemberChange={fetchGroup}
                    />
                </section>

                {/* Danger Zone */}
                {canDelete && (
                    <section className="card border-danger/40">
                        <div className="p-6 border-b border-danger/40 bg-danger/15">
                            <h2 className="text-lg font-semibold text-pb-text flex items-center gap-2 [&>svg]:text-danger">
                                <AlertTriangle className="w-5 h-5" />
                                Danger Zone
                            </h2>
                        </div>
                        <div className="p-6">
                            <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                                <div>
                                    <h3 className="font-medium text-pb-text">Delete this {words.one}</h3>
                                    <p className="text-sm text-pb-muted mt-1">
                                        Once you delete a {words.one}, there is no going back. All {kind === 'classroom' ? 'modules, lessons, ' : ''}posts, comments, and member data will be permanently deleted.
                                    </p>
                                </div>
                                <button
                                    onClick={() => setShowDeleteConfirm(true)}
                                    className="px-4 py-2 bg-danger text-honest-void rounded-lg font-medium hover:bg-danger transition-colors flex items-center gap-2 flex-shrink-0"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    Delete {words.One}
                                </button>
                            </div>
                        </div>
                    </section>
                )}
            </div>

            {/* Edit Modal */}
            <CreateGroupModal
                isOpen={showEditModal}
                onClose={() => setShowEditModal(false)}
                onSuccess={handleEditSuccess}
                editingGroup={group}
            />

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div role="dialog" aria-modal="true" aria-label={`Delete ${words.One}`} className="bg-pb-surface rounded-xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-6">
                        <div className="flex items-center gap-3 text-danger mb-4">
                            <AlertTriangle className="w-6 h-6" />
                            <h2 className="text-xl font-semibold">Delete {words.One}</h2>
                        </div>
                        <p className="text-pb-muted mb-4">
                            This action cannot be undone. This will permanently delete the
                            <strong> {group.name} </strong>
                            {words.one} and all of its content.
                        </p>
                        <p className="text-pb-muted mb-4">
                            Please type <strong>{group.name}</strong> to confirm.
                        </p>
                        <input
                            aria-label={`${words.One} name to confirm deletion`}
                            type="text"
                            value={deleteConfirmText}
                            onChange={(e) => setDeleteConfirmText(e.target.value)}
                            placeholder={group.name}
                            className="input focus:ring-danger mb-4"
                        />
                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowDeleteConfirm(false);
                                    setDeleteConfirmText('');
                                }}
                                className="flex-1 px-4 py-2.5 border border-pb-border rounded-lg text-pb-text font-medium hover:bg-pb-raised/50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleDelete}
                                disabled={deleteConfirmText !== group.name || isDeleting}
                                className="flex-1 px-4 py-2.5 bg-danger text-honest-void rounded-lg font-medium hover:bg-danger transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isDeleting && <Loader2 className="w-4 h-4 animate-spin" />}
                                Delete {words.One}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
