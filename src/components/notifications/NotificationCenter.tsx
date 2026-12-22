import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck } from 'lucide-react';
import { APP_CONFIG } from '@/config/app';
import { PB_FEATURES } from '@/config/features';
import { useAuth } from '@/contexts/AuthContext';
import AlertRow from '@/features/alerts/AlertRow';
import { groupByDay } from '@/features/alerts/kinds';
import { useAlerts } from '@/features/alerts/useAlerts';
import { Skeleton } from '@/ui';

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: () => void;
  onUnreadCountChange?: (count: number) => void;
}

/** The bell's panel: the newest alerts, the same list and rows as /alerts (P8). */
export default function NotificationCenter({ isOpen, onClose, onNavigate, onUnreadCountChange }: NotificationCenterProps) {
  const { user } = useAuth();
  const { alerts, unread, failed, reload, markRead, markAllRead } = useAlerts(user?.id, isOpen);
  useEffect(() => { if (isOpen && alerts) onUnreadCountChange?.(unread); }, [isOpen, alerts, unread, onUnreadCountChange]);
  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
      <div role="dialog" aria-label="Alerts" className="absolute right-0 top-full z-50 mt-2 flex max-h-[min(36rem,80vh)] w-96 flex-col overflow-hidden rounded-2xl border border-pb-border bg-pb-surface">
        <div className="flex items-center justify-between border-b border-pb-border px-4 py-3">
          <h2 className="text-lg font-semibold text-pb-text">Alerts</h2>
          {unread > 0 && !APP_CONFIG.demo.enabled && (
            <button type="button" onClick={() => void markAllRead()} className="btn-ghost min-h-9 px-2 text-xs"><CheckCheck className="h-4 w-4" />Mark all read</button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto">
          {failed && <p role="alert" className="p-4 text-sm text-pb-text">Your alerts did not load. <button type="button" className="underline" onClick={() => void reload()}>Try again</button></p>}
          {!alerts && !failed && <div className="space-y-2 p-4" role="status" aria-label="Loading alerts">{[0, 1, 2].map(n => <Skeleton key={n} className="h-14 w-full" />)}</div>}
          {alerts?.length === 0 && <p className="p-8 text-center text-sm text-pb-muted">Nothing yet.</p>}
          {alerts && groupByDay(alerts).map(day => (
            <section key={day.label}>
              <h3 className="eyebrow px-4 pb-1 pt-3">{day.label}</h3>
              <ul className="divide-y divide-pb-border">
                {day.alerts.map(alert => <li key={alert.id}><AlertRow alert={alert} onOpen={row => { void markRead(row); onNavigate?.(); }} /></li>)}
              </ul>
            </section>
          ))}
        </div>
        {PB_FEATURES.alerts && <Link to="/alerts" onClick={onNavigate} className="border-t border-pb-border px-4 py-3 text-center text-sm font-semibold text-pb-accent-text hover:bg-pb-raised">See all alerts</Link>}
      </div>
    </>
  );
}
