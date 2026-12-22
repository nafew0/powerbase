import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { listClassrooms, type Classroom } from '@/api/learn';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Arc } from '@/ui/Arc';
import { Button } from '@/ui/Button';
import { ChevronRight, GraduationCap, Lock } from '@/ui/icons';
import { Photo } from '@/ui/Photo';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';
import { usePull } from '@/ui/usePull';

const open = (room: Classroom) => router.push(`/classrooms/${room.slug}`);
const lessons = (n: number) => (n ? `${n} ${n === 1 ? 'lesson' : 'lessons'}` : 'No lessons yet');

function Cover({ room, size }: { room: Classroom; size: number }) {
    const [failed, setFailed] = useState(false);
    return room.cover_url && !failed ? <Photo url={room.cover_url} onError={() => setFailed(true)} style={StyleSheet.absoluteFill} /> : (
        <LinearGradient colors={[HONEST.void3, HONEST.nebulaDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.center]}><GraduationCap size={size} strokeWidth={1.4} color={HONEST.gold} /></LinearGradient>
    );
}

/** A classroom someone is in: cover, progress and what comes next. */
function Mine({ room }: { room: Classroom }) {
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={`${room.name}. ${room.done} of ${room.lessons} lessons done${room.next ? `. Next: ${room.next.title}` : ''}`} onPress={() => open(room)} style={({ pressed }) => [styles.card, { opacity: pressed ? 0.85 : 1 }]}>
            <View style={{ height: 200 }}><Cover room={room} size={64} /></View>
            <LinearGradient colors={[`${HONEST.void2}00`, HONEST.void2]} locations={[0.2, 0.62]} style={StyleSheet.absoluteFill} />
            <View style={styles.words}>
                <Txt v="title" style={{ fontSize: 30, lineHeight: 37, color: HONEST.starlight }}>{room.name}</Txt>
                {room.description && <Txt numberOfLines={2} style={{ color: HONEST.starlight }}>{room.description}</Txt>}
                <View style={styles.progress}>
                    <Arc size={62} stroke={4} progress={room.lessons ? room.done / room.lessons : 0} label={`${room.name} progress`} />
                    <View style={{ flex: 1 }}>
                        <Txt v="strong" style={{ color: HONEST.starlight }}>{room.lessons ? `${room.done} of ${room.lessons} lessons done` : 'No lessons yet'}</Txt>
                        {room.lessons > 0 && <Txt v="small" numberOfLines={1} style={{ color: HONEST.silver }}>{room.next ? `Next: ${room.next.title}` : 'You finished it'}</Txt>}
                    </View>
                </View>
            </View>
        </Pressable>
    );
}

export default function Classrooms() {
    const { userId } = useSession();
    const { colors } = useTheme();
    const { data, isPending, isError, refetch } = useQuery({ queryKey: ['classrooms'], queryFn: () => listClassrooms(userId!), enabled: Boolean(userId) });
    const pull = usePull(refetch);
    const mine = data?.filter(room => room.joined) ?? [];
    const others = data?.filter(room => !room.joined) ?? [];
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.6} seed={191} />
            <TopBar />
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 50, gap: 20 }} refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}>
                <View style={{ gap: 4 }}><Txt v="title" accessibilityRole="header">Classrooms</Txt><Txt color="muted">Short lessons from people who do the work.</Txt></View>
                {isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 32 }} /> : isError ? (
                    <View style={{ gap: 16 }}><Txt color="muted">The classrooms could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void refetch()} /></View>
                ) : !data?.length ? <Txt color="muted">The first classroom is on its way.</Txt> : null}
                {mine.map(room => <Mine key={room.id} room={room} />)}
                {others.length > 0 && (
                    <View>
                        <Txt v="section" accessibilityRole="header" style={{ marginBottom: 4 }}>{mine.length ? 'More to join' : 'Pick one to start'}</Txt>
                        {others.map(room => (
                            <Pressable key={room.id} accessibilityRole="button" onPress={() => open(room)} style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}>
                                <View style={styles.thumb}><Cover room={room} size={30} /></View>
                                <View style={{ flex: 1, gap: 4 }}>
                                    <Txt style={{ fontFamily: FONT.display, fontSize: 20, lineHeight: 25 }}>{room.name}</Txt>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{room.is_private && <Lock size={13} color={colors.muted} />}<Txt v="small" color="muted">{lessons(room.lessons)}, {room.members} {room.members === 1 ? 'member' : 'members'}</Txt></View>
                                </View>
                                <ChevronRight size={20} color={colors.faint} />
                            </Pressable>
                        ))}
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    center: { alignItems: 'center', justifyContent: 'center' },
    card: { borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: `${HONEST.gold}59`, backgroundColor: HONEST.void2 },
    words: { marginTop: -56, padding: 20, gap: 8 },
    progress: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth },
    thumb: { width: 96, height: 84, borderRadius: 16, overflow: 'hidden' },
});
