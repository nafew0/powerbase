import { useLayoutEffect } from 'react';
import { NavigationType, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import TopNav from '@/components/navigation/TopNav';
import SideNav from '@/components/navigation/SideNav';
import BottomTabBar from '@/components/navigation/BottomTabBar';
import { usePresence } from '@/hooks';
import { SidebarProvider, useSidebar } from '@/contexts';
import { useAuth } from '@/contexts/AuthContext';
import { APP_CONFIG } from '@/config/app';
import { RewardProvider } from '@/game/RewardProvider';
import { useRewards } from '@/game/useRewards';

/** Plays rewards from the points engine's realtime rows (docs/REWARD_CONTRACT.md). */
function LiveRewards() {
    const { user } = useAuth();
    useRewards(user?.id);
    return null;
}

/** A new page starts at its top. Going back keeps what the browser remembers. */
function useTopOfPage() {
    const { pathname } = useLocation();
    const how = useNavigationType();
    useLayoutEffect(() => { if (how !== NavigationType.Pop) window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname, how]);
}

function MainLayoutContent() {
    const { isCollapsed } = useSidebar();
    useTopOfPage();
    const isMessages = useLocation().pathname.startsWith('/messages');

    return (
        <div className="min-h-screen">
            {/* Desktop navigation (1024 px and up) */}
            <SideNav />

            {/* Top bar: logo, search, points, streak, account */}
            <TopNav />

            <main
                className={`
                    pt-16 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0
                    ${isMessages ? 'h-[100dvh] flex flex-col' : ''} transition-all duration-300 ease-out-expo
                    ${isCollapsed ? 'lg:pl-16' : 'lg:pl-64'}
                `}
            >
                {APP_CONFIG.demo.enabled && <div role="note" className="border-b border-primary-200 bg-primary-50 flex-shrink-0 px-4 py-3 text-center text-sm text-primary-900 dark:border-primary-800 dark:bg-primary-950 dark:text-primary-100">Read-only demo · Sample content</div>}
                <Outlet />
            </main>

            {/* Phone and tablet tab bar (below 1024 px) */}
            <BottomTabBar />
        </div>
    );
}

export default function MainLayout() {
    // Track user's online presence
    usePresence();

    return (
        <SidebarProvider>
            <RewardProvider>
                <LiveRewards />
                <MainLayoutContent />
            </RewardProvider>
        </SidebarProvider>
    );
}
