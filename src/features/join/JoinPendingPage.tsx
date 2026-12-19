import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/services/supabase';
import { Button } from '@/ui';
import type { Tables } from '@/types';

export default function JoinPendingPage({ application }: { application: Tables<'applications'> }) {
    const { user } = useAuth();
    const declined = application.status === 'declined';
    useEffect(() => {
        if (!user || declined) return;
        let active = true;
        const timer = window.setInterval(async () => {
            if (document.hidden) return;
            const { data } = await supabase.from('profiles').select('member_status').eq('id', user.id).single();
            if (active && data && data.member_status !== 'pending') window.location.reload();
        }, 5000);
        return () => { active = false; clearInterval(timer); };
    }, [user, declined]);

    return <div className="space-y-5" role="status">
        <h1 className="text-2xl font-semibold">{declined ? 'Application declined' : 'Application received'}</h1>
        <p className="text-pb-muted">{declined ? application.reason || 'We can’t approve your application at this time.'
            : 'Dylan or Lexi will review your application. We’ll email you when they decide.'}</p>
        <div className="flex flex-wrap gap-4 text-pb-accent-text">
            <Link className="py-3" to="/join/rules">Community rules</Link>
            <Link className="py-3" to="/join/library">Library</Link>
        </div>
        {!declined && <Button block variant="secondary" onClick={() => window.location.reload()}>Check status</Button>}
    </div>;
}
