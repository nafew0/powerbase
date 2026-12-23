import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sayError } from '@/api/errors';
import { addComment, type Comment } from '@/api/feed';
import { queryClient } from '@/api/query';
import { useGameActions } from '@/game/GameProvider';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { ErrorText } from '@/ui/ErrorText';
import { ArrowUp, X } from '@/ui/icons';
import { Txt } from '@/ui/Txt';
import { commentsKey, type CommentTarget } from './CommentList';

/** Write a comment or reply. Coins fly from the button when it earns points. */
export function CommentBar({ target, replyTo, onCancelReply, onSent }: { target: CommentTarget; replyTo: Comment | null; onCancelReply: () => void; onSent?: () => void }) {
    const { userId } = useSession();
    const { colors, mode } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const { remember } = useGameActions();
    const button = useRef<ComponentRef<typeof View>>(null);
    const input = useRef<ComponentRef<typeof TextInput>>(null);
    const [text, setText] = useState('');
    // The field keeps its own text (see useOwnText); this is the newest copy of it.
    const typed = useRef('');
    const type = (value: string) => { typed.current = value; setText(value); };
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const ready = text.trim().length > 0 && !busy;
    useEffect(() => { if (replyTo) input.current?.focus(); }, [replyTo]);

    async function send() {
        const words = typed.current;
        if (busy || !words.trim() || !userId) return;
        setBusy(true);
        setError(null);
        try {
            const fromHere = () => button.current?.measureInWindow((x, y, width, height) => remember({ x: x + width / 2, y: y + height / 2 }));
            fromHere();
            await addComment(target, userId, words, replyTo?.id ?? null);
            fromHere(); // again: a slow connection outlasts the first one
            if (typed.current === words) { input.current?.clear(); type(''); }
            onCancelReply();
            onSent?.();
            void queryClient.invalidateQueries({ queryKey: commentsKey(target) });
        } catch (e) { setError(sayError(e, 'Your comment was not sent. Check your connection and try again.')); } finally { setBusy(false); }
    }

    return (
        <View style={[styles.bar, { backgroundColor: colors.well, borderColor: colors.border, paddingBottom: Math.max(bottom - 6, 10) }]}>
            {replyTo && (
                <Pressable accessibilityRole="button" accessibilityLabel={`Replying to ${replyTo.author.name}. Tap to cancel`} onPress={onCancelReply} style={styles.reply}>
                    <Txt v="small" color="muted" style={{ flex: 1 }}>Replying to {replyTo.author.name}</Txt><X size={18} color={colors.faint} />
                </Pressable>
            )}
            <ErrorText>{error}</ErrorText>
            <View style={styles.row}>
                <TextInput
                    ref={input}
                    accessibilityLabel={replyTo ? `Reply to ${replyTo.author.name}` : 'Write a comment'}
                    placeholder={replyTo ? 'Write a reply' : 'Add something useful'}
                    placeholderTextColor={colors.faint}
                    keyboardAppearance={mode === 'night' ? 'dark' : 'light'}
                    selectionColor={colors.accent}
                    onChangeText={type}
                    multiline
                    maxLength={5000}
                    maxFontSizeMultiplier={1.5}
                    style={[styles.input, !text && { height: 50 }, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
                />
                <View ref={button} collapsable={false}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !ready }} disabled={!ready} onPress={() => void send()} style={[styles.send, { backgroundColor: colors.accent, opacity: ready || busy ? 1 : 0.45 }]}>
                        {busy ? <ActivityIndicator color={colors.onAccent} /> : <ArrowUp size={24} strokeWidth={2.2} color={colors.onAccent} />}
                    </Pressable>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingTop: 10, gap: 8 },
    row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
    reply: { flexDirection: 'row', alignItems: 'center', minHeight: 36, paddingHorizontal: 6 },
    input: { flex: 1, minHeight: 50, maxHeight: 140, borderRadius: 25, borderWidth: 1, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, fontFamily: FONT.body, fontSize: 16 },
    send: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
});
