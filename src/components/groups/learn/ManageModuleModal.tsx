import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, Image as ImageIcon } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { createModule, updateModule } from '@/services/module';
import { uploadImage } from '@/services/s3';
import type { Module } from '@/types';

interface ManageModuleModalProps {
    isOpen: boolean;
    groupId: string;
    onClose: () => void;
    onSuccess: () => void;
    editingModule?: Module | null;
    nextOrder?: number;
}

export default function ManageModuleModal({
    isOpen,
    groupId,
    onClose,
    onSuccess,
    editingModule,
    nextOrder = 0,
}: ManageModuleModalProps) {
    const { user } = useAuth();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [thumbnailUrl, setThumbnailUrl] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const isEditing = !!editingModule;

    useEffect(() => {
        if (isOpen) {
            if (editingModule) {
                setTitle(editingModule.title);
                setDescription(editingModule.description || '');
                setThumbnailUrl(editingModule.thumbnail_url || '');
            } else {
                setTitle('');
                setDescription('');
                setThumbnailUrl('');
            }
            setError(null);
        }
    }, [isOpen, editingModule]);

    // Handle escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        if (isOpen) document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            setIsUploading(true);
            setError(null);
            const result = await uploadImage(file);
            setThumbnailUrl(result.url);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to upload image');
        } finally {
            setIsUploading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !title.trim()) return;

        try {
            setIsSubmitting(true);
            setError(null);

            if (isEditing && editingModule) {
                await updateModule(editingModule.id, {
                    title: title.trim(),
                    description: description.trim() || null,
                    thumbnail_url: thumbnailUrl || null,
                });
            } else {
                await createModule({
                    group_id: groupId,
                    title: title.trim(),
                    description: description.trim() || null,
                    thumbnail_url: thumbnailUrl || null,
                    display_order: nextOrder,
                    created_by: user.id,
                });
            }

            onSuccess();
        } catch (err) {
            console.error('Error saving module:', err);
            setError(err instanceof Error ? err.message : 'Failed to save module');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return createPortal(
        <div
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={isEditing ? 'Edit Module' : 'Create Module'}
                className="bg-pb-surface rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-pb-border">
                    <h2 className="text-lg font-semibold text-pb-text">
                        {isEditing ? 'Edit Module' : 'Create Module'}
                    </h2>
                    <button
                        onClick={onClose}
                        aria-label="Close module dialog"
                        className="p-1.5 text-pb-muted hover:text-pb-muted hover:bg-pb-raised rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    {/* Thumbnail */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-2">
                            Thumbnail
                        </label>
                        {thumbnailUrl ? (
                            <div className="relative w-full h-40 rounded-lg overflow-hidden border border-pb-border">
                                <img
                                    src={thumbnailUrl}
                                    alt="Module thumbnail"
                                    className="w-full h-full object-cover"
                                />
                                <button
                                    type="button"
                                    onClick={() => setThumbnailUrl('')}
                                    className="absolute top-2 right-2 p-1 bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={isUploading}
                                className="w-full h-40 rounded-lg border-2 border-dashed border-pb-border hover:border-pb-accent flex flex-col items-center justify-center gap-2 transition-colors"
                            >
                                {isUploading ? (
                                    <Loader2 className="w-6 h-6 text-pb-accent-text animate-spin" />
                                ) : (
                                    <>
                                        <ImageIcon className="w-8 h-8 text-pb-muted" />
                                        <span className="text-sm text-pb-muted">
                                            Click to upload thumbnail
                                        </span>
                                    </>
                                )}
                            </button>
                        )}
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleThumbnailUpload}
                            className="hidden"
                        />
                    </div>

                    {/* Title */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-1.5">
                            Title <span className="text-danger">*</span>
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Getting Started"
                            className="input"
                            required
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <label className="block text-sm font-medium text-pb-text mb-1.5">
                            Description
                        </label>
                        <textarea
 aria-label="Description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="What will students learn in this module?"
                            rows={3}
                            className="input resize-none"
                        />
                    </div>

                    {/* Error */}
                    {error && (
                        <p className="text-sm text-danger">{error}</p>
                    )}

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-medium text-pb-text hover:bg-pb-raised rounded-lg transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting || !title.trim()}
                            className="btn-primary min-h-11"
                        >
                            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                            {isEditing ? 'Save Changes' : 'Create Module'}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
