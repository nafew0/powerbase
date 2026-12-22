import { PB_FEATURES } from '@/config/features';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Lock, Globe, Upload, Loader2, Crown, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { createGroup, updateGroup, generateSlug, isSlugAvailable } from '@/services/group';
import { uploadImage } from '@/services/s3';
import { groupKind, kindWords, type GroupKind } from '@/lib/groupKind';
import type { Group, GroupInsert, GroupUpdate } from '@/types';

interface CreateGroupModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (group: Group) => void;
    editingGroup?: Group | null;
    /** What a new group becomes; an existing one keeps its kind. */
    kind?: GroupKind;
}

export default function CreateGroupModal({
    isOpen,
    onClose,
    onSuccess,
    editingGroup = null,
    kind: newKind = 'league',
}: CreateGroupModalProps) {
    const { user } = useAuth();
    const kind = editingGroup ? groupKind(editingGroup) : newKind;
    const words = kindWords(kind);
    const [name, setName] = useState('');
    const [slug, setSlug] = useState('');
    const [description, setDescription] = useState('');
    const [isPrivate, setIsPrivate] = useState(false);
    const [isPremiumGroup, setIsPremiumGroup] = useState(false);
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const [coverFile, setCoverFile] = useState<File | null>(null);
    const [coverPreview, setCoverPreview] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [slugError, setSlugError] = useState<string | null>(null);

    const isEditing = !!editingGroup;

    // Reset form when modal opens/closes
    useEffect(() => {
        if (isOpen) {
            if (editingGroup) {
                setName(editingGroup.name);
                setSlug(editingGroup.slug);
                setDescription(editingGroup.description || '');
                setIsPrivate(editingGroup.is_private ?? false);
                setIsPremiumGroup(editingGroup.is_premium ?? false);
                setAvatarPreview(editingGroup.avatar_url);
                setCoverPreview(editingGroup.cover_url);
            } else {
                setName('');
                setSlug('');
                setDescription('');
                setIsPrivate(false);
                setIsPremiumGroup(false);
                setAvatarPreview(null);
                setCoverPreview(null);
            }
            setAvatarFile(null);
            setCoverFile(null);
            setError(null);
            setSlugError(null);
        }
    }, [isOpen, editingGroup]);

    // Auto-generate slug from name
    useEffect(() => {
        if (!isEditing && name) {
            const newSlug = generateSlug(name);
            setSlug(newSlug);
        }
    }, [name, isEditing]);

    // Validate slug availability
    useEffect(() => {
        const validateSlug = async () => {
            if (!slug) {
                setSlugError(null);
                return;
            }

            try {
                const available = await isSlugAvailable(slug, editingGroup?.id);
                if (!available) {
                    setSlugError('This URL is already taken');
                } else {
                    setSlugError(null);
                }
            } catch {
                // Ignore errors during validation
            }
        };

        const timeout = setTimeout(validateSlug, 300);
        return () => clearTimeout(timeout);
    }, [slug, editingGroup?.id]);

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setAvatarFile(file);
            setAvatarPreview(URL.createObjectURL(file));
        }
    };

    const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setCoverFile(file);
            setCoverPreview(URL.createObjectURL(file));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;
        if (slugError) return;

        setError(null);
        setIsSubmitting(true);

        try {
            // Upload images if provided
            let avatarUrl = editingGroup?.avatar_url || null;
            let coverUrl = editingGroup?.cover_url || null;

            if (avatarFile) {
                const result = await uploadImage(avatarFile);
                avatarUrl = result.url;
            }

            if (coverFile) {
                const result = await uploadImage(coverFile);
                coverUrl = result.url;
            }

            let group: Group;

            if (isEditing && editingGroup) {
                const updates: GroupUpdate = {
                    name,
                    slug,
                    description: description || null,
                    is_private: isPrivate,
                    is_premium: isPremiumGroup,
                    avatar_url: avatarUrl,
                    cover_url: coverUrl,
                };
                group = await updateGroup(editingGroup.id, updates);
            } else {
                const newGroup: GroupInsert = {
                    name,
                    slug,
                    description: description || null,
                    is_private: isPrivate,
                    is_premium: isPremiumGroup,
                    avatar_url: avatarUrl,
                    cover_url: coverUrl,
                    created_by: user.id,
                    kind,
                    ...(kind === 'classroom' ? { layout_mode: 'learn' } : {}),
                };
                group = await createGroup(newGroup);
            }

            onSuccess(group);
            onClose();
        } catch (err) {
            console.error('Error saving group:', err);
            setError(err instanceof Error ? err.message : 'Failed to save group');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div role="dialog" aria-modal="true" aria-label={isEditing ? `Edit ${words.One}` : `Create New ${words.One}`} className="bg-pb-surface rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-pb-border">
                    <h2 className="text-xl font-semibold text-pb-text">
                        {isEditing ? `Edit ${words.One}` : `Create New ${words.One}`}
                    </h2>
                    <button
                        onClick={onClose}
                        aria-label={`Close ${words.one} dialog`}
                        className="p-2 hover:bg-pb-raised rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5 text-pb-muted" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                    {error && (
                        <div className="p-4 bg-danger/15 border border-danger/40 rounded-lg text-danger text-sm">
                            {error}
                        </div>
                    )}

                    {/* Cover image upload */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-2">
                            Cover Image
                        </label>
                        <div className="relative h-32 bg-pb-raised rounded-lg overflow-hidden">
                            {coverPreview ? (
                                <img
                                    src={coverPreview}
                                    alt="Cover preview"
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-pb-muted">
                                    <Upload className="w-8 h-8" />
                                </div>
                            )}
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleCoverChange}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                        </div>
                    </div>

                    {/* Avatar upload */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-2">
                            {words.One} Avatar
                        </label>
                        <div className="flex items-center gap-4">
                            <div className="relative w-20 h-20 bg-pb-raised rounded-xl overflow-hidden">
                                {avatarPreview ? (
                                    <img
                                        src={avatarPreview}
                                        alt="Avatar preview"
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-pb-muted">
                                        <Upload className="w-6 h-6" />
                                    </div>
                                )}
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleAvatarChange}
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                />
                            </div>
                            <p className="text-sm text-pb-muted">
                                Click to upload a {words.one} avatar
                            </p>
                        </div>
                    </div>

                    {/* League name */}
                    <div>
                        <label htmlFor="name" className="block text-sm font-medium text-pb-text mb-2">
                            {words.One} Name *
                        </label>
                        <input
                            type="text"
                            id="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={kind === 'classroom' ? 'e.g., Sales basics' : 'e.g., JavaScript Developers'}
                            className="input"
                            required
                            minLength={2}
                            maxLength={100}
                        />
                    </div>

                    {/* Slug */}
                    <div>
                        <label htmlFor="slug" className="block text-sm font-medium text-pb-text mb-2">
                            URL
                        </label>
                        <div className="flex items-center">
                            <span className="text-pb-muted text-sm mr-1">{words.base}/</span>
                            <input
                                type="text"
                                id="slug"
                                value={slug}
                                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                                placeholder={kind === 'classroom' ? 'sales-basics' : 'javascript-developers'}
                                className={`flex-1 px-4 py-2.5 border rounded-lg bg-pb-surface text-pb-text focus:outline-none focus:ring-2 focus:ring-pb-accent focus:border-transparent ${slugError ? 'border-danger/40' : 'border-pb-border'
                                    }`}
                                required
                            />
                        </div>
                        {slugError && (
                            <p className="mt-1 text-sm text-danger">{slugError}</p>
                        )}
                    </div>

                    {/* Description */}
                    <div>
                        <label htmlFor="description" className="block text-sm font-medium text-pb-text mb-2">
                            Description
                        </label>
                        <textarea
                            id="description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder={kind === 'classroom' ? 'What will members learn here?' : 'What is this league about?'}
                            rows={3}
                            className="input resize-none"
                        />
                    </div>

                    {/* Privacy toggle */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-3">
                            Privacy
                        </label>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setIsPrivate(false)}
                                className={`flex-1 flex items-center gap-3 p-4 rounded-lg border-2 transition-colors ${!isPrivate
                                    ? 'border-pb-accent bg-pb-accent/15'
                                    : 'border-pb-border hover:border-pb-border'
                                    }`}
                            >
                                <Globe className={`w-5 h-5 ${!isPrivate ? 'text-pb-accent-text' : 'text-pb-muted'}`} />
                                <div className="text-left">
                                    <p className={`font-medium ${!isPrivate ? 'text-pb-accent-text' : 'text-pb-text'}`}>
                                        Public
                                    </p>
                                    <p className="text-xs text-pb-muted">{kind === 'classroom' ? 'Every member can open it' : 'Anyone can find and join'}</p>
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsPrivate(true)}
                                className={`flex-1 flex items-center gap-3 p-4 rounded-lg border-2 transition-colors ${isPrivate
                                    ? 'border-pb-accent bg-pb-accent/15'
                                    : 'border-pb-border hover:border-pb-border'
                                    }`}
                            >
                                <Lock className={`w-5 h-5 ${isPrivate ? 'text-pb-accent-text' : 'text-pb-muted'}`} />
                                <div className="text-left">
                                    <p className={`font-medium ${isPrivate ? 'text-pb-accent-text' : 'text-pb-text'}`}>
                                        Private
                                    </p>
                                    <p className="text-xs text-pb-muted">Invite only</p>
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* Access Type toggle (Free/Premium) */}
                    {PB_FEATURES.payments && (<div>
                        <label className="block text-sm font-medium text-pb-text mb-3">
                            Access Type
                        </label>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setIsPremiumGroup(false)}
                                className={`flex-1 flex items-center gap-3 p-4 rounded-lg border-2 transition-colors ${!isPremiumGroup
                                    ? 'border-pb-accent bg-pb-accent/15'
                                    : 'border-pb-border hover:border-pb-border'
                                    }`}
                            >
                                <Users className={`w-5 h-5 ${!isPremiumGroup ? 'text-pb-accent-text' : 'text-pb-muted'}`} />
                                <div className="text-left">
                                    <p className={`font-medium ${!isPremiumGroup ? 'text-pb-accent-text' : 'text-pb-text'}`}>
                                        Free Access
                                    </p>
                                    <p className="text-xs text-pb-muted">All members can join</p>
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsPremiumGroup(true)}
                                className={`flex-1 flex items-center gap-3 p-4 rounded-lg border-2 transition-colors ${isPremiumGroup
                                    ? 'border-warning bg-warning/15'
                                    : 'border-pb-border hover:border-pb-border'
                                    }`}
                            >
                                <Crown className={`w-5 h-5 ${isPremiumGroup ? 'text-warning' : 'text-pb-muted'}`} />
                                <div className="text-left">
                                    <p className={`font-medium ${isPremiumGroup ? 'text-warning' : 'text-pb-text'}`}>
                                        Premium Only
                                    </p>
                                    <p className="text-xs text-pb-muted">Premium members only</p>
                                </div>
                            </button>
                        </div>
                    </div>)}

                    {/* Submit button */}
                    <div className="flex gap-3 pt-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-4 py-2.5 border border-pb-border rounded-lg text-pb-text font-medium hover:bg-pb-raised/50 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting || !name || !slug || !!slugError}
                            className="btn-primary min-h-11 flex-1"
                        >
                            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                            {isEditing ? 'Save Changes' : `Create ${words.One}`}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
