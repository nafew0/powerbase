import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { APP_CONFIG } from '@/config/app';
import { DESKTOP, useLiveStatus, useMediaQuery } from '@/hooks';
import LeagueFeed from '@/features/leagues/LeagueFeed';
import GameRail from '@/features/me/GameRail';
import GameStrip from '@/features/me/GameStrip';
import { AnnouncementBanner } from '@/components/admin';
import { Radio } from 'lucide-react';

export default function Home() {
    const { profile } = useAuth();
    const { isLive, session: liveSession } = useLiveStatus();
    // Phones get the strip instead, and none of the rail's requests.
    const isDesktop = useMediaQuery(DESKTOP);

    return (
        <>
            {isDesktop && (
                <aside
                    aria-label="Your week"
                    className={`fixed ${APP_CONFIG.demo.enabled ? 'top-28 h-[calc(100vh-7rem)]' : 'top-16 h-[calc(100vh-4rem)]'} right-0 w-80 space-y-4 overflow-y-auto border-l border-pb-border p-4 scrollbar-thin`}
                >
                    <GameRail />
                </aside>
            )}

            {/* Main feed area - leaves space for fixed right sidebar on desktop */}
            <div className="lg:mr-80">
                {/* Announcements */}
                <div className="mx-auto max-w-2xl"><AnnouncementBanner /></div>

                {/* Live session banner */}
                {isLive && liveSession && (
                    <Link
                        to="/live"
                        className="block mx-4 sm:mx-6 lg:mx-8 mt-4 p-4 rounded-xl bg-gradient-to-r from-red-600 to-red-500 text-white hover:from-red-700 hover:to-red-600 transition-all shadow-red-500/20"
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

                <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6 lg:py-8">
                    <h1 className="text-2xl text-pb-text">Welcome back{profile?.display_name ? `, ${profile.display_name.split(' ')[0]}` : ''}</h1>
                    <GameStrip />

                    {/* Post feed (handles its own trigger and modal) */}
                    <LeagueFeed />
                </div>
            </div>
        </>
    );
}
