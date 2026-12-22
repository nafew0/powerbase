import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { createClient } from '@supabase/supabase-js';
import { Button, Card, LogoTile } from '@/ui';
import { DeleteAccountDialog, DeletionFacts } from './DeleteAccount';

// Its own connection, kept in memory only: proving an email address here neither
// signs this browser in nor touches a session that is already open.
const connect = () => createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'powerbase-delete-account' },
});

/** Public page (the app stores link to it): what deleting means, and how to do it without the app. */
export default function DeleteAccountPage() {
    const [client] = useState(connect);
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
    const [token, setToken] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const cancel = useCallback(() => setToken(undefined), []);
    const address = email.trim().toLowerCase();

    async function send() {
        const { error } = await client.auth.signInWithOtp({ email: address, options: { shouldCreateUser: false } });
        // The same answer for an unknown address, so this page does not say who is a member.
        if (error && !/not allowed|not found/i.test(error.message)) throw new Error(error.message);
        setCode('');
        setStep('code');
    }
    async function submit(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            if (step === 'email') await send();
            else {
                const { data, error } = await client.auth.verifyOtp({ email: address, token: code.trim(), type: 'email' });
                if (error || !data.session) throw new Error('This code is wrong or too old. Ask for a new one.');
                setToken(data.session.access_token);
            }
        } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    }

    return (
        <main className="min-h-screen bg-pb-bg px-4 py-10 text-pb-text">
            <div className="mx-auto max-w-xl space-y-6">
                <Link to="/" className="inline-flex items-center gap-3" aria-label="PowerBase home"><LogoTile size={40} /><span className="font-display text-xl text-pb-accent-text">PowerBase</span></Link>
                <h1 className="text-2xl font-semibold">Delete your account</h1>
                {step === 'done' ? (
                    <Card><p role="status" className="text-sm">Your account is deleted. Your posts and comments stay under “Former member”. Thank you for being here.</p></Card>
                ) : <>
                    <Card><DeletionFacts /></Card>
                    <Card>
                        <form className="space-y-4 text-sm" onSubmit={event => void submit(event)}>
                            <h2 className="text-lg font-semibold">{step === 'email' ? 'Prove it is your email address' : 'Enter your code'}</h2>
                            <p className="text-pb-muted">{step === 'email' ? 'We send a six-digit code. You do not need the app or a password.' : `If ${address} has an account, a code is on its way.`}</p>
                            <label className="block">Email address
                                <input required type="email" autoComplete="email" className="input mt-2 w-full" value={email} readOnly={step === 'code'} onChange={event => setEmail(event.target.value)} />
                            </label>
                            {step === 'code' && <label className="block">Six-digit code
                                <input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} className="input mt-2 w-full tracking-widest" value={code} onChange={event => setCode(event.target.value)} />
                            </label>}
                            {error && <p role="alert" className="text-danger">{error}</p>}
                            <Button block type="submit" disabled={busy}>{busy ? 'Please wait…' : step === 'email' ? 'Send code' : 'Continue'}</Button>
                            {step === 'code' && <Button block variant="ghost" disabled={busy} onClick={() => { setStep('email'); setError(''); }}>Use another address or get a new code</Button>}
                        </form>
                    </Card>
                    <p className="text-sm text-pb-muted">Signed in already? You can also do this in <Link to="/settings?tab=account" className="text-pb-accent-text underline">Settings</Link>.</p>
                </>}
            </div>
            <DeleteAccountDialog open={!!token} token={token} onClose={cancel} onDeleted={() => { setToken(undefined); setStep('done'); }} />
        </main>
    );
}
