import { Home, Users, BookOpen, Trophy, Bell, ClipboardList, UserCircle, type LucideIcon } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { PB_FEATURES, type PbFeature } from '@/config/features';
import type { FeatureAccess } from '@/contexts/SiteSettingsContext';

// Roost features controlled from the admin site settings. PowerBase keeps the
// mechanism, but no v1 navigation item uses it (docs/DEV_PLAN.md §2).
type FeatureKey = 'live_room' | 'activations' | 'roadmap' | 'showcase';

export interface NavItem {
    name: string;
    href: string;
    icon: LucideIcon;
    premiumOnly?: boolean;
    featureKey?: FeatureKey;
    /** PowerBase feature flag (src/config/features.ts) that must be on. */
    pbFeature?: PbFeature;
    /** One of the five phone tabs (docs/DESIGN.md §5); the rest show on desktop only. */
    tab?: boolean;
}

// Order matches docs/DESIGN.md §5: Home, Directory, Requests, Alerts, Me, then
// Leaderboard and Library on wider screens.
const items: NavItem[] = [
    { name: 'Home', href: '/', icon: Home, tab: true },
    { name: 'Directory', href: '/directory', icon: Users, pbFeature: 'directory', tab: true },
    { name: 'Requests', href: '/requests', icon: ClipboardList, pbFeature: 'requests', tab: true },
    { name: 'Alerts', href: '/alerts', icon: Bell, pbFeature: 'alerts', tab: true },
    { name: 'Me', href: '/me', icon: UserCircle, pbFeature: 'me', tab: true },
    { name: 'Leaderboard', href: '/leaderboard', icon: Trophy },
    { name: 'Library', href: '/library', icon: BookOpen, pbFeature: 'library' },
];

// Both menus use the same feature and membership rules, without changing the source items.
export function getNavigationItems(getFeatureAccess: (feature: FeatureKey) => FeatureAccess): NavItem[] {
    return items.flatMap(item => {
        if (item.href === '/leaderboard' && !APP_CONFIG.features.leaderboard) return [];
        if (item.pbFeature && !PB_FEATURES[item.pbFeature]) return [];
        if (!item.featureKey) return [{ ...item }];
        const access = getFeatureAccess(item.featureKey);
        return access === 'disabled' ? [] : [{ ...item, premiumOnly: access === 'premium_only' }];
    });
}
