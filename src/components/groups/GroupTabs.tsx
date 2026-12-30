import { groupTabs } from './groupTabsConfig';
import { PAGE_FRAME } from '@/ui';

export type TabValue = 'feed' | 'assets' | 'recordings';

interface GroupTabsProps {
    activeTab: TabValue;
    onTabChange: (tab: TabValue) => void;
    variant?: 'full-width' | 'inline';
}

export default function GroupTabs({ activeTab, onTabChange, variant = 'full-width' }: GroupTabsProps) {
    const tabButtons = groupTabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.value;

        return (
            <button
                key={tab.value}
                onClick={() => onTabChange(tab.value)}
                className={`
                    flex items-center gap-2 px-4 ${variant === 'full-width' ? 'py-4' : 'py-3'} text-sm font-medium
                    border-b-2 transition-colors whitespace-nowrap
                    ${isActive
                        ? 'border-pb-accent text-pb-accent-text'
                        : 'border-transparent text-pb-muted hover:text-pb-text hover:border-pb-border'
                    }
                `}
            >
                <Icon className="w-4 h-4" />
                {tab.label}
            </button>
        );
    });

    if (variant === 'inline') {
        return (
            <div className="flex gap-1">
                {tabButtons}
            </div>
        );
    }

    // Full-width variant (default)
    return (
        <div className="border-b border-pb-border bg-pb-surface">
            <div className={PAGE_FRAME}>
                <div className="flex gap-1 overflow-x-auto scrollbar-hide -mb-px">
                    {tabButtons}
                </div>
            </div>
        </div>
    );
}
