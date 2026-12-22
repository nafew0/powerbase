import { useEffect, useState } from 'react';
import { BookOpen, ChevronRight, Compass, ScrollText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { getGuides, RULES, rulesReadAt } from '@/features/library/api';
import { supabase } from '@/services/supabase';
import { Button, Tick } from '@/ui';
import type { Tables } from '@/types';

export default function JoinPendingPage({ application }: { application: Tables<'applications'> }) {
    const { user } = useAuth();
    const declined = application.status === 'declined';
    const [rulesRead, setRulesRead] = useState(false);
    // An admin can hide the welcome guide; then there is nothing to link to.
    const [welcome, setWelcome] = useState(true);
    useEffect(() => {
        if (declined) return;
        rulesReadAt().then(at => setRulesRead(Boolean(at)), () => undefined);
        getGuides().then(guides => setWelcome(guides.some(guide => guide.slug === 'welcome')), () => undefined);
    }, [declined]);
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

    if (declined) return <div className="space-y-3" role="status">
        <h1 className="text-2xl font-semibold">Application declined</h1>
        <p className="break-words text-pb-muted">{application.reason || 'We can’t approve your application at this time.'}</p>
    </div>;

    const reading = [
        { to: `/join/library/${RULES}`, icon: ScrollText, title: 'Community rules', text: rulesRead ? 'You read them. One step of your checklist is done.' : 'Read them now and one step of your checklist is done.', done: rulesRead },
        ...(welcome ? [{ to: '/join/library/welcome', icon: BookOpen, title: 'Welcome guide', text: 'What to do in your first week.', done: false }] : []),
        { to: '/join/how-it-works', icon: Compass, title: 'How PowerBase works', text: 'Points, badges and requests.', done: false },
    ];
    return <div className="space-y-5">
        <div className="space-y-2" role="status">
            <h1 className="text-2xl font-semibold">Application received</h1>
            <p className="text-pb-muted">Dylan or Lexi will review your application. We’ll email you when they decide. If you keep this page open, PowerBase opens by itself.</p>
        </div>
        <div>
            <h2 className="eyebrow mb-2 font-narrow">While you wait</h2>
            <ul className="space-y-2">
                {reading.map(({ to, icon: Icon, title, text, done }) => (
                    <li key={to}>
                        <Link to={to} className="flex min-h-16 items-center gap-3 rounded-xl border border-pb-border px-4 py-3 transition-colors hover:border-primary-400/60">
                            {done ? <Tick size={22} /> : <Icon className="h-5 w-5 shrink-0 text-pb-accent-text" aria-hidden="true" />}
                            <span className="min-w-0 flex-1"><span className="block font-medium text-pb-text">{title}</span><span className="block text-xs text-pb-muted">{text}</span></span>
                            <ChevronRight className="h-4 w-4 shrink-0 text-pb-muted" aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
        <Button block variant="secondary" className="min-h-11" onClick={() => window.location.reload()}>Check status</Button>
    </div>;
}
