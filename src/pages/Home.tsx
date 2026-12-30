import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLiveStatus } from '@/hooks';
import LeagueFeed from '@/features/leagues/LeagueFeed';
import GameRail from '@/features/me/GameRail';
import GameStrip from '@/features/me/GameStrip';
import { AnnouncementBanner } from '@/components/admin';
import { Page } from '@/ui';
import { Radio } from 'lucide-react';

export default function Home() {
    const { profile } = useAuth();
    const { isLive, session: liveSession } = useLiveStatus();

    return (
        <Page rail={<GameRail />} railLabel="Your week" className="space-y-4">
            <AnnouncementBanner />

            {/* Live session banner */}
            {isLive && liveSession && (
                <Link
                    to="/live"
                    className="block p-4 rounded-xl bg-gradient-to-r from-red-600 to-red-500 text-white hover:from-red-700 hover:to-red-600 transition-all shadow-red-500/20"
                >
                    <div className="flex items-center gap-3">
                        <div className="flex-shrink-0 p-2 bg-white/20 rounded-lg">
                            <Radio className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-pb-surface opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-pb-surface"></span>
                                </span>
                                <span className="text-sm font-bold uppercase tracking-wide">Live Now</span>
                            </div>
                            <p className="text-sm text-white/90 font-medium truncate mt-0.5">
                                {liveSession.title}
                            </p>
                        </div>
                        <span className="flex-shrink-0 px-3 py-1.5 bg-pb-surface text-danger text-sm font-semibold rounded-lg">
                            Join
                        </span>
                    </div>
                </Link>
            )}

            <h1 className="text-2xl text-pb-text">Welcome back{profile?.display_name ? `, ${profile.display_name.split(' ')[0]}` : ''}</h1>
            <GameStrip />

            {/* Post feed (handles its own trigger and modal) */}
            <LeagueFeed />
        </Page>
    );
}
