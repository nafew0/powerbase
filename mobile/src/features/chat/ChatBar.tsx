import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { tap } from '@/game/haptics';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { ArrowUp, ImagePlus, X } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';

const MAX_PHOTOS = 4;

/** Write a message, add photos. Sending is instant; the chat shows the progress. */
export function ChatBar({ name, bottom, onSend }: { name: string; bottom: number; onSend: (text: string, photos: string[]) => void }) {
    const { colors, mode } = useTheme();
    const [text, setText] = useState('');
    // The field keeps its own text (see useOwnText); this is the newest copy of it.
    const typed = useRef('');
    const input = useRef<ComponentRef<typeof TextInput>>(null);
    const type = (value: string) => { typed.current = value; setText(value); };
    const [photos, setPhotos] = useState<string[]>([]);
    const ready = text.trim().length > 0 || photos.length > 0;

    async function pick() {
        const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS - photos.length, orderedSelection: true, quality: 1 });
        if (!picked.canceled) setPhotos(old => [...new Set([...old, ...picked.assets.map(asset => asset.uri)])].slice(0, MAX_PHOTOS));
    }
    const send = () => {
        const words = typed.current.trim();
        if (!words && !photos.length) return;
        tap();
        onSend(words, photos);
        input.current?.clear();
        type('');
        setPhotos([]);
    };
    return (
        <View style={[styles.bar, { backgroundColor: colors.well, borderColor: colors.border, paddingBottom: Math.max(bottom - 6, 10) }]}>
            {photos.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingHorizontal: 6 }}>
                    {photos.map(uri => (
                        <View key={uri}>
                            <Image source={uri} contentFit="cover" accessibilityLabel="Chosen photo" style={styles.photo} />
                            <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" onPress={() => setPhotos(old => old.filter(item => item !== uri))} style={styles.remove}><View style={styles.dot}><X size={14} strokeWidth={2.4} color={HONEST.starlight} /></View></Pressable>
                        </View>
                    ))}
                </ScrollView>
            )}
            <View style={styles.row}>
                <View style={{ height: 50, justifyContent: 'center' }}><IconButton icon={ImagePlus} label="Send a photo" color={photos.length < MAX_PHOTOS ? colors.muted : colors.faint} onPress={() => { if (photos.length < MAX_PHOTOS) void pick(); }} /></View>
                <TextInput
                    accessibilityLabel={`Message ${name}`}
                    placeholder={`Message ${name.split(' ')[0]}`}
                    placeholderTextColor={colors.faint}
                    keyboardAppearance={mode === 'night' ? 'dark' : 'light'}
                    selectionColor={colors.accent}
                    ref={input}
                    onChangeText={type}
                    multiline
                    maxLength={5000}
                    maxFontSizeMultiplier={1.5}
                    // After sending, iOS keeps the height of the old text.
                    style={[styles.input, !text && { height: 50 }, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
                />
                <Pressable accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !ready }} disabled={!ready} onPress={send} style={[styles.send, { backgroundColor: colors.accent, opacity: ready ? 1 : 0.45 }]}>
                    <ArrowUp size={24} strokeWidth={2.2} color={colors.onAccent} />
                </Pressable>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 8, paddingRight: 14, paddingTop: 10, gap: 10 },
    row: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
    input: { flex: 1, minHeight: 50, maxHeight: 140, borderRadius: 25, borderWidth: 1, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, marginRight: 4, fontFamily: FONT.body, fontSize: 16 },
    send: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
    photo: { width: 76, height: 76, borderRadius: 14 },
    remove: { position: 'absolute', right: 0, top: 0, width: 44, height: 44, alignItems: 'flex-end', padding: 4 },
    dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: `${HONEST.voidDeep}cc` },
});
