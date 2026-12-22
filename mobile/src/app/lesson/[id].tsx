import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { classroomOutline, getLesson, markLesson, type ModuleRow } from '@/api/learn';
import type { Comment } from '@/api/feed';
import { queryClient } from '@/api/query';
import { CommentBar } from '@/features/feed/CommentBar';
import { CommentList } from '@/features/feed/CommentList';
import { HtmlText } from '@/features/feed/HtmlText';
import { LessonVideo } from '@/features/learn/LessonVideo';
import { finishes, position } from '@/features/learn/path';
import { Confetti } from '@/game/Confetti';
import { rewardHaptic, tap } from '@/game/haptics';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { ChevronLeft, ChevronRight, MessageCircle, type LucideIcon } from '@/ui/icons';
import { Sheet } from '@/ui/Sheet';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

function Step({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress?: () => void }) {
    const { colors } = useTheme();
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !onPress }} disabled={!onPress} onPress={() => { tap(); onPress?.(); }} style={[styles.step, { borderColor: `${HONEST.gold}73`, opacity: onPress ? 1 : 0.35 }]}>
            <Icon size={22} color={colors.accentText} />
        </Pressable>
    );
}

export default function LessonScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { userId } = useSession();
    const { colors } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const [talking, setTalking] = useState(false);
    const [replyTo, setReplyTo] = useState<Comment | null>(null);
    const [finished, setFinished] = useState<ModuleRow | null>(null);
    const [burst, setBurst] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const { data: lesson, isPending, isError, refetch } = useQuery({ queryKey: ['lesson', id], queryFn: () => getLesson(id) });
    const key = ['outline', lesson?.group_id];
    const { data: modules } = useQuery({ queryKey: key, queryFn: () => classroomOutline(lesson!.group_id, userId!), enabled: Boolean(lesson && userId) });
    const place = modules && position(modules, id);
    const done = Boolean(place?.lesson?.done);
    const go = (to?: { id: string } | null) => (to ? () => router.replace(`/lesson/${to.id}`) : undefined);

    const setDone = (to: boolean) => queryClient.setQueryData<ModuleRow[]>(key, old => old?.map(module => ({ ...module, lessons: module.lessons.map(row => (row.id === id ? { ...row, done: to } : row)) })));
    async function toggle() {
        if (!userId || !place?.lesson) return;
        const wins = !done && finishes(place.module, id);
        setError(null);
        setDone(!done);
        try {
            await markLesson(userId, place.lesson, !done);
            if (!done) { rewardHaptic(wins ? 3 : 1); if (wins) { setBurst(n => n + 1); setFinished(place.module); } }
            void queryClient.invalidateQueries({ queryKey: ['classrooms'] });
        } catch { setDone(done); setError('That was not saved. Check your connection and try again.'); }
    }

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.5} seed={203} />
            <TopBar title={place?.module?.title} />
            {!lesson ? (
                <View style={{ padding: 32, gap: 16 }}>{isPending ? <ActivityIndicator color={colors.accent} /> : <><Txt color="muted" style={{ textAlign: 'center' }}>{isError ? 'The lesson could not be loaded. Check your connection.' : 'This lesson is gone, or its classroom is private.'}</Txt>{isError && <Button title="Try again" kind="secondary" onPress={() => void refetch()} />}</>}</View>
            ) : <>
                <LessonVideo lesson={lesson} />
                <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ padding: 20, paddingBottom: 32, gap: 16 }}>
                    <View style={{ gap: 6 }}>
                        <Txt v="title" accessibilityRole="header">{lesson.title}</Txt>
                        {place && place.index >= 0 && <Txt color="muted">Lesson {place.index + 1} of {place.total}</Txt>}
                    </View>
                    {lesson.description && <Txt v="lead">{lesson.description}</Txt>}
                    {lesson.content && <HtmlText html={lesson.content} large />}
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                        <Txt v="section" accessibilityRole="header">Comments</Txt>
                        {!talking && <Pressable accessibilityRole="button" onPress={() => { tap(); setTalking(true); }} style={styles.talk}><MessageCircle size={18} strokeWidth={1.7} color={colors.accentText} /><Txt v="small" color="accentText">Add a comment</Txt></Pressable>}
                    </View>
                    <CommentList target={{ recording: id }} onReply={comment => { setTalking(true); setReplyTo(comment); }} />
                </ScrollView>
                {talking ? <CommentBar target={{ recording: id }} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} onSent={() => setTimeout(() => scroll.current?.scrollToEnd(), 500)} /> : (
                    <View style={[styles.footer, { paddingBottom: Math.max(bottom, 12) + 4, backgroundColor: colors.bg }]}>
                        <ErrorText>{error}</ErrorText>
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            <Step icon={ChevronLeft} label="Previous lesson" onPress={go(place?.previous)} />
                            <View style={{ flex: 1 }}><Button title={done ? 'Done' : 'Mark complete'} kind={done ? 'secondary' : 'primary'} disabled={!place?.lesson} onPress={() => void toggle()} accessibilityHint={done ? 'Marks it as not done' : undefined} /></View>
                            <Step icon={ChevronRight} label="Next lesson" onPress={go(place?.next)} />
                        </View>
                    </View>
                )}
            </>}
            <Sheet open={Boolean(finished)} onClose={() => setFinished(null)} above={<Confetti burst={burst} count={60} />}>
                <View style={{ alignItems: 'center', gap: 12, paddingTop: 8 }}>
                    <Badge kind="star" size={110} />
                    <Txt v="title" style={{ textAlign: 'center' }}>You finished {finished?.title}</Txt>
                    <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 8 }}>
                        {place?.next && <Button title={`Next: ${place.next.title}`} onPress={() => { setFinished(null); go(place.next)?.(); }} />}
                        <Button title="Stay here" kind={place?.next ? 'ghost' : 'primary'} onPress={() => setFinished(null)} />
                    </View>
                </View>
            </Sheet>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    step: { width: 56, minHeight: 56, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    footer: { paddingHorizontal: 20, paddingTop: 10, gap: 8 },
    talk: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
});
