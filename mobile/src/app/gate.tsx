import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import { verifyFactor } from '@/api/join';
import { supportEmail } from '@/api/membership';
import { CodeInput } from '@/features/join/CodeInput';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { ShieldAlert, WifiOff } from '@/ui/icons';
import { LogoMark } from '@/ui/Logo';
import { Page } from '@/ui/Page';
import { Txt } from '@/ui/Txt';

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });

function TwoFactor({ factorId }: { factorId: string }) {
    const { signOut } = useSession();
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    return (
        <Page seed={41} footer={<Button title="Sign out" kind="ghost" onPress={() => void signOut()} />}>
            <Txt v="title" accessibilityRole="header">Two-factor code</Txt>
            <Txt v="lead" color="muted">Enter the six digits from your authenticator app.</Txt>
            <CodeInput label="Authenticator code" value={code} done={false} onChange={next => {
                setCode(next);
                setError(null);
                if (next.length === 6) verifyFactor(factorId, next).catch(() => { setCode(''); setError('That code did not work. Wait for the next one and try again.'); });
            }} />
            <ErrorText>{error}</ErrorText>
        </Page>
    );
}

/** Everything that stands between a person and the app: no server, an old version, a pause, two-factor. */
export default function Gate() {
    const { access, me, factorId, refresh, signOut } = useSession();
    const { colors } = useTheme();
    const [busy, setBusy] = useState(false);
    const [support, setSupport] = useState<string | null>(null);
    useEffect(() => { supportEmail().then(setSupport).catch(() => undefined); }, []);
    const retry = async () => { setBusy(true); await refresh(); setBusy(false); };
    if (access === 'factor' && factorId) return <TwoFactor factorId={factorId} />;
    if (access === 'update') return (
        <Page seed={251} footer={<Button title="Check again" busy={busy} onPress={() => void retry()} />}>
            <LogoMark size={110} />
            <Txt v="title" accessibilityRole="header">Time for an update</Txt>
            <Txt v="lead" color="muted">This version no longer works with PowerBase. Get the new one from the app store.</Txt>
        </Page>
    );
    if (access === 'paused') return (
        <Page seed={251} footer={<>{support && <Button title="Contact support" kind="secondary" onPress={() => void Linking.openURL(`mailto:${support}`).catch(() => undefined)} />}<Button title="Sign out" kind="ghost" onPress={() => void signOut()} /><Button title="Delete my account" kind="ghost" onPress={() => router.push('/delete-account')} /></>}>
            <ShieldAlert size={72} strokeWidth={1.2} color={colors.accentText} />
            <Txt v="title" accessibilityRole="header">Your account is paused</Txt>
            <Txt v="lead" color="muted">{me?.ban_expires_at ? `An admin paused it until ${day(me.ban_expires_at)}.` : 'An admin paused it.'}{me?.ban_reason ? ` Reason: ${me.ban_reason.replace(/[.\s]+$/, '')}.` : ''}</Txt>
        </Page>
    );
    return (
        <Page seed={251} footer={<><Button title="Try again" busy={busy} onPress={() => void retry()} /><Button title="Sign out" kind="ghost" onPress={() => void signOut()} /></>}>
            <WifiOff size={64} strokeWidth={1.3} color={colors.muted} />
            <Txt v="title" accessibilityRole="header">You're offline</Txt>
            <Txt v="lead" color="muted">PowerBase could not be reached. Check your connection, then try again.</Txt>
        </Page>
    );
}
