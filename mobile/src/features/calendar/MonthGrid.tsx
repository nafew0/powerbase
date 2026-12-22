import { Pressable, StyleSheet, View } from 'react-native';
import type { Event } from '@/api/events';
import { tap } from '@/game/haptics';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { ChevronLeft, ChevronRight } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Txt } from '@/ui/Txt';
import { dayKey, eventDays, monthWeeks } from './time';

/** One month. Days with events are gold; tap one to see only that day. */
export function MonthGrid({ month, events, chosen, onChoose, onMonth }: { month: Date; events: Event[]; chosen: string | null; onChoose: (day: string | null) => void; onMonth: (month: Date) => void }) {
    const { colors } = useTheme();
    const counts = new Map<string, number>();
    for (const event of events) for (const day of eventDays(event)) counts.set(day, (counts.get(day) ?? 0) + 1);
    const today = dayKey(new Date());
    const move = (by: number) => onMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
    return (
        <View style={{ gap: 8 }}>
            <View style={styles.head}>
                <Txt v="section" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ flex: 1 }}>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Txt>
                <IconButton icon={ChevronLeft} label="Earlier month" color={colors.accentText} onPress={() => move(-1)} />
                <IconButton icon={ChevronRight} label="Later month" color={colors.accentText} onPress={() => move(1)} />
            </View>
            <View style={styles.grid} aria-hidden>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => <Txt key={i} v="small" color="muted" style={[styles.cell, { textAlign: 'center', height: 24 }]}>{day}</Txt>)}</View>
            {monthWeeks(month.getFullYear(), month.getMonth()).map((week, w) => <View key={w} style={styles.grid}>
                {week.map((date, i) => {
                    if (!date) return <View key={i} style={styles.cell} />;
                    const key = dayKey(date);
                    const count = counts.get(key) ?? 0;
                    const on = chosen === key;
                    return (
                        <Pressable
                            key={i}
                            accessibilityRole="button"
                            accessibilityState={{ selected: on, disabled: !count }}
                            accessibilityLabel={`${date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}, ${count ? `${count} ${count === 1 ? 'event' : 'events'}` : 'no events'}`}
                            disabled={!count}
                            onPress={() => { tap(); onChoose(on ? null : key); }}
                            style={styles.cell}
                        >
                            <View style={[styles.day, count > 0 && { backgroundColor: colors.accent }, (key === today || on) && { borderColor: on ? colors.text : colors.accent }]}>
                                <Txt maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.medium, fontVariant: ['tabular-nums'], color: count ? colors.onAccent : colors.text }}>{date.getDate()}</Txt>
                            </View>
                        </Pressable>
                    );
                })}
            </View>)}
        </View>
    );
}

const styles = StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center' },
    grid: { flexDirection: 'row' },
    cell: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' },
    day: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
});
