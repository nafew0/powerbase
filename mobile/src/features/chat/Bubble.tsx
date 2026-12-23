import { memo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import { PHOTO_ONLY, type Message } from '@/api/chat';
import { openFile } from '@/features/learn/openFile';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { FileText } from '@/ui/icons';
import { Photo } from '@/ui/Photo';
import { PhotoViewer } from '@/ui/PhotoViewer';
import { Txt } from '@/ui/Txt';

/** A message still on its way, or one that did not leave the phone. */
export interface Outgoing { id: string; text: string; photos: string[]; created_at: string; failed: boolean; progress: string | null; /** Why the database refused it, in words for the member. */ reason?: string }

const WEB_LINK = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/g;

interface Props {
    message: Message;
    mine: boolean;
    by: string;
    day: string | null;
    time: string | null;
    last: boolean;
    outgoing?: Outgoing;
    onHold?: () => void;
    onRetry?: () => void;
}

export const Bubble = memo(function Bubble({ message, mine, by, day, time, last, outgoing, onHold, onRetry }: Props) {
    const { colors } = useTheme();
    const still = useStill();
    const [open, setOpen] = useState<number | null>(null);
    const images = message.files.filter(file => file.type === 'image');
    const others = message.files.filter(file => file.type !== 'image');
    const words = message.files.length && message.content === PHOTO_ONLY ? '' : message.content;
    const ink = mine ? colors.onAccent : colors.text;
    const wide = images.length === 1;
    return (
        <Animated.View entering={outgoing && !still ? FadeInDown.duration(260) : undefined}>
            {day && <Txt v="small" color="muted" accessibilityRole="header" style={styles.day}>{day}</Txt>}
            <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: 4, marginBottom: last ? 10 : 3 }}>
                {images.length > 0 && (
                    <View style={[styles.photos, { width: wide ? 236 : 242 }]}>
                        {images.map((image, i) => (
                            <Pressable key={image.id} accessibilityRole="imagebutton" accessibilityLabel={`Photo ${images.length > 1 ? `${i + 1} of ${images.length} ` : ''}from ${by}`} disabled={Boolean(outgoing)} onPress={() => setOpen(i)} onLongPress={onHold}>
                                {outgoing
                                    ? <Image source={image.url} contentFit="cover" style={[wide ? styles.one : styles.few, { opacity: outgoing.failed ? 0.5 : 0.75 }]} />
                                    : <Photo url={image.url} style={wide ? styles.one : styles.few} />}
                            </Pressable>
                        ))}
                    </View>
                )}
                {others.map(file => (
                    <Pressable key={file.id} accessibilityRole="button" accessibilityLabel={`Open ${file.name}`} onLongPress={onHold} onPress={() => void openFile(file.url, file.name).catch(() => Alert.alert('The file could not be opened', 'Check your connection and try again.'))} style={[styles.file, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                        <FileText size={20} strokeWidth={1.7} color={colors.muted} />
                        <View style={{ flexShrink: 1 }}><Txt numberOfLines={1}>{file.name}</Txt><Txt v="small" color="muted">Tap to open</Txt></View>
                    </Pressable>
                ))}
                {Boolean(words) && (
                    <Pressable accessibilityHint={onHold ? 'Hold for more' : undefined} onLongPress={onHold} style={[styles.bubble, mine
                        ? { backgroundColor: colors.accent, borderBottomRightRadius: last ? 6 : 20, opacity: outgoing ? 0.75 : 1 }
                        : { backgroundColor: colors.surface, borderBottomLeftRadius: last ? 6 : 20 }]}>
                        <Txt style={{ fontSize: 16, lineHeight: 23, color: ink }}>
                            {words.split(WEB_LINK).map((part, i) => (i % 2
                                ? <Txt key={i} accessibilityRole="link" onPress={() => void Linking.openURL(part).catch(() => undefined)} style={{ fontSize: 16, lineHeight: 23, color: ink, textDecorationLine: 'underline' }}>{part}</Txt>
                                : part))}
                        </Txt>
                    </Pressable>
                )}
                {outgoing?.failed
                    ? <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}><Txt v="small" color="error" style={{ fontFamily: FONT.medium }}>{outgoing.reason ? `Not sent. ${outgoing.reason}` : 'Not sent. Tap to try again'}</Txt></Pressable>
                    : (outgoing || time) && <Txt v="small" color="faint" style={styles.time}>{outgoing ? outgoing.progress ?? 'Sending' : time}</Txt>}
            </View>
            {images.length > 0 && !outgoing && <PhotoViewer images={images} open={open} onClose={() => setOpen(null)} label={i => `Photo ${i + 1} of ${images.length} from ${by}`} />}
        </Animated.View>
    );
});

const styles = StyleSheet.create({
    day: { textAlign: 'center', marginVertical: 14 },
    bubble: { maxWidth: '80%', paddingHorizontal: 16, paddingVertical: 11, borderRadius: 20 },
    photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
    one: { width: 236, height: 177, borderRadius: 20 },
    few: { width: 119, height: 119, borderRadius: 16 },
    file: { flexDirection: 'row', alignItems: 'center', gap: 12, maxWidth: '80%', padding: 14, borderRadius: 18, borderWidth: 1 },
    time: { fontSize: 12, lineHeight: 16, paddingHorizontal: 4 },
    retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
});
