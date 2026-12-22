import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { RewardProvider } from '@/game';
import { supabase } from '@/services/supabase';
import { Button, Card, Logo } from '@/ui';
import type { Tables } from '@/types';
import EmailCode, { VerifyFactor } from './EmailCode';
import JoinPendingPage from './JoinPendingPage';
import ApplicationForm from './ApplicationForm';

const LibraryPage = lazy(() => import('@/features/library/LibraryPage'));
const HowItWorksPage = lazy(() => import('@/features/library/HowItWorksPage'));

function Membership() {
    const { user, profile, refreshProfile } = useAuth();
    const [application, setApplication] = useState<Tables<'applications'> | null>();
    const [joined, setJoined] = useState<string[]>();
    const [factor, setFactor] = useState('');
    const [error, setError] = useState('');
    const [revision, refresh] = useState(0);
    const id = user?.id;
    const approved = profile?.member_status === 'approved';
    const welcome = approved && profile.invited_at && !profile.welcome_completed_at;

    useEffect(() => {
        let active = true;
        async function load() {
            if (!id) return;
            if (!profile) {
                const { data } = await supabase.auth.mfa.listFactors();
                const totp = data?.totp.find(f => f.status === 'verified');
                if (totp && active) return setFactor(totp.id);
                throw new Error();
            }
            if (welcome) {
                const { data, error } = await supabase.from('group_members').select('group_id').eq('user_id', id);
                if (error) throw error;
                if (active) setJoined(data.map(row => row.group_id));
                return;
            }
            if (approved) return;
            const { data: claimed, error: claimError } = await supabase.rpc('claim_invite');
            if (claimError) throw claimError;
            if (claimed) return refreshProfile();
            const { data, error } = await supabase.from('applications').select('*').eq('user_id', id).maybeSingle();
            if (error) throw error;
            if (active) setApplication(data);
        }
        load().catch(() => { if (active) setError('We couldn’t load your membership. Refresh or sign in again.'); });
        return () => { active = false; };
    }, [id, profile, approved, welcome, refreshProfile, revision]);

    if (factor && !profile) return <VerifyFactor factorId={factor} />;
    if (approved && !welcome) return <Navigate to="/" replace />;
    if (error) return <p role="alert">{error}</p>;
    if (welcome ? !joined : application === undefined) return <p>Checking membership…</p>;
    if (!welcome && application) return <JoinPendingPage application={application} />;
    return <ApplicationForm joined={joined} submitted={() => refresh(n => n + 1)} />;
}

/** What an applicant may read while they wait. The database gives them the rules and the welcome guide only. */
function Reading() {
    const { profile } = useAuth();
    if (profile?.member_status !== 'pending') return <Navigate to={profile?.member_status === 'approved' && !(profile.invited_at && !profile.welcome_completed_at) ? '/library' : '/join'} replace />;
    return <>
        <Link to="/join" className="mb-2 inline-flex min-h-11 items-center gap-2 font-medium text-pb-accent-text hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to my application</Link>
        <Suspense fallback={<p role="status">Loading…</p>}>
            <Routes>
                <Route path="library/*" element={<LibraryPage waiting />} />
                <Route path="how-it-works" element={<HowItWorksPage waiting />} />
                {/* The address P3 used for the rules */}
                <Route path="rules" element={<Navigate to="/join/library/rules" replace />} />
            </Routes>
        </Suspense>
    </>;
}

function JoinContent({ reading }: { reading: boolean }) {
    const { isLoading, user, isBanned, signOut } = useAuth();
    if (isLoading) return <Card><p role="status">Loading…</p></Card>;
    if (isBanned) return <Navigate to="/banned" replace />;
    if (!user) return <Card><EmailCode joining /></Card>;
    return <>
        {reading ? <Reading /> : <Card><Membership key={user.id} /></Card>}
        <Button variant="ghost" block className="mt-3 min-h-11" onClick={() => void signOut()}>Sign out</Button>
    </>;
}

export default function JoinPage() {
    // Texts get a wider column than the questions.
    const reading = /^\/join\/(library|how-it-works|rules)(\/|$)/.test(useLocation().pathname);
    return <RewardProvider>
        <main className={`relative flex min-h-screen justify-center overflow-hidden bg-pb-bg px-4 py-8 text-sm text-pb-text ${reading ? '' : 'items-center'}`}>
            <div aria-hidden="true" className="absolute -right-32 -top-48 h-[36rem] w-[36rem] rounded-full bg-honest-nebula-glow/10 blur-3xl dark:bg-honest-nebula-glow/25" />
            <div aria-hidden="true" className="absolute -bottom-48 -left-40 h-[34rem] w-[34rem] rounded-full bg-honest-nebula-haze/10 blur-3xl dark:bg-honest-nebula-haze/35" />
            <div aria-hidden="true" className="pb-stars pointer-events-none absolute inset-0 opacity-60" />
            <div className={`relative w-full ${reading ? 'max-w-3xl' : 'max-w-md'}`}>
                <div className="mb-8 flex justify-center"><Logo size={44} /></div>
                <JoinContent reading={reading} />
            </div>
        </main>
    </RewardProvider>;
}
