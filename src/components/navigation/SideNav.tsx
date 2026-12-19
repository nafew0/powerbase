import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAuth } from '@/contexts/AuthContext';
import { useSidebar } from '@/contexts/SidebarContext';
import { useSiteSettings } from '@/contexts/SiteSettingsContext';
import { Settings, Shield, LogOut, ChevronLeft, ChevronRight } from 'lucide-react';
import { Avatar } from '@/ui/Avatar';
import { Logo, LogoTile } from '@/ui/Logo';
import { EASE } from '@/ui/tokens';
import { getNavigationItems } from './items';

function isActivePath(pathname: string, href: string) {
    return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

/** Desktop navigation, 1024 px and up (docs/DESIGN.md §5). */
export default function SideNav() {
    const { user, profile, signOut } = useAuth();
    const location = useLocation();
    const { isCollapsed, toggleSidebar } = useSidebar();
    const { getFeatureAccess } = useSiteSettings();
    const navItems = getNavigationItems(getFeatureAccess);
    const isAdmin = profile?.role && ['admin', 'superadmin', 'moderator'].includes(profile.role);
    const name = profile?.display_name || user?.email || 'Member';

    const handleSignOut = async () => {
        try {
            await signOut();
        } catch (error) {
            console.error('Error signing out:', error);
        }
    };

    const itemClass = (active: boolean) =>
        `relative flex items-center rounded-xl text-sm font-medium transition-colors duration-200 ${
            isCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
        } ${active ? 'text-pb-accent-text' : 'text-pb-muted hover:bg-pb-raised/60 hover:text-pb-text'}`;

    return (
        <aside
            className={`glass fixed bottom-0 left-0 top-0 z-40 hidden flex-col border-r border-pb-border transition-all duration-300 ease-out-expo lg:flex ${
                isCollapsed ? 'w-16' : 'w-64'
            }`}
        >
            <div className={`flex h-16 items-center border-b border-pb-border ${isCollapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
                <Link to="/" aria-label="PowerBase home">
                    {isCollapsed ? <LogoTile size={30} /> : <Logo size={34} />}
                </Link>
                {!isCollapsed && (
                    <button onClick={toggleSidebar} className="btn-ghost p-1.5" title="Collapse sidebar" aria-label="Collapse sidebar">
                        <ChevronLeft className="h-5 w-5" />
                    </button>
                )}
            </div>

            {isCollapsed && (
                <div className="border-b border-pb-border px-2 py-3">
                    <button onClick={toggleSidebar} className="btn-ghost w-full p-2" title="Expand sidebar" aria-label="Expand sidebar">
                        <ChevronRight className="h-5 w-5" />
                    </button>
                </div>
            )}

            <nav aria-label="Main" className={`flex-1 overflow-y-auto py-4 ${isCollapsed ? 'px-2' : 'px-3'}`}>
                <div className="space-y-1">
                    {navItems.map(item => {
                        const active = isActivePath(location.pathname, item.href);
                        return (
                            <Link
                                key={item.name}
                                to={item.href}
                                title={isCollapsed ? item.name : undefined}
                                aria-current={active ? 'page' : undefined}
                                className={itemClass(active)}
                            >
                                {active && (
                                    <motion.span
                                        layoutId="sidenav-active"
                                        className="absolute inset-0 rounded-xl border border-primary-500/40 bg-pb-accent/10"
                                        transition={{ duration: 0.42, ease: EASE.out }}
                                    />
                                )}
                                <item.icon className="relative h-5 w-5 flex-shrink-0" />
                                {!isCollapsed && <span className="relative">{item.name}</span>}
                            </Link>
                        );
                    })}
                </div>

                {isAdmin && (
                    <div className="mt-6 border-t border-pb-border pt-6">
                        {!isCollapsed && <p className="eyebrow mb-2 px-3">Admin</p>}
                        <Link
                            to="/admin"
                            title={isCollapsed ? 'Admin panel' : undefined}
                            className={itemClass(location.pathname.startsWith('/admin'))}
                        >
                            <Shield className="h-5 w-5 flex-shrink-0" />
                            {!isCollapsed && <span>Admin panel</span>}
                        </Link>
                    </div>
                )}
            </nav>

            <div className={`border-t border-pb-border ${isCollapsed ? 'p-2' : 'p-3'}`}>
                {isCollapsed ? (
                    <div className="flex flex-col items-center gap-2">
                        <Link to="/profile" title={name}>
                            <Avatar name={name} src={profile?.avatar_url} size={40} />
                        </Link>
                        <Link to="/settings" title="Settings" className="btn-ghost p-2">
                            <Settings className="h-4 w-4" />
                        </Link>
                        <button onClick={handleSignOut} title="Sign out" className="btn-ghost p-2 text-danger">
                            <LogOut className="h-4 w-4" />
                        </button>
                    </div>
                ) : (
                    <Link to="/profile" className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-pb-raised/60">
                        <Avatar name={name} src={profile?.avatar_url} size={40} />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-pb-text">{name}</span>
                            <span className="block truncate text-xs text-pb-muted">@{profile?.username || 'member'}</span>
                        </span>
                    </Link>
                )}
            </div>
        </aside>
    );
}
