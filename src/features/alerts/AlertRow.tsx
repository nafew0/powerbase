import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { alertKind, alertLink, type AlertRowData } from './kinds';

const TONE = { gold: 'bg-pb-accent/15 text-pb-accent-text', calm: 'bg-pb-raised text-pb-muted', warning: 'bg-danger/15 text-danger' };

/** One alert: icon, sentence, detail, time. The whole row opens it and marks it read. */
export default function AlertRow({ alert, onOpen }: { alert: AlertRowData; onOpen: (alert: AlertRowData) => void }) {
    const { icon: Icon, tone, label } = alertKind(alert.type);
    const link = alertLink(alert.link);
    const row = <>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${TONE[tone]}`} aria-hidden="true"><Icon className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
            <span className="sr-only">{alert.is_read ? '' : 'Unread. '}{label}: </span>
            <span className={`block break-words text-sm text-pb-text ${alert.is_read ? '' : 'font-semibold'}`}>{alert.title}</span>
            {alert.message && <span className="mt-0.5 line-clamp-2 break-words text-sm text-pb-muted">{alert.message}</span>}
            {alert.created_at && <time dateTime={alert.created_at} className="mt-1 block text-xs text-pb-muted">{format(new Date(alert.created_at), 'h:mm a')}</time>}
        </span>
        {!alert.is_read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-pb-accent" aria-hidden="true" />}
    </>;
    const look = `flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-pb-raised ${alert.is_read ? '' : 'bg-pb-accent/5'}`;
    return link ? <Link to={link} className={look} onClick={() => onOpen(alert)}>{row}</Link>
        : <button type="button" className={look} onClick={() => onOpen(alert)}>{row}</button>;
}
