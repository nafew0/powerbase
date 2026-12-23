import { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FONT_FILES } from '@/theme/fonts';
import { queryClient } from '@/api/query';
import { InboxProvider } from '@/features/inbox/InboxProvider';
import { GameProvider } from '@/game/GameProvider';
import { Crash } from '@/ui/Crash';
import { LogoMark } from '@/ui/Logo';
import { HONEST } from '@/theme/tokens';
import { SessionProvider, useSession } from '@/session/SessionProvider';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

/** Expo Router shows this when a screen breaks. */
export const ErrorBoundary = Crash;

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Each group of screens opens only for the people who may see it. */
function Routes() {
    const { colors, mode } = useTheme();
    const { access } = useSession();
    useEffect(() => {
        if (access !== 'loading') SplashScreen.hideAsync().catch(() => undefined);
    }, [access]);
    // Looks like the splash screen, which may already be gone.
    if (access === 'loading') return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: HONEST.void }}><LogoMark size={110} /></View>;
    const member = access === 'member';
    const joining = ['form', 'waiting', 'declined', 'welcome'].includes(access);
    const signedOut = access === 'signedOut';
    // Where someone belongs when the screen they were on closes to them.
    const start = member ? '(tabs)' : signedOut ? 'welcome' : joining ? 'join' : 'gate';
    return (
        <>
            <StatusBar style={mode === 'night' ? 'light' : 'dark'} />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
                <Stack.Protected guard={member} redirectTo={start}>
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="post/[id]" />
                    <Stack.Screen name="compose" options={{ presentation: 'fullScreenModal' }} />
                    <Stack.Screen name="leagues/index" />
                    <Stack.Screen name="leagues/[slug]" />
                    <Stack.Screen name="member/[id]" />
                    <Stack.Screen name="search" />
                    <Stack.Screen name="messages/index" />
                    <Stack.Screen name="messages/[id]" />
                    <Stack.Screen name="alert-settings" />
                    <Stack.Screen name="classrooms/index" />
                    <Stack.Screen name="classrooms/[slug]" />
                    <Stack.Screen name="lesson/[id]" />
                    <Stack.Screen name="calendar" />
                    <Stack.Screen name="event/[id]" />
                    <Stack.Screen name="contacts" />
                    <Stack.Screen name="edit-profile" />
                    <Stack.Screen name="leaderboard" />
                    <Stack.Screen name="points" />
                    <Stack.Screen name="new-request" />
                    <Stack.Screen name="request/[id]" />
                    <Stack.Screen name="settings" />
                    <Stack.Screen name="blocked" />
                </Stack.Protected>
                <Stack.Protected guard={signedOut} redirectTo={start}>
                    <Stack.Screen name="welcome" />
                    <Stack.Screen name="sign-in" />
                </Stack.Protected>
                <Stack.Protected guard={signedOut || joining} redirectTo={start}>
                    <Stack.Screen name="join" />
                </Stack.Protected>
                <Stack.Protected guard={!member && !signedOut && !joining} redirectTo={start}>
                    <Stack.Screen name="gate" options={{ animation: 'fade' }} />
                </Stack.Protected>
                <Stack.Protected guard={!signedOut} redirectTo={start}>
                    <Stack.Screen name="library" />
                    <Stack.Screen name="delete-account" />
                </Stack.Protected>
                <Stack.Screen name="rules" />
                <Stack.Screen name="design-kit" />
            </Stack>
        </>
    );
}

export default function RootLayout() {
    const [loaded, error] = useFonts(FONT_FILES);
    const ready = loaded || Boolean(error); // a missing font must not lock people out
    if (!ready) return null;
    return (
        <SafeAreaProvider>
            <ThemeProvider><QueryClientProvider client={queryClient}><SessionProvider><InboxProvider><GameProvider><Routes /></GameProvider></InboxProvider></SessionProvider></QueryClientProvider></ThemeProvider>
        </SafeAreaProvider>
    );
}
