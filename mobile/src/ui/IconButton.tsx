import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { FONT } from '@/theme/fonts';
import { HONEST } from '@/theme/tokens';
import type { LucideIcon } from './icons';
import { Txt } from './Txt';

export function IconButton({ icon: Icon, label, onPress, size = 23, color, count }: { icon: LucideIcon; label: string; onPress: () => void; size?: number; color?: string; count?: number }) {
    const { colors } = useTheme();
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={count ? `${label}, ${count} unread` : label} onPress={onPress} style={({ pressed }) => [styles.button, { opacity: pressed ? 0.5 : 1 }]}>
            <Icon size={size} strokeWidth={1.7} color={color ?? colors.text} />
            {Boolean(count) && <View style={styles.dot}><Txt maxFontSizeMultiplier={1} style={styles.count}>{count! > 99 ? '99+' : count}</Txt></View>}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    dot: { position: 'absolute', right: 0, top: 2, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: HONEST.nebulaRose },
    count: { fontFamily: FONT.bold, fontSize: 11, lineHeight: 14, color: HONEST.void },
});
