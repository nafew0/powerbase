import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { useTabBarSpace } from './HorizonTabBar';
import { Sky } from './Sky';
import { Txt } from './Txt';

/** A tab's page: sky, title row and scrolling content above the horizon. */
export function Screen({ title, right, seed, children }: { title: string; right?: ReactNode; seed?: number; children: ReactNode }) {
    const { colors } = useTheme();
    const { top } = useSafeAreaInsets();
    const space = useTabBarSpace();
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.7} seed={seed} />
            <View style={[styles.header, { paddingTop: top + 12 }]}>
                <Txt v="title" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Txt>
                {right}
            </View>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: space + 20 }}>{children}</ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 56, paddingHorizontal: 20, paddingBottom: 8 },
});
