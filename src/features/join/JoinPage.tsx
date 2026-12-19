import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { RewardProvider } from '@/game';
import { supabase } from '@/services/supabase';
import { Button, Card, Logo } from '@/ui';
import type { Tables } from '@/types';
import LibraryPage from '@/features/library/LibraryPage';
import HowItWorksPage from '@/features/library/HowItWorksPage';
import EmailCode, { VerifyFactor } from './EmailCode';
import JoinPendingPage from './JoinPendingPage';
import ApplicationForm from './ApplicationForm';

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

function JoinContent() {
    const { isLoading, user, isBanned, signOut } = useAuth();
    if (isLoading) return <p>Loading…</p>;
    if (isBanned) return <Navigate to="/banned" replace />;
    if (!user) return <EmailCode joining />;
    return <>
        <Routes>
            <Route path="rules" element={<><HowItWorksPage /><Link to="/join">Back to application</Link></>} />
            <Route path="library" element={<><LibraryPage /><Link to="/join">Back to application</Link></>} />
            <Route path="*" element={<Membership key={user.id} />} />
        </Routes>
        <Button variant="ghost" block className="mt-5" onClick={() => void signOut()}>Sign out</Button>
    </>;
}

export default function JoinPage() {
    return <RewardProvider>
        <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-pb-bg px-4 py-8 text-sm text-pb-text">
            <div aria-hidden="true" className="absolute -right-32 -top-48 h-[36rem] w-[36rem] rounded-full bg-honest-nebula-glow/25 blur-3xl" />
            <div aria-hidden="true" className="absolute -bottom-48 -left-40 h-[34rem] w-[34rem] rounded-full bg-honest-nebula-haze/35 blur-3xl" />
            <div aria-hidden="true" className="pb-stars pointer-events-none absolute inset-0 opacity-60" />
            <div className="relative w-full max-w-md">
                <div className="mb-8 flex justify-center"><Logo size={44} /></div>
                <Card><JoinContent /></Card>
            </div>
        </main>
    </RewardProvider>;
}
