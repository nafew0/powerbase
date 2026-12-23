import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useGame } from '@/game/GameProvider';
import { WEEK_ONE_GOAL, type GameState } from '@/game/shared/contract';
import { nextStreakBadge, streakText } from '@/game/shared/streak';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Arc } from '@/ui/Arc';
import { Button } from '@/ui/Button';
import { CountUp } from '@/ui/CountUp';
import { Flame } from '@/ui/Flame';
import { Txt } from '@/ui/Txt';

/** What the ring measures: the first week's 50 points, then the next streak badge. */
function ring(game: GameState): { value: number; text: string } {
    if (game.week_one) return { value: game.week_one.points / WEEK_ONE_GOAL, text: game.week_one.points >= WEEK_ONE_GOAL ? 'Week-one target hit' : `Day ${game.week_one.day} of 7, ${WEEK_ONE_GOAL - game.week_one.points} points to your first target` };
    const next = nextStreakBadge(game.streak.current);
    return next ? { value: next.value, text: next.text } : { value: 1, text: 'Every streak badge is yours' };
}

/** Points in the middle of everything, with the streak under them. */
export function Hero({ game }: { game: GameState }) {
    const { colors } = useTheme();
    const { width } = useWindowDimensions();
    const { total } = useGame();
    const size = Math.min(330, width - 40);
    const { value, text } = ring(game);
    const { current, posted_today } = game.streak;
    return (
        <View style={{ alignItems: 'center' }}>
            <Arc size={size} stroke={4} progress={value} label={text}>
                <View style={{ alignItems: 'center' }}>
                    <CountUp value={total} maxFontSizeMultiplier={1} adjustsFontSizeToFit numberOfLines={1} style={[styles.points, { color: colors.accentText, maxWidth: size - 90 }]} />
                    <Txt color="muted" style={{ marginTop: -10 }}>points</Txt>
                    <View style={styles.streak}><Flame size={26} lit={current > 0} /><Txt v="strong" style={{ fontSize: 17 }}>{current > 0 ? `${current}-day streak` : 'No streak yet'}</Txt></View>
                </View>
            </Arc>
            <Txt v="small" color="muted" style={{ textAlign: 'center', marginTop: -26, maxWidth: 280 }}>{text}</Txt>
            <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 18 }}>
                {!posted_today && <Button title={`Post today for +${5 + current}`} onPress={() => router.push('/compose')} />}
                <Txt v="small" color="muted" style={{ textAlign: 'center' }}>{posted_today || current === 0 ? streakText(game.streak) : 'It counts until midnight in New York.'}</Txt>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    points: { fontFamily: FONT.display, fontSize: 104, lineHeight: 128, letterSpacing: -4, fontVariant: ['tabular-nums'], textAlign: 'center' },
    streak: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
});
