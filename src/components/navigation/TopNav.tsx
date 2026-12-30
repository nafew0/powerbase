import { useState, useEffect, useCallback, lazy, memo, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useSidebar } from '@/contexts/SidebarContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useSiteSettings } from '@/contexts/SiteSettingsContext';
import { Search, Bell, MessageSquare, Sun, Moon, Settings, LogOut, Shield, User, HelpCircle, Volume2, VolumeX } from 'lucide-react';
import { supabase } from '@/services/supabase';
import { getUnreadMessageCount } from '@/services/unread';
import { getUnreadAlertCount } from '@/features/alerts/useAlerts';
import { PB_FEATURES } from '@/config/features';
import NotificationBadge from '@/components/notifications/NotificationBadge';
import GlobalSearch from '@/components/search/GlobalSearch';
import { Avatar } from '@/ui/Avatar';
import { LogoTile } from '@/ui/Logo';
import { PAGE_FRAME } from '@/ui/Page';
import { PointsPill } from '@/game/PointsPill';
import { useRewardContext } from '@/game/RewardProvider';
import { getNavigationItems } from './items';

// Loads when the bell is pressed
const NotificationCenter = lazy(() => import('@/components/notifications/NotificationCenter'));

const iconButton = 'relative rounded-xl p-2 text-pb-muted transition-colors hover:bg-pb-raised hover:text-pb-text';

/**
 * Top bar (docs/DESIGN.md §5): logo on phones, search, the points pill and
 * streak flame, alerts, theme, and the account menu. On phones the account
 * menu also holds the destinations that are not in the tab bar.
 */
function TopNav() {
    const { user, profile, signOut } = useAuth();
    const { isCollapsed } = useSidebar();
    const { resolvedTheme, setTheme } = useTheme();
    const { getFeatureAccess } = useSiteSettings();
    const { soundOn, setSoundOn } = useRewardContext();
    const moreItems = getNavigationItems(getFeatureAccess).filter(item => !item.tab);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
    const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
    const [unreadMessages, setUnreadMessages] = useState(0);
    const [unreadNotifications, setUnreadNotifications] = useState(0);
    const name = profile?.display_name || user?.email || 'Member';
    const isAdmin = profile?.role && ['admin', 'superadmin', 'moderator'].includes(profile.role);

    const handleSignOut = async () => {
        try {
            await signOut();
        } catch (error) {
            console.error('Error signing out:', error);
        }
    };

    useEffect(() => {
        const closeMenus = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsSearchOpen(false);
                setIsProfileMenuOpen(false);
                setIsNotificationCenterOpen(false);
            }
        };
        document.addEventListener('keydown', closeMenus);
        return () => document.removeEventListener('keydown', closeMenus);
    }, []);

    const fetchUnreadCounts = useCallback(async () => {
        if (!user) return;
        try {
            const [messageCount, notificationCount] = await Promise.all([
                PB_FEATURES.messages ? getUnreadMessageCount(user.id) : Promise.resolve(0),
                getUnreadAlertCount(user.id),
            ]);
            setUnreadMessages(messageCount);
            setUnreadNotifications(notificationCount);
        } catch (error) {
            console.error('Error fetching unread counts:', error);
        }
    }, [user]);

    useEffect(() => {
        if (!user) return;
        fetchUnreadCounts();
        const channel = supabase
            .channel(`unread-counts-${user.id}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, fetchUnreadCounts);
        if (PB_FEATURES.messages) {
            channel.on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `recipient_id=eq.${user.id}` }, fetchUnreadCounts);
        }
        channel.subscribe();
        return () => {
            supabase.removeChannel(channel);
        };
    }, [user, fetchUnreadCounts]);

    const closeMenu = () => setIsProfileMenuOpen(false);

    return (
        <header
            className={`glass fixed left-0 right-0 top-0 z-50 border-b border-pb-border transition-all duration-300 ease-out-expo ${
                isCollapsed ? 'lg:left-16' : 'lg:left-64'
            }`}
        >
            <div className={PAGE_FRAME}>
                <div className="flex h-16 items-center justify-between gap-3">
                    <Link to="/" className="flex-shrink-0 lg:hidden" aria-label="PowerBase home">
                        <LogoTile size={32} />
                    </Link>

                    <div className="hidden max-w-full flex-1 md:flex lg:max-w-3xl">
                        <GlobalSearch className="w-full" placeholder="Search members, posts and leagues" />
                    </div>

                    <div className="flex items-center gap-1">
                        <PointsPill />

                        <button
                            aria-label={isSearchOpen ? 'Close search' : 'Open search'}
                            aria-expanded={isSearchOpen}
                            onClick={() => setIsSearchOpen(!isSearchOpen)}
                            className={`${iconButton} md:hidden`}
                        >
                            <Search className="h-5 w-5" />
                        </button>

                        {PB_FEATURES.messages && (
                            <Link to="/messages" className={iconButton} title="Messages" aria-label={unreadMessages ? `Messages, ${unreadMessages > 9 ? '9+' : unreadMessages} unread` : 'Messages'}>
                                <MessageSquare className="h-5 w-5" />
                                <NotificationBadge count={unreadMessages} />
                            </Link>
                        )}

                        <div className="relative hidden lg:block">
                            <button
                                aria-label={unreadNotifications ? `Alerts, ${unreadNotifications > 9 ? '9+' : unreadNotifications} unread` : 'Alerts'}
                                aria-expanded={isNotificationCenterOpen}
                                onClick={() => setIsNotificationCenterOpen(!isNotificationCenterOpen)}
                                className={iconButton}
                            >
                                <Bell className="h-5 w-5" />
                                <NotificationBadge count={unreadNotifications} />
                            </button>
                            {isNotificationCenterOpen && <Suspense fallback={null}><NotificationCenter
                                isOpen
                                onClose={() => setIsNotificationCenterOpen(false)}
                                onNavigate={() => setIsNotificationCenterOpen(false)}
                                onUnreadCountChange={setUnreadNotifications}
                            /></Suspense>}
                        </div>

                        <button
                            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                            className={`${iconButton} hidden sm:inline-flex`}
                            title={resolvedTheme === 'dark' ? 'Switch to Day' : 'Switch to Night'}
                            aria-label={resolvedTheme === 'dark' ? 'Switch to Day theme' : 'Switch to Night theme'}
                        >
                            {resolvedTheme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                        </button>

                        <div className="relative">
                            <button
                                aria-expanded={isProfileMenuOpen}
                                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                                className="rounded-full p-0.5 transition-shadow hover:shadow-glow-gold"
                            >
                                <span className="sr-only">Account menu</span>
                                <Avatar name={name} src={profile?.avatar_url} size={36} />
                            </button>

                            {isProfileMenuOpen && (
                                <>
                                    <div className="fixed inset-0 z-40" onClick={closeMenu} />
                                    <div className="dropdown-menu right-0 top-full z-50 mt-2 w-[260px]">
                                        <div className="border-b border-pb-border px-3 py-2">
                                            <p className="font-medium text-pb-text">{name}</p>
                                            <p className="text-xs text-pb-muted">@{profile?.username || 'member'}</p>
                                        </div>
                                        <div className="py-1">
                                            <Link to="/profile" className="dropdown-item" onClick={closeMenu}>
                                                <User className="h-4 w-4" />
                                                <span>Profile</span>
                                            </Link>
                                            {moreItems.map(item => (
                                                <Link key={item.href} to={item.href} className="dropdown-item lg:hidden" onClick={closeMenu}>
                                                    <item.icon className="h-4 w-4" />
                                                    <span>{item.name}</span>
                                                </Link>
                                            ))}
                                            <Link to="/settings" className="dropdown-item" onClick={closeMenu}>
                                                <Settings className="h-4 w-4" />
                                                <span>Settings</span>
                                            </Link>
                                            <Link to={PB_FEATURES.howItWorks ? '/how-it-works' : '/guide'} className="dropdown-item" onClick={closeMenu}>
                                                <HelpCircle className="h-4 w-4" />
                                                <span>How PowerBase works</span>
                                            </Link>
                                            <button type="button" className="dropdown-item" onClick={() => setSoundOn(!soundOn)}>
                                                {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                                                <span>Sound {soundOn ? 'on' : 'off'}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="dropdown-item sm:hidden"
                                                onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                                            >
                                                {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                                                <span>{resolvedTheme === 'dark' ? 'Day theme' : 'Night theme'}</span>
                                            </button>
                                            {isAdmin && (
                                                <Link to="/admin" className="dropdown-item text-pb-accent-text" onClick={closeMenu}>
                                                    <Shield className="h-4 w-4" />
                                                    <span>Admin panel</span>
                                                </Link>
                                            )}
                                        </div>
                                        <div className="border-t border-pb-border py-1">
                                            <button onClick={handleSignOut} className="dropdown-item w-full text-danger">
                                                <LogOut className="h-4 w-4" />
                                                <span>Sign out</span>
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {isSearchOpen && (
                    <div className="border-t border-pb-border py-3 md:hidden">
                        <GlobalSearch
                            className="w-full"
                            placeholder="Search members, posts and leagues"
                            autoFocus
                            onClose={() => setIsSearchOpen(false)}
                        />
                    </div>
                )}
            </div>
        </header>
    );
}

export default memo(TopNav);
