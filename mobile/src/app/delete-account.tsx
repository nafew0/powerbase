import { useState } from 'react';
import { View } from 'react-native';
import { deleteAccount } from '@/api/safety';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Page } from '@/ui/Page';
import { goBack } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

/** For everyone with an account, also while waiting or paused. The same words as the web. */
export default function DeleteAccount() {
    const { signOut, me } = useSession();
    const { colors } = useTheme();
    const [typed, setTyped] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const remove = async () => {
        setBusy(true);
        setError(null);
        try { await deleteAccount(); await signOut(); } catch (e) { setError((e as Error).message); setBusy(false); }
    };
    return (
        <Page onBack={busy ? undefined : goBack} seed={233} footer={<Button title="Delete for good" kind="danger" busy={busy} disabled={typed.trim().toUpperCase() !== 'DELETE'} onPress={() => void remove()} />}>
            <Txt v="title" accessibilityRole="header">Delete your account?</Txt>
            {me && <Txt color="muted">This is about {me.display_name}, @{me.username}.</Txt>}
            <View style={{ gap: 4 }}><Txt v="strong" style={{ color: colors.error }}>Deleted at once, for good</Txt><Txt>Your profile, listing, photos and contact details, your points and badges, your requests, your saved contacts and notes, and your chats. A chat also disappears for the other person.</Txt></View>
            <View style={{ gap: 4 }}><Txt v="strong">Stays, without your name</Txt><Txt>The text of your posts and comments, shown as “Former member”. Delete a post first if you want it gone too.</Txt></View>
            <Txt v="small" color="muted">If an admin removed you, we keep a scrambled form of your email address with the reason, so the admins notice a new application.</Txt>
            <Field label="Type DELETE to confirm" value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} autoComplete="off" />
            <ErrorText>{error}</ErrorText>
        </Page>
    );
}
