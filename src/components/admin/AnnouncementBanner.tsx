import { useState, useEffect } from 'react';
import { X, AlertCircle, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { getActiveAnnouncements, dismissAnnouncement, getDismissedAnnouncementIds } from '../../services';
import type { Announcement, AnnouncementType } from '../../services';
import { useAuth } from '../../contexts/AuthContext';

interface AnnouncementBannerProps {
    groupId?: string | null;
}

const typeStyles: Record<AnnouncementType, { bg: string; border: string; icon: typeof Info }> = {
    info: { bg: 'bg-pb-accent/15', border: 'border-pb-accent/40', icon: Info },
    warning: { bg: 'bg-warning/15', border: 'border-warning/40', icon: AlertTriangle },
    success: { bg: 'bg-success/15', border: 'border-success/40', icon: CheckCircle },
    error: { bg: 'bg-danger/15', border: 'border-danger/40', icon: AlertCircle },
};

const typeIconColors: Record<AnnouncementType, string> = {
    info: 'text-pb-accent-text',
    warning: 'text-warning',
    success: 'text-success',
    error: 'text-danger',
};

export default function AnnouncementBanner({ groupId }: AnnouncementBannerProps) {
    const { user } = useAuth();
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadAnnouncements = async () => {
            if (!user) return;

            try {
                const [activeAnnouncements, dismissed] = await Promise.all([
                    getActiveAnnouncements(groupId || null),
                    getDismissedAnnouncementIds(user.id),
                ]);
                setAnnouncements(activeAnnouncements);
                setDismissedIds(new Set(dismissed));
            } catch (err) {
                console.error('Failed to load announcements:', err);
            } finally {
                setLoading(false);
            }
        };

        loadAnnouncements();
    }, [user, groupId]);

    const handleDismiss = async (announcementId: string) => {
        if (!user) return;

        try {
            await dismissAnnouncement(announcementId, user.id);
            setDismissedIds((prev) => new Set([...prev, announcementId]));
        } catch (err) {
            console.error('Failed to dismiss announcement:', err);
        }
    };

    if (loading) return null;

    const visibleAnnouncements = announcements.filter(
        (a) => !dismissedIds.has(a.id)
    );

    if (visibleAnnouncements.length === 0) return null;

    return (
        <div className="px-4 sm:px-6 lg:px-8 mt-4 space-y-2">
            {visibleAnnouncements.map((announcement) => {
                const style = typeStyles[announcement.type];
                const Icon = style.icon;

                return (
                    <div
                        key={announcement.id}
                        className={`${style.bg} ${style.border} border rounded-2xl px-4 py-3 flex items-start gap-3`}
                    >
                        <Icon className={`w-5 h-5 mt-0.5 flex-shrink-0 ${typeIconColors[announcement.type]}`} />
                        <div className="flex-1 min-w-0">
                            <h2 className={'font-sans text-sm font-semibold text-pb-text'}>
                                {announcement.title}
                            </h2>
                            <p className={'mt-0.5 break-words text-sm text-pb-muted'}>
                                {announcement.content}
                            </p>
                        </div>
                        {announcement.is_dismissible && (
                            <button
                                onClick={() => handleDismiss(announcement.id)}
                                className="btn-ghost -my-1.5 min-h-11 min-w-11 p-2"
                                aria-label={`Close: ${announcement.title}`}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
