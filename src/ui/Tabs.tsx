import { motion } from 'motion/react';
import { useId } from 'react';
import { EASE } from './tokens';

interface TabsProps<T extends string> {
    tabs: Array<{ value: T; label: string; count?: number }>;
    value: T;
    onChange: (value: T) => void;
    className?: string;
}

/** Segmented tabs with a sliding gold indicator. */
export function Tabs<T extends string>({ tabs, value, onChange, className = '' }: TabsProps<T>) {
    const id = useId();
    return (
        <div role="tablist" className={`inline-flex rounded-xl border border-pb-border bg-pb-surface p-1 ${className}`}>
            {tabs.map(tab => {
                const active = tab.value === value;
                return (
                    <button
                        key={tab.value}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => onChange(tab.value)}
                        className={`relative rounded-lg px-4 py-1.5 font-narrow text-sm font-semibold uppercase tracking-button transition-colors ${
                            active ? 'text-pb-on-accent' : 'text-pb-muted hover:text-pb-text'
                        }`}
                    >
                        {active && (
                            <motion.span
                                layoutId={`${id}-indicator`}
                                className="absolute inset-0 rounded-lg bg-pb-accent"
                                transition={{ duration: 0.42, ease: EASE.out }}
                            />
                        )}
                        <span className="relative">
                            {tab.label}
                            {tab.count !== undefined && <span className="ml-1.5 opacity-70 num">{tab.count}</span>}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

export default Tabs;
