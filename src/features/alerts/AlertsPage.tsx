import { Link } from 'react-router-dom';
import { CheckCheck, Settings } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button, Card, EmptyState, Skeleton } from '@/ui';
import AlertRow from './AlertRow';
import { groupByDay } from './kinds';
import { useAlerts } from './useAlerts';

export default function AlertsPage() {
    const { user } = useAuth();
    const { alerts, unread, more, failed, reload, loadMore, markRead, markAllRead } = useAlerts(user?.id);
    return (
        <div className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold text-pb-text">Alerts</h1>
                    <p className="mt-1 text-sm text-pb-muted" aria-live="polite">{unread ? `${unread} unread` : 'You are up to date.'}</p>
                </div>
                <div className="flex items-center gap-2">
                    {unread > 0 && <Button variant="secondary" size="sm" className="min-h-11" onClick={() => void markAllRead()}><CheckCheck className="h-4 w-4" />Mark all read</Button>}
                    <Link to="/settings?tab=notifications" aria-label="Alert settings" className="flex h-11 w-11 items-center justify-center rounded-xl text-pb-muted hover:bg-pb-raised hover:text-pb-text"><Settings className="h-5 w-5" /></Link>
                </div>
            </div>
            {failed && <Card className="flex flex-wrap items-center justify-between gap-3 text-sm"><p role="alert">Your alerts did not load. Check your connection.</p><Button variant="secondary" size="sm" className="min-h-11" onClick={() => void reload()}>Try again</Button></Card>}
            {!alerts && !failed && <div className="space-y-3" role="status" aria-label="Loading alerts">{[0, 1, 2, 3].map(n => <Skeleton key={n} className="h-20 w-full" rounded="rounded-2xl" />)}</div>}
            {alerts?.length === 0 && <EmptyState title="Nothing yet. Replies, requests and announcements show up here." action={<Link className="btn-primary" to="/">Open the feed</Link>} />}
            {alerts && groupByDay(alerts).map(day => (
                <section key={day.label}>
                    <h2 className="eyebrow mb-2">{day.label}</h2>
                    <Card padded={false} className="overflow-hidden">
                        <ul className="divide-y divide-pb-border">{day.alerts.map(alert => <li key={alert.id}><AlertRow alert={alert} onOpen={row => void markRead(row)} /></li>)}</ul>
                    </Card>
                </section>
            ))}
            {more && <div className="text-center"><Button variant="secondary" onClick={() => void loadMore()}>Show older</Button></div>}
        </div>
    );
}
