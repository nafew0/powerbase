import { useState, useEffect } from 'react';
import { X, AlertCircle, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { getActiveAnnouncements, dismissAnnouncement, getDismissedAnnouncementIds } from '../../services';
import type { Announcement, AnnouncementType } from '../../services';
import { useAuth } from '../../contexts/AuthContext';
import { PAGE_FRAME } from '@/ui';

interface AnnouncementBannerProps {
    groupId?: string | null;
}

// The icon says what kind of news it is; the card itself stays calm (docs/DESIGN.md §4).
const TYPES: Record<AnnouncementType, { icon: typeof Info; color: string }> = {
    info: { icon: Info, color: 'text-pb-accent-text' },
    warning: { icon: AlertTriangle, color: 'text-warning' },
    success: { icon: CheckCircle, color: 'text-success' },
    error: { icon: AlertCircle, color: 'text-danger' },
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
                // A group's page shows its own; the community's are on Home.
                setAnnouncements(groupId ? activeAnnouncements.filter(item => item.scope === 'group') : activeAnnouncements);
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
        <div className={groupId ? `${PAGE_FRAME} mt-4 space-y-2` : 'space-y-2'}>
            {visibleAnnouncements.map((announcement) => {
                const { icon: Icon, color } = TYPES[announcement.type];
                return (
                    <section key={announcement.id} aria-label="Announcement" className="flex items-start gap-3 rounded-2xl border border-pb-accent/40 bg-pb-surface px-4 py-3">
                        <Icon className={`mt-0.5 h-5 w-5 flex-shrink-0 ${color}`} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                            <h2 className="break-words font-sans text-base font-semibold text-pb-text">{announcement.title}</h2>
                            <p className="mt-0.5 whitespace-pre-line break-words text-sm text-pb-muted">{announcement.content}</p>
                        </div>
                        {announcement.is_dismissible && (
                            <button type="button" onClick={() => handleDismiss(announcement.id)} aria-label="Close this announcement"
                                className="-mr-2 -mt-1.5 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-pb-muted hover:bg-pb-raised hover:text-pb-text">
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </section>
                );
            })}
        </div>
    );
}
