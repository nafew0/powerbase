import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FONT } from '@/theme/fonts';
import { HONEST } from '@/theme/tokens';
import { LogoMark } from './Logo';

/** When a screen breaks. It stands outside every provider, so it uses none of them. */
export function Crash({ retry }: { retry: () => void }) {
    return (
        <View style={styles.page}>
            <LogoMark size={96} />
            <Text accessibilityRole="header" style={styles.title}>Something went wrong</Text>
            <Text style={styles.text}>What you saved is safe. Try again, and restart PowerBase if it happens again.</Text>
            <Pressable accessibilityRole="button" onPress={retry} style={styles.button}><Text style={styles.label}>Try again</Text></Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 32, backgroundColor: HONEST.void },
    title: { fontFamily: FONT.display, fontSize: 30, textAlign: 'center', color: HONEST.starlight },
    text: { fontFamily: FONT.body, fontSize: 17, lineHeight: 25, textAlign: 'center', color: HONEST.silver },
    button: { minHeight: 56, justifyContent: 'center', paddingHorizontal: 32, borderRadius: 16, backgroundColor: HONEST.gold },
    label: { fontFamily: FONT.bold, fontSize: 16, color: HONEST.void },
});
