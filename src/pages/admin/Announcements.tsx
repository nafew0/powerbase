import { useEffect, useState } from 'react';
import {
    Plus,
    Edit2,
    Trash2,
    X,
    Check,
    Megaphone,
    AlertCircle,
    AlertTriangle,
    CheckCircle,
    Info,
    Globe,
    Users,
} from 'lucide-react';
import {
    getAnnouncements,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    getGroups,
} from '../../services';
import { askFirst, tell } from '@/ui';
import type { Announcement, AnnouncementType, AnnouncementScope } from '../../services';
import type { Group } from '../../types/database';
import { useAuth } from '../../contexts/AuthContext';

const TYPE_OPTIONS: { value: AnnouncementType; label: string; icon: typeof Info; color: string }[] = [
    { value: 'info', label: 'News', icon: Info, color: 'text-pb-accent-text' },
    { value: 'success', label: 'Good news', icon: CheckCircle, color: 'text-success' },
    { value: 'warning', label: 'Take note', icon: AlertTriangle, color: 'text-warning' },
    { value: 'error', label: 'Urgent', icon: AlertCircle, color: 'text-danger' },
];

interface AnnouncementFormData {
    title: string;
    content: string;
    type: AnnouncementType;
    scope: AnnouncementScope;
    group_id: string;
    is_dismissible: boolean;
    starts_at: string;
    expires_at: string;
}

const defaultForm: AnnouncementFormData = {
    title: '',
    content: '',
    type: 'info',
    scope: 'global',
    group_id: '',
    is_dismissible: true,
    starts_at: '',
    expires_at: '',
};

/** A stored moment as the date field wants it: this admin's own clock. */
function localTime(at: string | null): string {
    if (!at) return '';
    const date = new Date(at);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function AdminAnnouncements() {
    const { user } = useAuth();
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [groups, setGroups] = useState<Group[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<AnnouncementFormData>(defaultForm);
    const [saving, setSaving] = useState(false);

    const loadData = async () => {
        setLoading(true);
        try {
            const [announcementsData, groupsData] = await Promise.all([
                getAnnouncements({ includeInactive: true }),
                getGroups({ kind: 'league' }),
            ]);
            setAnnouncements(announcementsData);
            setGroups(groupsData.groups);
        } catch (err) {
            console.error('Failed to load data:', err);
            tell('The announcements did not load. Refresh the page to try again.', { bad: true });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleCreate = () => {
        setForm(defaultForm);
        setEditingId(null);
        setShowForm(true);
    };

    const handleEdit = (announcement: Announcement) => {
        setForm({
            title: announcement.title,
            content: announcement.content,
            type: announcement.type,
            scope: announcement.scope,
            group_id: announcement.group_id || '',
            is_dismissible: announcement.is_dismissible,
            starts_at: localTime(announcement.starts_at),
            expires_at: localTime(announcement.expires_at),
        });
        setEditingId(announcement.id);
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!form.title.trim() || !form.content.trim() || !user) return;
        setSaving(true);
        try {
            if (editingId) {
                await updateAnnouncement(editingId, {
                    title: form.title,
                    content: form.content,
                    type: form.type,
                    scope: form.scope,
                    group_id: form.scope === 'group' ? form.group_id : null,
                    is_dismissible: form.is_dismissible,
                    starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
                    expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
                });
            } else {
                await createAnnouncement({
                    title: form.title,
                    content: form.content,
                    type: form.type,
                    scope: form.scope,
                    group_id: form.scope === 'group' ? form.group_id || null : null,
                    is_dismissible: form.is_dismissible,
                    starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
                    expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
                    created_by: user.id,
                });
            }
            setShowForm(false);
            setEditingId(null);
            setForm(defaultForm);
            loadData();
        } catch (err) {
            console.error('Failed to save announcement:', err);
            tell('The announcement was not saved.', { bad: true });
        } finally {
            setSaving(false);
        }
    };

    const handleToggleActive = async (announcement: Announcement) => {
        try {
            await updateAnnouncement(announcement.id, {
                is_active: !announcement.is_active,
            });
            loadData();
        } catch (err) {
            console.error('Failed to toggle announcement:', err);
            tell('That did not work. Please try again.', { bad: true });
        }
    };

    const handleDelete = async (id: string) => {
        if (!await askFirst({ title: 'Delete this announcement?', text: 'To take it off Home and keep it here, turn it off instead.', action: 'Delete', danger: true })) return;
        try {
            await deleteAnnouncement(id);
            loadData();
        } catch (err) {
            console.error('Failed to delete announcement:', err);
            tell('The announcement was not deleted.', { bad: true });
        }
    };


    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl text-pb-text">Announcements</h1>
                    <p className="mt-1 text-sm text-pb-muted">A message at the top of Home for everyone, or on the page of one league.</p>
                </div>
                {!showForm && (
                    <button
                        onClick={handleCreate}
                        className="btn-primary min-h-11"
                    >
                        <Plus className="w-5 h-5" />
                        New announcement
                    </button>
                )}
            </div>

            {/* Form */}
            {showForm && (
                <div className="card p-6">
                    <h3 className="text-lg font-semibold text-pb-text mb-4">
                        {editingId ? 'Edit announcement' : 'New announcement'}
                    </h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-pb-text mb-1">Title</label>
                            <input
 aria-label="Title"
                                type="text"
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                                placeholder="One line"
                                className="input"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-pb-text mb-1">Text</label>
                            <textarea
 aria-label="Text"
                                value={form.content}
                                onChange={(e) => setForm({ ...form, content: e.target.value })}
                                placeholder="What members should know"
                                rows={3}
                                className="input resize-none"
                            />
                        </div>
                        <div className="grid gap-4 md:grid-cols-2">
                            <div>
                                <label className="block text-sm font-medium text-pb-text mb-2">Look</label>
                                <div className="flex flex-wrap gap-2">
                                    {TYPE_OPTIONS.map(({ value, label, icon: Icon, color }) => (
                                        <button
                                            key={value}
                                            type="button"
                                            aria-pressed={form.type === value}
                                            onClick={() => setForm({ ...form, type: value })}
                                            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border transition-colors ${form.type === value
                                                ? 'border-pb-accent bg-pb-accent/15'
                                                : 'border-pb-border hover:bg-pb-raised/50'
                                                }`}
                                        >
                                            <Icon className={`w-4 h-4 ${color}`} />
                                            <span className="text-sm text-pb-text">{label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-pb-text mb-2">Who sees it</label>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setForm({ ...form, scope: 'global', group_id: '' })}
                                        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border transition-colors ${form.scope === 'global'
                                            ? 'border-pb-accent bg-pb-accent/15'
                                            : 'border-pb-border hover:bg-pb-raised/50'
                                            }`}
                                    >
                                        <Globe className="w-4 h-4 text-pb-text" />
                                        <span className="text-sm text-pb-text">Everyone</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setForm({ ...form, scope: 'group' })}
                                        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border transition-colors ${form.scope === 'group'
                                            ? 'border-pb-accent bg-pb-accent/15'
                                            : 'border-pb-border hover:bg-pb-raised/50'
                                            }`}
                                    >
                                        <Users className="w-4 h-4 text-pb-text" />
                                        <span className="text-sm text-pb-text">One league</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                        {form.scope === 'group' && (
                            <div>
                                <label className="block text-sm font-medium text-pb-text mb-1">League</label>
                                <select
 aria-label="League"
                                    value={form.group_id}
                                    onChange={(e) => setForm({ ...form, group_id: e.target.value })}
                                    className="input"
                                >
                                    <option value="">Choose a league</option>
                                    {groups.map((group) => (
                                        <option key={group.id} value={group.id}>
                                            {group.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <div className="grid gap-4 md:grid-cols-2">
                            <div>
                                <label className="block text-sm font-medium text-pb-text mb-1">Starts (optional, your time)</label>
                                <input
 aria-label="Starts"
                                    type="datetime-local"
                                    value={form.starts_at}
                                    onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                                    className="input"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-pb-text mb-1">Ends (optional, your time)</label>
                                <input
 aria-label="Ends"
                                    type="datetime-local"
                                    value={form.expires_at}
                                    onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                                    className="input"
                                />
                            </div>
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={form.is_dismissible}
                                onChange={(e) => setForm({ ...form, is_dismissible: e.target.checked })}
                                className="w-4 h-4 text-pb-accent-text rounded focus:ring-pb-accent"
                            />
                            <span className="text-sm text-pb-text">Members can close it</span>
                        </label>
                        <div className="flex gap-3 pt-2">
                            <button
                                onClick={handleSave}
                                disabled={saving || !form.title.trim() || !form.content.trim() || (form.scope === 'group' && !form.group_id)}
                                className="btn-primary min-h-11"
                            >
                                <Check className="w-4 h-4" />
                                {saving ? 'Saving…' : editingId ? 'Save' : 'Publish'}
                            </button>
                            <button
                                onClick={() => {
                                    setShowForm(false);
                                    setEditingId(null);
                                    setForm(defaultForm);
                                }}
                                className="btn-secondary min-h-11"
                            >
                                <X className="w-4 h-4" />
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Announcements List */}
            <div className="card overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-pb-muted">Loading…</div>
                ) : announcements.length === 0 ? (
                    <div className="p-8 text-center text-pb-muted">
                        <Megaphone className="mx-auto mb-3 h-8 w-8" aria-hidden="true" />
                        <p>No announcements yet.</p>
                    </div>
                ) : (
                    <ul className="divide-y divide-pb-border">
                        {announcements.map((announcement) => {
                            const typeInfo = TYPE_OPTIONS.find((t) => t.value === announcement.type);
                            const Icon = typeInfo?.icon || Info;
                            const isExpired = announcement.expires_at && new Date(announcement.expires_at) < new Date();

                            return (
                                <li key={announcement.id} className="p-4 hover:bg-pb-raised/50">
                                    <div className="flex flex-wrap items-start gap-x-4 gap-y-2 sm:flex-nowrap">
                                        <div className={`mt-1 ${typeInfo?.color}`}>
                                            <Icon className="w-5 h-5" />
                                        </div>
                                        <div className="min-w-0 flex-1 basis-40 break-words">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h4 className="font-medium text-pb-text">{announcement.title}</h4>
                                                {announcement.scope === 'group' && (
                                                    <span className="px-2 py-0.5 text-xs bg-pb-accent/15 text-pb-accent-text rounded">
                                                        {groups.find(group => group.id === announcement.group_id)?.name ?? 'League'}
                                                    </span>
                                                )}
                                                {!announcement.is_active && (
                                                    <span className="px-2 py-0.5 text-xs bg-pb-raised text-pb-muted rounded">
                                                        Off
                                                    </span>
                                                )}
                                                {isExpired && (
                                                    <span className="px-2 py-0.5 text-xs bg-danger/15 text-danger rounded">
                                                        Ended
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-sm text-pb-muted mt-1 line-clamp-2">{announcement.content}</p>
                                            <p className="text-xs text-pb-muted mt-2">
                                                Created {new Date(announcement.created_at).toLocaleDateString()}
                                                {announcement.expires_at && `, ends ${new Date(announcement.expires_at).toLocaleDateString()}`}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => handleToggleActive(announcement)}
                                                aria-label={`${announcement.is_active ? 'Turn off' : 'Turn on'} ${announcement.title}`}
                                                className={`min-h-11 px-3 text-sm font-medium rounded-xl border border-pb-border transition-colors ${announcement.is_active
                                                    ? 'text-pb-accent-text hover:bg-pb-raised'
                                                    : 'text-pb-accent-text hover:bg-pb-raised'
                                                    }`}
                                            >
                                                {announcement.is_active ? 'Turn off' : 'Turn on'}
                                            </button>
                                            <button
                                                onClick={() => handleEdit(announcement)}
                                                aria-label={`Edit ${announcement.title}`}
                                                className="btn-ghost min-h-11 min-w-11 p-2"
                                            >
                                                <Edit2 className="w-4 h-4 text-pb-muted" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(announcement.id)}
                                                aria-label={`Delete ${announcement.title}`}
                                                className="btn-ghost min-h-11 min-w-11 p-2"
                                            >
                                                <Trash2 className="w-4 h-4 text-danger" />
                                            </button>
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
}
