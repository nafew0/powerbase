import { useRef, useState } from 'react';
import { sendCode, verifyCode } from '@/api/join';
import { IS_LOCAL } from '@/api/env';
import { rewardHaptic } from '@/game/haptics';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Page } from '@/ui/Page';
import { Txt } from '@/ui/Txt';
import { CodeInput } from './CodeInput';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function explain(error: unknown): string {
    const text = error instanceof Error ? error.message : '';
    if (/expired|invalid/i.test(text)) return 'That code is wrong or has expired. Check it, or send a new one.';
    if (/rate|security purposes|too many/i.test(text)) return 'Too many tries. Wait a minute, then try again.';
    if (/network|fetch/i.test(text)) return 'No connection. Check your internet and try again.';
    return text || 'Something went wrong. Please try again.';
}

/** Email, then a six-digit code. The session change moves the app on by itself. */
export function EmailCode({ onBack, joining }: { onBack: () => void; joining: boolean }) {
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [entering, setEntering] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const address = email.trim().toLowerCase();
    // The newest typed text. On a slow phone the screen can be a few letters behind it.
    const typed = useRef('');
    const typedAddress = () => { setEmail(typed.current); return typed.current.trim().toLowerCase(); };

    async function run(job: () => Promise<void>) {
        setBusy(true);
        setError(null);
        try { await job(); } catch (e) { setError(explain(e)); } finally { setBusy(false); }
    }
    const send = () => {
        const address = typedAddress();
        if (!EMAIL.test(address)) return setError('Enter your full email address.');
        if (IS_LOCAL && !address.endsWith('@example.test')) return setError('Use an example.test address while testing.');
        void run(async () => { await sendCode(address); setCode(''); setEntering(true); });
    };
    const haveCode = () => {
        const address = typedAddress();
        if (!EMAIL.test(address)) return setError('Enter the email your code was sent to.');
        setError(null); setCode(''); setEntering(true);
    };
    const type = (next: string) => {
        setCode(next);
        setError(null);
        if (next.length === 6 && !busy) void run(async () => {
            try { await verifyCode(address, next); } catch (e) { setCode(''); throw e; }
            setDone(true);
            rewardHaptic(1);
        });
    };

    if (!entering) return (
        <Page onBack={onBack} seed={9} footer={<Button title="Send my code" busy={busy} onPress={send} />}>
            <Txt v="title" accessibilityRole="header">What's your email?</Txt>
            <Txt v="lead" color="muted">We'll send a six-digit code. There's no password to remember.</Txt>
            <Field label="Email" value={email} onChangeText={text => { typed.current = text; setEmail(text); setError(null); }} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="send" onSubmitEditing={event => { typed.current = event.nativeEvent.text; send(); }} autoFocus />
            <ErrorText>{error}</ErrorText>
            <Button title={joining ? 'I have an invitation code' : 'I already have a code'} kind="ghost" onPress={haveCode} />
        </Page>
    );
    return (
        <Page onBack={() => { setEntering(false); setError(null); }} seed={9}>
            <Txt v="title" accessibilityRole="header">Enter your code</Txt>
            <Txt v="lead" color="muted">Sent to {address}. It works for 10 minutes.</Txt>
            <CodeInput label="Six-digit code" value={code} onChange={type} done={done} />
            <ErrorText>{error}</ErrorText>
            {done ? <Txt v="strong" color="good">That's you. One moment…</Txt> : <Button title="Send a new code" kind="ghost" busy={busy} onPress={send} />}
        </Page>
    );
}
