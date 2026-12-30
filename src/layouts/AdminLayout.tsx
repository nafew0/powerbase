import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom';
import {
    LayoutDashboard,
    Users,
    FileText,
    Tag,
    Megaphone,
    ChevronLeft,
    Shield,
    Database,
    Settings,
    UserCheck,
    MailPlus,
    QrCode,
    Map,
    BadgeCheck,
    Coins,
    CalendarCheck,
    ClipboardList,
    Flag,
    BarChart3,
    BookOpen,
    CreditCard,
    Key,
    Rocket,
    Radio,
} from 'lucide-react';
import { PB_FEATURES, type PbFeature } from '../config/features';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useAdminTime } from '../features/admin-powerbase/useAdminTime';
import { PAGE_FRAME } from '@/ui';

type NavItem = {
    path: string;
    label: string;
    icon: typeof LayoutDashboard;
    end?: boolean;
    moderatorAccess?: boolean; // true = moderators can see this item
    pbFeature?: PbFeature; // PowerBase feature flag that must be on (src/config/features.ts)
};

const allNavItems: NavItem[] = [
    { path: '/admin', label: 'Today', icon: LayoutDashboard, end: true },
    { path: '/admin/metrics', label: 'Weekly metrics', icon: BarChart3, pbFeature: 'adminMetrics' },
    { path: '/admin/applications', label: 'Applications', icon: UserCheck, pbFeature: 'adminApplications' },
    { path: '/admin/invites', label: 'Invites', icon: MailPlus, pbFeature: 'adminInvites' },
    { path: '/admin/qr', label: 'QR codes', icon: QrCode, pbFeature: 'adminQr' },
    { path: '/admin/users', label: 'Members', icon: Users },
    { path: '/admin/leagues', label: 'Leagues & areas', icon: Map, pbFeature: 'adminLeagues' },
    { path: '/admin/badges', label: 'Badges', icon: BadgeCheck, pbFeature: 'adminBadges' },
    { path: '/admin/points', label: 'Points', icon: Coins, pbFeature: 'adminPoints' },
    { path: '/admin/week-one', label: 'First weeks', icon: CalendarCheck, pbFeature: 'adminWeekOne' },
    { path: '/admin/requests', label: 'Requests', icon: ClipboardList, pbFeature: 'adminRequests' },
    { path: '/admin/reports', label: 'Reports', icon: Flag, pbFeature: 'adminReports' },
    { path: '/admin/content', label: 'Content', icon: FileText, moderatorAccess: true },
    { path: '/admin/categories', label: 'Categories', icon: Tag },
    { path: '/admin/library', label: 'Library', icon: BookOpen, pbFeature: 'library' },
    { path: '/admin/announcements', label: 'Announcements', icon: Megaphone },
    { path: '/admin/backups', label: 'Backups', icon: Database },
    { path: '/admin/site-settings', label: 'Site settings', icon: Settings },
    // Roost admin pages hidden for v1 (flags off, code kept)
    { path: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard, pbFeature: 'payments' },
    { path: '/admin/activations', label: 'Activations', icon: Key, pbFeature: 'activations', moderatorAccess: true },
    { path: '/admin/showcases', label: 'Showcases', icon: Rocket, pbFeature: 'showcase', moderatorAccess: true },
    { path: '/admin/live-room', label: 'Live Room', icon: Radio, pbFeature: 'liveRoom' },
];

const navItems = allNavItems.filter((item) => !item.pbFeature || PB_FEATURES[item.pbFeature]);

// Below this width the expanded sidebar leaves too little room for the page,
// so it starts collapsed and folds again after choosing a page.
const NARROW = '(max-width: 767px)';
const isNarrow = () => typeof window !== 'undefined' && window.matchMedia(NARROW).matches;

export default function AdminLayout() {
    const [collapsed, setCollapsed] = useState(isNarrow);
    const { pathname } = useLocation();

    useEffect(() => {
        if (isNarrow()) setCollapsed(true);
    }, [pathname]);

    useEffect(() => {
        const query = window.matchMedia(NARROW);
        const onChange = (event: MediaQueryListEvent) => { if (event.matches) setCollapsed(true); };
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    }, []);
    const { isPlatformAdmin, profile } = useAuth();
    const isModerator = profile?.role === 'moderator';
    useAdminTime(isPlatformAdmin || isModerator);

    // Filter nav items based on role
    const visibleNavItems = isModerator
        ? navItems.filter((item) => item.moderatorAccess)
        : navItems;

    // Moderators landing on /admin should redirect to their first allowed page
    if (isModerator && window.location.pathname === '/admin') {
        return <Navigate to="/admin/content" replace />;
    }

    return (
        <div className="h-screen bg-gray-50 dark:bg-surface-950 flex overflow-hidden">
            {/* Phones: the open sidebar slides over the page; tapping outside closes it */}
            {!collapsed && (
                <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setCollapsed(true)}
                    className="fixed inset-0 z-30 bg-black/40 md:hidden"
                />
            )}

            {/* Sidebar - Fixed height with sticky positioning (fixed over the page on phones) */}
            <aside
                className={`bg-gray-900 dark:bg-surface-900 text-white transition-all duration-300 ${collapsed ? 'w-16' : 'w-64'
                    } flex flex-col h-screen flex-shrink-0 fixed inset-y-0 left-0 z-40 md:sticky md:top-0 md:z-auto`}
            >
                {/* Header */}
                <div className="h-16 flex items-center justify-between px-4 border-b border-gray-700 dark:border-surface-700 flex-shrink-0">
                    {!collapsed && (
                        <div className="flex items-center gap-2">
                            <Shield className="w-6 h-6 text-primary-400" />
                            <span className="font-semibold">{isPlatformAdmin ? 'Admin' : 'Moderation'}</span>
                        </div>
                    )}
                    <button
                        onClick={() => setCollapsed(!collapsed)}
                        className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
                        title={collapsed ? 'Open the menu' : 'Close the menu'}
                        aria-label={collapsed ? 'Open the menu' : 'Close the menu'}
                        aria-expanded={!collapsed}
                    >
                        <ChevronLeft
                            className={`w-5 h-5 transition-transform ${collapsed ? 'rotate-180' : ''}`}
                        />
                    </button>
                </div>

                {/* Navigation - Scrollable if needed */}
                <nav aria-label="Admin" className="flex-1 py-4 overflow-y-auto">
                    <ul className="space-y-1 px-2">
                        {visibleNavItems.map(({ path, label, icon: Icon, end }) => (
                            <li key={path}>
                                <NavLink
                                    to={path}
                                    end={end}
                                    className={({ isActive }) =>
                                        `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${isActive
                                            ? 'bg-pb-accent text-pb-on-accent'
                                            : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                                        }`
                                    }
                                    title={collapsed ? label : undefined}
                                    aria-label={collapsed ? label : undefined}
                                >
                                    <Icon className="w-5 h-5 flex-shrink-0" />
                                    {!collapsed && <span>{label}</span>}
                                </NavLink>
                            </li>
                        ))}
                    </ul>
                </nav>

                {/* Back to site - Always visible at bottom */}
                <div className="p-2 border-t border-gray-700 dark:border-surface-700 flex-shrink-0">
                    <NavLink
                        to="/"
                        className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-300 hover:bg-gray-700 hover:text-white transition-colors"
                        title={collapsed ? 'Back to PowerBase' : undefined}
                    >
                        <ChevronLeft className="w-5 h-5" />
                        {!collapsed && <span>Back to PowerBase</span>}
                    </NavLink>
                </div>
            </aside>

            {/* Main content - Scrollable independently */}
            <main className="flex-1 overflow-y-auto ml-16 md:ml-0">
                <div className={`${PAGE_FRAME} py-6 lg:py-8`}>
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
