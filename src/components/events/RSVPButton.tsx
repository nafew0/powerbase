import { APP_CONFIG } from '@/config/app';
import { useState } from 'react';
import { Check, X, HelpCircle } from 'lucide-react';
import type { RSVPStatus } from '../../types/database';

interface RSVPButtonProps {
    currentStatus: RSVPStatus | null;
    onRSVP: (status: RSVPStatus) => Promise<void>;
    attendeeCounts?: Record<RSVPStatus, number>;
    disabled?: boolean;
}

const ANSWERS = [
    { status: 'going' as const, icon: Check, label: 'Going' },
    { status: 'maybe' as const, icon: HelpCircle, label: 'Maybe' },
    { status: 'not_going' as const, icon: X, label: "Can't go" },
];

export default function RSVPButton({ currentStatus, onRSVP, attendeeCounts, disabled = false }: RSVPButtonProps) {
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);

    const answer = async (status: RSVPStatus) => {
        setLoading(true);
        setFailed(false);
        try {
            await onRSVP(status);
        } catch {
            setFailed(true);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Your answer">
                {ANSWERS.map(({ status, icon: Icon, label }) => {
                    const count = attendeeCounts?.[status] ?? 0;
                    return (
                        <button
                            key={status}
                            type="button"
                            aria-pressed={currentStatus === status}
                            disabled={loading || disabled || APP_CONFIG.demo.enabled}
                            onClick={() => void answer(status)}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm transition-colors disabled:opacity-60 ${
                                currentStatus === status
                                    ? 'border-pb-accent bg-pb-accent/15 font-medium text-pb-accent-text'
                                    : 'border-pb-border text-pb-muted hover:text-pb-text'
                            }`}
                        >
                            <Icon className="h-4 w-4" />{label}
                            {count > 0 && <span className="num text-xs opacity-80">{count}</span>}
                        </button>
                    );
                })}
            </div>
            {failed && <p role="alert" className="mt-2 text-sm text-danger">Your answer could not be saved. Please try again.</p>}
        </div>
    );
}
