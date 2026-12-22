import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import type { ModuleRow } from '@/api/learn';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { BookOpen, Check, Play } from '@/ui/icons';
import { Txt } from '@/ui/Txt';
import { NODE, pathThrough, spots, STEP } from './path';

/** A module's lessons as a winding path. Gold is behind you, violet is next. */
export function LessonPath({ module, nextId }: { module: ModuleRow; nextId: string | null }) {
    const { width } = useWindowDimensions();
    const { colors } = useTheme();
    const points = spots(module.lessons.length, width);
    const firstOpen = module.lessons.findIndex(lesson => !lesson.done);
    const walked = firstOpen < 0 ? points.length : firstOpen + 1;
    const height = module.lessons.length * STEP;
    return (
        <View style={{ height }}>
            <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                <Path d={pathThrough(points)} fill="none" stroke={colors.border} strokeWidth={3} strokeDasharray={[2, 9]} strokeLinecap="round" />
                {walked > 1 && <Path d={pathThrough(points, walked)} fill="none" stroke={HONEST.gold} strokeWidth={3} strokeLinecap="round" />}
            </Svg>
            {module.lessons.map((lesson, i) => {
                const { x, y } = points[i];
                const left = x < width / 2;
                const next = lesson.id === nextId;
                const size = next ? NODE + 12 : NODE;
                const Icon = lesson.done ? Check : lesson.video_platform ? Play : BookOpen;
                const lit = lesson.done || next;
                return (
                    <Pressable
                        key={lesson.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${lesson.title}. ${lesson.done ? 'Done' : next ? 'Next lesson' : 'Not done'}`}
                        onPress={() => router.push(`/lesson/${lesson.id}`)}
                        style={({ pressed }) => [styles.spot, { top: y - size / 2, flexDirection: left ? 'row' : 'row-reverse', opacity: pressed ? 0.7 : 1 }, left ? { left: x - size / 2, right: 20 } : { right: width - x - size / 2, left: 20 }]}
                    >
                        <View style={{ width: size, height: size }}>
                            {next && <View style={[styles.ring, { width: size + 14, height: size + 14, borderRadius: size }]} />}
                            <LinearGradient
                                colors={lesson.done ? [HONEST.goldPale, HONEST.gold, HONEST.goldMetal2] : next ? [HONEST.nebulaTint, HONEST.nebulaGlow, HONEST.nebulaDeep] : [colors.surface, colors.surface, colors.surface]}
                                locations={[0, 0.45, 1]} start={{ x: 0.2, y: 0.1 }} end={{ x: 0.85, y: 0.95 }}
                                style={[styles.node, { borderRadius: size / 2, borderWidth: lit ? 0 : 1.5, borderColor: colors.border }]}
                            >
                                <Icon size={next ? 30 : 27} strokeWidth={lesson.done ? 2.4 : 1.7} color={lesson.done ? HONEST.void : next ? HONEST.starlight : colors.muted} />
                            </LinearGradient>
                        </View>
                        <View style={{ flex: 1, alignItems: left ? 'flex-start' : 'flex-end' }}>
                            <Txt numberOfLines={2} color={lit ? 'text' : 'muted'} style={{ fontFamily: FONT.bold, fontSize: next ? 18 : 16, lineHeight: 23, textAlign: left ? 'left' : 'right' }}>{lesson.title}</Txt>
                            <Txt v="small" color={next ? 'accentText' : 'muted'}>{lesson.done ? 'Done' : next ? 'Continue here' : lesson.video_platform ? 'Video' : 'Reading'}</Txt>
                        </View>
                    </Pressable>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    spot: { position: 'absolute', alignItems: 'center', gap: 16 },
    node: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    ring: { position: 'absolute', left: -7, top: -7, borderWidth: 1.5, borderColor: `${HONEST.gold}8c` },
});
