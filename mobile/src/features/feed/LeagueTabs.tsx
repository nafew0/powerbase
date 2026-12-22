import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { LeagueInfo } from '@/api/leagues';
import { tap } from '@/game/haptics';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST, LEAGUES } from '@/theme/tokens';
import { Txt } from '@/ui/Txt';

/** All, then each league. The chosen one grows. */
export function LeagueTabs({ leagues, value, onChange }: { leagues: LeagueInfo[]; value: string | null; onChange: (id: string | null) => void }) {
    const { colors } = useTheme();
    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {[{ id: null, name: 'All' }, ...leagues].map(item => {
                const on = value === item.id;
                return (
                    <Pressable key={item.name} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { tap(); onChange(item.id); }} style={styles.tab}>
                        <Txt maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.display, fontSize: on ? 27 : 19, lineHeight: 36, color: on ? colors.text : colors.faint }}>{item.name}</Txt>
                        <View style={{ height: 3, borderRadius: 2, width: on ? '100%' : 0, backgroundColor: LEAGUES[item.name as keyof typeof LEAGUES] ?? HONEST.gold }} />
                    </Pressable>
                );
            })}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    row: { gap: 22, paddingHorizontal: 20, alignItems: 'flex-end' },
    tab: { minHeight: 48, minWidth: 40, justifyContent: 'flex-end' },
});
