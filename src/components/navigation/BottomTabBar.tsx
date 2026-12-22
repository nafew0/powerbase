import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAuth } from '@/contexts/AuthContext';
import { useSiteSettings } from '@/contexts/SiteSettingsContext';
import { useUnreadAlerts } from '@/features/alerts/useAlerts';
import { EASE } from '@/ui/tokens';
import { playSound } from '@/game/sound';
import { getNavigationItems } from './items';

function isActivePath(pathname: string, href: string) {
    return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Phone and tablet tab bar, below 1024 px (docs/DESIGN.md §5): Home,
 * Directory, Requests, Alerts, Me. Leaderboard and Library live in the
 * account menu on these screens.
 */
export default function BottomTabBar() {
    const location = useLocation();
    const { getFeatureAccess } = useSiteSettings();
    const unread = useUnreadAlerts(useAuth().user?.id);
    const tabs = getNavigationItems(getFeatureAccess).filter(item => item.tab);

    return (
        <nav
            aria-label="Main"
            className="glass fixed inset-x-0 bottom-0 z-40 border-t border-pb-border pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
            <ul className="mx-auto flex max-w-xl items-stretch justify-around">
                {tabs.map(tab => {
                    const active = isActivePath(location.pathname, tab.href);
                    return (
                        <li key={tab.href} className="flex-1">
                            <Link
                                to={tab.href}
                                aria-current={active ? 'page' : undefined}
                                onClick={() => playSound('tap')}
                                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 pt-1 transition-colors ${
                                    active ? 'text-pb-accent-text' : 'text-pb-muted hover:text-pb-text'
                                }`}
                            >
                                {active && (
                                    <motion.span
                                        layoutId="tabbar-active"
                                        className="absolute top-0 h-0.5 w-10 rounded-full bg-pb-accent shadow-glow-gold"
                                        transition={{ duration: 0.42, ease: EASE.out }}
                                    />
                                )}
                                <motion.span animate={{ scale: active ? 1.12 : 1, y: active ? -1 : 0 }} transition={{ duration: 0.3, ease: EASE.out }}>
                                    <tab.icon className="h-6 w-6" />
                                </motion.span>
                                {tab.href === '/alerts' && unread > 0 && (
                                    <span className="absolute left-1/2 top-1 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-pb-accent px-1 text-[10px] font-semibold text-pb-on-accent">
                                        {unread > 9 ? '9+' : unread}<span className="sr-only"> unread</span>
                                    </span>
                                )}
                                <span className="font-narrow text-[11px] font-semibold uppercase tracking-button">{tab.name}</span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
