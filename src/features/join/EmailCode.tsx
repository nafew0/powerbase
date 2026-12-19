import { useState, type FormEvent } from 'react';
import { supabase } from '@/services/supabase';
import { Button, ProgressBar } from '@/ui';

export default function EmailCode({ joining = false }: { joining?: boolean }) {
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [entering, setEntering] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    async function submit(event?: FormEvent) {
        event?.preventDefault();
        const address = email.trim().toLowerCase();
        if (import.meta.env.DEV && !address.endsWith('@example.test')) {
            return setError('Use an example.test address in local development.');
        }
        setBusy(true);
        setError('');
        try {
            if (entering && event) {
                const { error } = await supabase.auth.verifyOtp({ email: address, token: code, type: 'email' });
                if (error) throw error;
                // Reload with the saved session, retaining any QR source.
                window.location.replace(joining ? window.location.href : '/');
            } else {
                const { error } = await supabase.auth.signInWithOtp({ email: address });
                if (error) throw error;
                setEntering(true);
                setCode('');
                setSent(true);
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Please try again.');
        } finally {
            setBusy(false);
        }
    }

    return <form onSubmit={submit} className="space-y-5 text-sm">
        {joining && <ProgressBar value={entering ? 2 / 8 : 1 / 8} label="Application progress" />}
        <h1 className="text-2xl font-semibold">{entering ? 'Enter your code' : joining ? 'Join PowerBase' : 'Sign in to PowerBase'}</h1>
        <p className="text-pb-muted">{entering ? 'Use the six-digit code from your PowerBase email.' : 'We’ll send you a six-digit code. No password needed.'}</p>
        <label className="block">Email address
            <input required type="email" autoComplete="email" className="input mt-2 w-full" value={email}
                readOnly={sent} onChange={e => setEmail(e.target.value)} />
        </label>
        {entering && <label className="block">Six-digit code
            <input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
                className="input mt-2 w-full tracking-widest" value={code} onChange={e => setCode(e.target.value)} />
        </label>}
        {error && <p className="text-danger" role="alert">{error}</p>}
        <Button block type="submit" disabled={busy}>{busy ? 'Please wait…' : entering ? 'Verify code' : 'Send code'}</Button>
        <div className="flex flex-wrap justify-center gap-2">
            <Button variant="ghost" disabled={busy} onClick={() => {
                setEntering(!entering); setCode(''); setSent(false); setError('');
            }}>{entering ? 'Change email' : 'I have a code'}</Button>
            {entering && email && <Button disabled={busy} variant="ghost" onClick={() => void submit()}>Send a new code</Button>}
        </div>
    </form>;
}

export function VerifyFactor({ factorId }: { factorId: string }) {
    const [error, setError] = useState('');
    return <form className="space-y-4" onSubmit={async e => {
        e.preventDefault();
        const code = String(new FormData(e.currentTarget).get('code'));
        const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
        if (error) setError(error.message);
        else window.location.reload();
    }}>
        <label className="block text-sm">Authenticator code
            <input className="input mt-2 w-full" name="code" inputMode="numeric" pattern="[0-9]{6}" required />
        </label>
        {error && <p role="alert">{error}</p>}
        <Button type="submit">Verify</Button>
    </form>;
}
