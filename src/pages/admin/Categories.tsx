import { useEffect, useState } from 'react';
import {
    Plus,
    Edit2,
    Trash2,
    X,
    Check,
    Tag,
} from 'lucide-react';
import {
    getAdminCategories,
    createCategory,
    updateCategory,
    deleteCategory,
} from '../../services';
import { askFirst, tell } from '@/ui';
import type { Category } from '../../types/database';

const PRESET_COLORS = [
    '#3B82F6', // Blue
    '#10B981', // Green
    '#8B5CF6', // Purple
    '#F59E0B', // Orange
    '#EF4444', // Red
    '#EC4899', // Pink
    '#14B8A6', // Teal
    '#6366F1', // Indigo
];

export default function AdminCategories() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ name: '', color: '', icon: '' });
    const [isCreating, setIsCreating] = useState(false);
    const [newCategory, setNewCategory] = useState({ name: '', color: '#3B82F6', icon: '' });
    const [saving, setSaving] = useState(false);

    const loadCategories = async () => {
        setLoading(true);
        try {
            const data = await getAdminCategories();
            setCategories(data);
        } catch (err) {
            console.error('Failed to load categories:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadCategories();
    }, []);

    const generateSlug = (name: string) => {
        return name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
    };

    const handleCreate = async () => {
        if (!newCategory.name.trim()) return;
        setSaving(true);
        try {
            await createCategory({
                name: newCategory.name.trim(),
                slug: generateSlug(newCategory.name),
                color: newCategory.color,
                icon: newCategory.icon || undefined,
            });
            setNewCategory({ name: '', color: '#3B82F6', icon: '' });
            setIsCreating(false);
            loadCategories();
        } catch (err) {
            console.error('Failed to create category:', err);
            tell('The category was not saved.', { bad: true });
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (category: Category) => {
        setEditingId(category.id);
        setEditForm({
            name: category.name,
            color: category.color || '#3B82F6',
            icon: category.icon || '',
        });
    };

    const handleSaveEdit = async (categoryId: string) => {
        if (!editForm.name.trim()) return;
        setSaving(true);
        try {
            await updateCategory(categoryId, {
                name: editForm.name.trim(),
                slug: generateSlug(editForm.name),
                color: editForm.color,
                icon: editForm.icon || null,
            });
            setEditingId(null);
            loadCategories();
        } catch (err) {
            console.error('Failed to update category:', err);
            tell('The category was not saved.', { bad: true });
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (categoryId: string) => {
        if (!await askFirst({ title: 'Delete this category?', text: 'Its posts stay, without a category.', action: 'Delete', danger: true })) {
            return;
        }
        try {
            await deleteCategory(categoryId);
            loadCategories();
        } catch (err) {
            console.error('Failed to delete category:', err);
            tell('The category was not deleted.', { bad: true });
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl text-pb-text">Categories</h1>
                    <p className="mt-1 text-sm text-pb-muted">Labels members can put on a post. Without categories, the choice does not show.</p>
                </div>
                {!isCreating && (
                    <button
                        onClick={() => setIsCreating(true)}
                        className="btn-primary min-h-11"
                    >
                        <Plus className="w-5 h-5" />
                        New category
                    </button>
                )}
            </div>

            {/* Create Form */}
            {isCreating && (
                <div className="card p-6">
                    <h3 className="text-lg font-semibold text-pb-text mb-4">New category</h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-pb-text mb-1">Name</label>
                            <input
 aria-label="Name"
                                type="text"
                                value={newCategory.name}
                                onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                                placeholder="Category name"
                                className="input"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-pb-text mb-2">Color</label>
                            <div className="flex flex-wrap gap-2">
                                {PRESET_COLORS.map((color) => (
                                    <button
                                        key={color}
                                        type="button"
                                        aria-label={`Color ${color}`}
                                        aria-pressed={newCategory.color === color}
                                        onClick={() => setNewCategory({ ...newCategory, color })}
                                        className={`w-8 h-8 rounded-full border-2 transition-all ${newCategory.color === color ? 'border-pb-text' : 'border-transparent'
                                            }`}
                                        style={{ backgroundColor: color }}
                                    />
                                ))}
                                <input
                                    type="color"
                                    aria-label="Another color"
                                    value={newCategory.color}
                                    onChange={(e) => setNewCategory({ ...newCategory, color: e.target.value })}
                                    className="w-8 h-8 rounded cursor-pointer"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-pb-text mb-1">Icon (optional)</label>
                            <input
 aria-label="Icon (optional)"
                                type="text"
                                value={newCategory.icon}
                                onChange={(e) => setNewCategory({ ...newCategory, icon: e.target.value })}
                                placeholder="An emoji"
                                className="input"
                            />
                        </div>
                        <div className="flex gap-3">
                            <button
                                onClick={handleCreate}
                                disabled={saving || !newCategory.name.trim()}
                                className="btn-primary min-h-11"
                            >
                                <Check className="w-4 h-4" />
                                {saving ? 'Saving…' : 'Create'}
                            </button>
                            <button
                                onClick={() => {
                                    setIsCreating(false);
                                    setNewCategory({ name: '', color: '#3B82F6', icon: '' });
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

            {/* Categories List */}
            <div className="card overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-pb-muted">Loading…</div>
                ) : categories.length === 0 ? (
                    <div className="p-8 text-center text-pb-muted">
                        <Tag className="mx-auto mb-3 h-8 w-8" aria-hidden="true" />
                        <p>No categories yet.</p>
                    </div>
                ) : (
                    <ul className="divide-y divide-pb-border">
                        {categories.map((category) => (
                            <li key={category.id} className="p-4 hover:bg-pb-raised/50">
                                {editingId === category.id ? (
                                    <div className="space-y-3">
                                        <div className="flex gap-4">
                                            <input
                                                type="text"
                                                aria-label="Name"
                                                value={editForm.name}
                                                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                                className="flex-1 px-3 py-2 border border-pb-border rounded-lg bg-pb-surface text-pb-text focus:ring-2 focus:ring-pb-accent"
                                            />
                                            <input
                                                type="color"
                                                aria-label="Color"
                                                value={editForm.color}
                                                onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                                                className="w-10 h-10 rounded cursor-pointer"
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => handleSaveEdit(category.id)}
                                                disabled={saving}
                                                className="btn-primary min-h-11"
                                            >
                                                Save
                                            </button>
                                            <button
                                                onClick={() => setEditingId(null)}
                                                className="btn-secondary min-h-11"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-4">
                                        <div
                                            className="w-4 h-4 shrink-0 rounded-full"
                                            style={{ backgroundColor: category.color || '#666' }}
                                        />
                                        <div className="min-w-0 flex-1 break-words">
                                            <p className="font-medium text-pb-text">
                                                {category.icon && <span className="mr-2">{category.icon}</span>}
                                                {category.name}
                                            </p>
                                            <p className="text-sm text-pb-muted">/{category.slug}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => handleEdit(category)}
                                                className="btn-ghost min-h-11 min-w-11 p-2"
                                                aria-label={`Edit ${category.name}`}
                                            >
                                                <Edit2 className="w-4 h-4 text-pb-muted" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(category.id)}
                                                className="btn-ghost min-h-11 min-w-11 p-2"
                                                aria-label={`Delete ${category.name}`}
                                            >
                                                <Trash2 className="w-4 h-4 text-danger" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}
