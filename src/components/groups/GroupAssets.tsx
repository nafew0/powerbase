import { askFirst, tell } from '@/ui';
import { useState, useEffect, useCallback } from 'react';
import { Upload, Download, Trash2, FileText, File, Image, Video, Loader2, Eye } from 'lucide-react';
import { getGroupAssets, deleteGroupAsset } from '@/services/group';
import type { GroupRole } from '@/types';
import UploadAssetsModal from './UploadAssetsModal';
import MarkdownPreviewModal from './MarkdownPreviewModal';
import { getSignedDownloadUrl } from '@/services/s3';

interface GroupAssetsProps {
    groupId: string;
    userRole: GroupRole | null;
}

export default function GroupAssets({ groupId, userRole }: GroupAssetsProps) {
    const [assets, setAssets] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [previewFile, setPreviewFile] = useState<{ url: string; name: string } | null>(null);

    const canUpload = userRole && (userRole === 'admin' || userRole === 'moderator');

    const openAsset = async (url: string, name: string, preview: boolean) => {
        try {
            const resolved = await getSignedDownloadUrl(url);
            if (preview) setPreviewFile({ url: resolved, name });
            else window.open(resolved, '_blank', 'noopener,noreferrer');
        } catch {
            tell('This file is not available, or you no longer have access.', { bad: true });
        }
    };

    const loadAssets = useCallback(async () => {
        try {
            setIsLoading(true);
            const data = await getGroupAssets(groupId);
            // Filter out any items where the asset relation is null (RLS issue)
            setAssets(data.filter((item) => item.asset !== null));
        } catch (error) {
            console.error('Error loading assets:', error);
        } finally {
            setIsLoading(false);
        }
    }, [groupId]);

    useEffect(() => {
        void loadAssets();
    }, [loadAssets]);

    const handleDelete = async (assetId: string) => {
        if (!await askFirst({ title: 'Delete this file?', text: 'Members can no longer open it. This cannot be undone.', action: 'Delete', danger: true })) return;

        try {
            setDeletingId(assetId);
            await deleteGroupAsset(assetId);
            setAssets((prev) => prev.filter((a) => a.id !== assetId));
        } catch (error) {
            console.error('Error deleting asset:', error);
            tell('The file was not deleted.', { bad: true });
        } finally {
            setDeletingId(null);
        }
    };

    const getFileIcon = (assetType: string) => {
        switch (assetType) {
            case 'image':
                return <Image className="w-5 h-5 text-pb-accent-text" />;
            case 'video':
                return <Video className="w-5 h-5 text-pb-accent-text" />;
            case 'document':
                return <FileText className="w-5 h-5 text-danger" />;
            default:
                return <File className="w-5 h-5 text-pb-muted" />;
        }
    };

    const formatFileSize = (bytes: number | null) => {
        if (!bytes) return 'N/A';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const isMarkdownFile = (mimeType: string, filename: string) => {
        return (
            mimeType === 'text/markdown' ||
            mimeType === 'text/x-markdown' ||
            filename.toLowerCase().endsWith('.md')
        );
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-pb-accent-text" />
            </div>
        );
    }

    return (
        <div className="p-2 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-pb-text">Course Materials</h2>
                    <p className="text-sm text-pb-muted mt-1">
                        {assets.length} {assets.length === 1 ? 'file' : 'files'} uploaded
                    </p>
                </div>
                {canUpload && (
                    <button
                        onClick={() => setShowUploadModal(true)}
                        className="btn-primary min-h-11"
                    >
                        <Upload className="w-4 h-4" />
                        Upload Files
                    </button>
                )}
            </div>

            {/* Assets Table */}
            {assets.length === 0 ? (
                <div className="text-center py-12 bg-pb-raised/50 rounded-lg border-2 border-dashed border-pb-border">
                    <FileText className="w-12 h-12 mx-auto text-pb-muted mb-3" />
                    <h3 className="text-lg font-medium text-pb-text mb-1">No materials yet</h3>
                    <p className="text-sm text-pb-muted mb-4">
                        {canUpload
                            ? 'Upload course materials, PDFs, documents, and resources for students.'
                            : 'Course materials will appear here when uploaded by instructors.'}
                    </p>
                    {canUpload && (
                        <button
                            onClick={() => setShowUploadModal(true)}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-pb-surface border border-pb-border rounded-lg text-pb-text font-medium hover:bg-pb-raised/50 transition-colors"
                        >
                            <Upload className="w-4 h-4" />
                            Upload Your First File
                        </button>
                    )}
                </div>
            ) : (
                <div className="card overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-pb-raised/50 border-b border-pb-border">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-pb-muted uppercase tracking-wider">
                                        Name
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-pb-muted uppercase tracking-wider">
                                        Type
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-pb-muted uppercase tracking-wider">
                                        Size
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-pb-muted uppercase tracking-wider">
                                        Date
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-pb-muted uppercase tracking-wider">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-pb-border">
                                {assets.map((item) => (
                                    <tr key={item.id} className="hover:bg-pb-raised/50 transition-colors">
                                        <td className="px-2 py-4">
                                            <div className="flex items-center gap-3 max-w-64">
                                                {getFileIcon(item.asset.asset_type)}
                                                <span className="text-xs font-medium text-pb-text">
                                                    {item.asset.filename}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-2 py-4">
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-pb-raised text-pb-text capitalize">
                                                {item.asset.asset_type}
                                            </span>
                                        </td>
                                        <td className="px-2 py-4 text-xs text-pb-muted">
                                            {formatFileSize(item.asset.file_size)}
                                        </td>
                                        <td className="px-2 py-4 text-xs text-pb-muted">
                                            {formatDate(item.created_at)}
                                        </td>
                                        <td className="px-2 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {isMarkdownFile(item.asset.mime_type, item.asset.filename) && (
                                                    <button
                                                        onClick={() => openAsset(item.asset.file_url, item.asset.filename, true)}
                                                        className="p-2 text-pb-muted hover:text-pb-accent-text hover:bg-pb-accent/15 rounded-lg transition-colors"
                                                        title="Preview"
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => openAsset(item.asset.file_url, item.asset.filename, false)}
                                                    className="p-2 text-pb-muted hover:text-pb-accent-text hover:bg-pb-accent/15 rounded-lg transition-colors"
                                                    title="Download"
                                                >
                                                    <Download className="w-4 h-4" />
                                                </button>
                                                {canUpload && (
                                                    <button
                                                        onClick={() => handleDelete(item.id)}
                                                        disabled={deletingId === item.id}
                                                        className="p-2 text-pb-muted hover:text-danger hover:bg-danger/15 rounded-lg transition-colors disabled:opacity-50"
                                                        title="Delete"
                                                    >
                                                        {deletingId === item.id ? (
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                        ) : (
                                                            <Trash2 className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Upload Modal */}
            <UploadAssetsModal
                isOpen={showUploadModal}
                groupId={groupId}
                onClose={() => setShowUploadModal(false)}
                onSuccess={() => {
                    loadAssets();
                    setShowUploadModal(false);
                }}
            />

            {/* Markdown Preview Modal */}
            <MarkdownPreviewModal
                isOpen={!!previewFile}
                fileUrl={previewFile?.url || ''}
                fileName={previewFile?.name || ''}
                onClose={() => setPreviewFile(null)}
            />
        </div>
    );
}
