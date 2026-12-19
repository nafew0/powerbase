import { useEffect, useState } from 'react';

interface CountdownProps {
    /** When the window ends (ISO string or Date). */
    endsAt: string | Date;
    /** Total length of the window in ms (default 24 hours, docs/DESIGN.md §8). */
    windowMs?: number;
    size?: number;
    className?: string;
}

function format(ms: number) {
    const totalMinutes = Math.max(0, Math.floor(ms / 60000));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

/** A ring that empties over time: the badge holder's 24-hour window on a request. */
export function Countdown({ endsAt, windowMs = 24 * 60 * 60 * 1000, size = 44, className = '' }: CountdownProps) {
    const end = new Date(endsAt).getTime();
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 30_000);
        return () => window.clearInterval(timer);
    }, []);
    const left = Math.max(0, end - now);
    const fraction = Math.min(1, left / windowMs);
    const stroke = 4;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    return (
        <span className={`inline-flex items-center gap-2 ${className}`} title={`${format(left)} left`}>
            <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-pb-raised" />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    className="stroke-pb-accent transition-[stroke-dashoffset] duration-700 ease-out-expo"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - fraction)}
                />
            </svg>
            <span className="text-sm text-pb-muted num">{left > 0 ? `${format(left)} left` : 'Open to everyone'}</span>
        </span>
    );
}

export default Countdown;
