import { useState, useEffect, useCallback } from 'react';
import { backupService, BackupInfo, BackupResult } from '@/services/backup';
import {
    RefreshCw,
    Database,
    HardDrive,
    Clock,
    CheckCircle,
    XCircle,
    AlertTriangle,
    Play,
    FileArchive,
    Download,
} from 'lucide-react';

export default function AdminBackups() {
    const [backups, setBackups] = useState<BackupInfo[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isBackingUp, setIsBackingUp] = useState(false);
    const [downloadingFile, setDownloadingFile] = useState<string | null>(null);
    const [backupResult, setBackupResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [lastBackupDetails, setLastBackupDetails] = useState<BackupResult | null>(null);

    const fetchBackups = useCallback(async () => {
        try {
            setIsLoading(true);
            const data = await backupService.listBackups();
            setBackups(data.backups);
        } catch (error) {
            console.error('Error fetching backups:', error);
            setBackupResult({ type: 'error', message: 'The list of backups did not load. The backup storage may not be set up on this server.' });
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchBackups();
    }, [fetchBackups]);

    const handleTriggerBackup = async () => {
        try {
            setIsBackingUp(true);
            setBackupResult(null);
            setLastBackupDetails(null);

            const result = await backupService.triggerBackup();

            if (result.success) {
                setBackupResult({
                    type: 'success',
                    message: `Backup completed successfully in ${result.duration?.toFixed(1)}s`,
                });
                setLastBackupDetails(result);
                await fetchBackups();
            } else {
                setBackupResult({
                    type: 'error',
                    message: result.error || 'Backup failed',
                });
            }
        } catch (error) {
            setBackupResult({
                type: 'error',
                message: error instanceof Error ? error.message : 'Failed to trigger backup',
            });
        } finally {
            setIsBackingUp(false);
        }
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const getTimeSince = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 60) return `${diffMins} minutes ago`;
        if (diffHours < 24) return `${diffHours} hours ago`;
        return `${diffDays} days ago`;
    };

    const handleDownload = async (filename: string) => {
        try {
            setDownloadingFile(filename);
            await backupService.downloadBackup(filename);
        } catch (error) {
            console.error('Download error:', error);
            setBackupResult({
                type: 'error',
                message: error instanceof Error ? error.message : 'Failed to download backup',
            });
        } finally {
            setDownloadingFile(null);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <RefreshCw className="w-8 h-8 animate-spin text-pb-accent-text" />
            </div>
        );
    }

    const latestBackup = backups[0];
    const totalSize = backups.reduce((sum, b) => sum + parseFloat(b.sizeMB), 0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl text-pb-text">Backups</h1>
                    <p className="mt-1 max-w-xl text-sm text-pb-muted">
                        Copies of the database, kept in our own storage. They hold private messages and notes, so download with care.
                    </p>
                </div>
                <button
                    onClick={fetchBackups}
                    className="btn-secondary min-h-11"
                >
                    <RefreshCw className="w-4 h-4" />
                    Refresh
                </button>
            </div>

            {/* Backup Result Message */}
            {backupResult && (
                <div
                    className={`p-4 rounded-lg flex items-center gap-3 ${
                        backupResult.type === 'success'
                            ? 'border border-success/40 bg-success/15 text-pb-text'
                            : 'border border-danger/40 bg-danger/15 text-pb-text'
                    }`}
                >
                    {backupResult.type === 'success' ? (
                        <CheckCircle className="w-5 h-5 text-success flex-shrink-0" />
                    ) : (
                        <XCircle className="w-5 h-5 text-danger flex-shrink-0" />
                    )}
                    <div>
                        <p className="font-medium">{backupResult.message}</p>
                        {lastBackupDetails && (
                            <p className="text-sm mt-1 text-pb-muted">
                                File: {lastBackupDetails.filename} ({((lastBackupDetails.size || 0) / (1024 * 1024)).toFixed(2)} MB)
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="card p-6">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-pb-accent/15 rounded-lg">
                            <Database className="w-6 h-6 text-pb-accent-text" />
                        </div>
                        <div>
                            <p className="text-2xl font-semibold text-pb-text">{backups.length}</p>
                            <p className="text-sm text-pb-muted">Backups</p>
                        </div>
                    </div>
                </div>

                <div className="card p-6">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-pb-accent/15 rounded-lg">
                            <HardDrive className="w-6 h-6 text-pb-accent-text" />
                        </div>
                        <div>
                            <p className="text-2xl font-semibold text-pb-text">
                                {totalSize.toFixed(1)} MB
                            </p>
                            <p className="text-sm text-pb-muted">Storage used</p>
                        </div>
                    </div>
                </div>

                <div className="card p-6">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-pb-accent/15 rounded-lg">
                            <Clock className="w-6 h-6 text-pb-accent-text" />
                        </div>
                        <div>
                            <p className="text-2xl font-semibold text-pb-text">
                                {latestBackup ? getTimeSince(latestBackup.createdAt) : 'Never'}
                            </p>
                            <p className="text-sm text-pb-muted">Latest backup</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Trigger Backup */}
            <div className="card p-6">
                <h2 className="text-lg font-semibold text-pb-text mb-4">Make a backup</h2>
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <button
                        onClick={handleTriggerBackup}
                        disabled={isBackingUp}
                        className="btn-primary min-h-11 w-full sm:w-auto"
                    >
                        {isBackingUp ? (
                            <>
                                <RefreshCw className="w-5 h-5 animate-spin" />
                                Working…
                            </>
                        ) : (
                            <>
                                <Play className="w-5 h-5" />
                                Back up now
                            </>
                        )}
                    </button>
                    <p className="text-sm text-pb-muted">
                        Takes a few minutes. You can keep working.
                    </p>
                </div>

                {/* Auto-backup info */}
                <div className="mt-4 p-4 bg-pb-accent/15 rounded-lg border border-pb-accent/40">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-pb-accent-text flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-pb-text">
                            <p className="font-medium">Automatic backups</p>
                            <p className="mt-1 text-pb-muted">
                                They are set up on the server by a programmer, and so is how long backups are kept. Uploaded photos and videos are not in these copies.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Backup List */}
            <div className="card p-6">
                <h2 className="text-lg font-semibold text-pb-text mb-4">Earlier backups</h2>

                {backups.length === 0 ? (
                    <div className="text-center py-12">
                        <FileArchive className="w-8 h-8 text-pb-muted mx-auto mb-3" />
                        <p className="text-pb-muted">No backups yet.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-pb-border">
                                    <th className="text-left py-3 px-4 text-sm font-medium text-pb-muted">
                                        Filename
                                    </th>
                                    <th className="text-left py-3 px-4 text-sm font-medium text-pb-muted">
                                        Size
                                    </th>
                                    <th className="text-left py-3 px-4 text-sm font-medium text-pb-muted">
                                        Created
                                    </th>
                                    <th className="text-left py-3 px-4 text-sm font-medium text-pb-muted">
                                        Age
                                    </th>
                                    <th className="text-right py-3 px-4 text-sm font-medium text-pb-muted">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {backups.map((backup, index) => (
                                    <tr
                                        key={backup.filename}
                                        className={`border-b border-pb-border ${
                                            index === 0 ? 'bg-success/15' : ''
                                        }`}
                                    >
                                        <td className="py-3 px-4">
                                            <div className="flex items-center gap-2">
                                                <FileArchive className="w-4 h-4 text-pb-muted" />
                                                <code className="text-sm text-pb-text font-mono">
                                                    {backup.filename}
                                                </code>
                                                {index === 0 && (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-success/15 text-success">
                                                        Latest
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="text-sm text-pb-muted">
                                                {backup.sizeMB} MB
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="text-sm text-pb-muted">
                                                {formatDate(backup.createdAt)}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="text-sm text-pb-muted">
                                                {getTimeSince(backup.createdAt)}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <button
                                                onClick={() => handleDownload(backup.filename)}
                                                disabled={downloadingFile === backup.filename}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-pb-accent-text hover:bg-pb-accent/15 rounded-lg transition-colors disabled:opacity-50"
                                                title="Download backup"
                                            >
                                                {downloadingFile === backup.filename ? (
                                                    <RefreshCw className="w-4 h-4 animate-spin" />
                                                ) : (
                                                    <Download className="w-4 h-4" />
                                                )}
                                                Download
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
