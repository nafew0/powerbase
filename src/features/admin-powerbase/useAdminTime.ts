import { useEffect } from 'react';
import { APP_CONFIG } from '@/config/app';
import { supabase } from '@/services/supabase';

const MINUTE = 60_000;

/**
 * Reports one minute of admin work while an admin page is on screen and someone
 * used it in the last two minutes, for "Admin time" on the metrics page. The
 * database counts a minute once, whatever arrives.
 */
export function useAdminTime(enabled: boolean) {
    useEffect(() => {
        if (!enabled || APP_CONFIG.demo.enabled) return;
        let used = Date.now();
        const touch = () => { used = Date.now(); };
        const report = () => {
            if (document.visibilityState === 'visible' && Date.now() - used < 2 * MINUTE) void supabase.rpc('log_admin_minute').then(() => undefined);
        };
        const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
        events.forEach(name => window.addEventListener(name, touch, { passive: true }));
        report();
        const timer = window.setInterval(report, MINUTE);
        return () => {
            events.forEach(name => window.removeEventListener(name, touch));
            window.clearInterval(timer);
        };
    }, [enabled]);
}
