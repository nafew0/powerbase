import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FONT_FILES } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Routes() {
    const { colors, mode } = useTheme();
    return (
        <>
            <StatusBar style={mode === 'night' ? 'light' : 'dark'} />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
        </>
    );
}

export default function RootLayout() {
    const [loaded, error] = useFonts(FONT_FILES);
    const ready = loaded || Boolean(error); // a missing font must not lock people out
    useEffect(() => {
        if (ready) SplashScreen.hideAsync().catch(() => undefined);
    }, [ready]);
    if (!ready) return null;
    return (
        <SafeAreaProvider>
            <ThemeProvider><Routes /></ThemeProvider>
        </SafeAreaProvider>
    );
}
