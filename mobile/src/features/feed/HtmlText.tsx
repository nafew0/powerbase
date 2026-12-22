import { memo, useMemo, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { toBlocks, type Block } from '@/lib/html';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Photo } from '@/ui/Photo';
import { Txt } from '@/ui/Txt';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

const strong = (bold?: boolean, italic?: boolean) => (bold ? (italic ? FONT.boldItalic : FONT.bold) : italic ? FONT.italic : FONT.body);

/** Cuts long posts at a block, or inside the first one, for the feed. */
function shorten(blocks: Block[], max: number): { blocks: Block[]; cut: boolean } {
    const out: Block[] = [];
    let left = max;
    for (const block of blocks) {
        const length = block.spans.reduce((n, span) => n + span.text.length, 0);
        if (length <= left) { out.push(block); left -= length; continue; }
        if (out.length && left < 60) return { blocks: out, cut: true };
        const spans = [];
        for (const span of block.spans) {
            if (span.text.length <= left) { spans.push(span); left -= span.text.length; continue; }
            spans.push({ ...span, text: `${span.text.slice(0, left).replace(/\s+\S*$/, '')}…` });
            break;
        }
        return { blocks: [...out, { ...block, spans }], cut: true };
    }
    return { blocks: out, cut: false };
}

/** A picture inside the text, in its own shape. */
function LessonPicture({ url, alt }: { url: string; alt?: string }) {
    const [ratio, setRatio] = useState(16 / 10);
    return <Photo url={url} accessibilityLabel={alt || 'Picture'} onLoad={event => { if (event.source.height) setRatio(event.source.width / event.source.height); }} style={{ width: '100%', aspectRatio: ratio, borderRadius: 16 }} />;
}

/** A post's text. With `max`, long posts end in "Read more". */
export const HtmlText = memo(function HtmlText({ html, max, large }: { html: string; max?: number; large?: boolean }) {
    const { colors } = useTheme();
    const { blocks, cut } = useMemo(() => { const all = toBlocks(html); return max ? shorten(all, max) : { blocks: all, cut: false }; }, [html, max]);
    const v = large ? 'lead' : 'body';
    return (
        <View style={{ gap: large ? 14 : 9 }}>
            {blocks.map((block, i) => {
                if (block.kind === 'image') return <LessonPicture key={i} url={block.src!} alt={block.alt} />;
                const words = block.spans.map((span, j) => (
                    <Txt
                        key={j}
                        v={v}
                        {...(span.href && { accessibilityRole: 'link' as const, onPress: () => void Linking.openURL(span.href!).catch(() => undefined) })}
                        style={{
                            // Phones do not slant these fonts by themselves, so italics have their own files.
                            fontFamily: strong(span.bold || block.kind === 'heading', span.italic),
                            ...(block.kind === 'heading' && { fontSize: large ? 20 : 17, lineHeight: large ? 27 : 23 }),
                            ...((span.code || block.kind === 'code') && { fontFamily: MONO, fontSize: 14 }),
                            ...(span.href && { color: colors.accentText }),
                            textDecorationLine: span.underline || span.href ? 'underline' : span.strike ? 'line-through' : 'none',
                        }}
                    >{span.text}</Txt>
                ));
                if (block.kind === 'item') return (
                    <View key={i} style={{ flexDirection: 'row', gap: 10, paddingLeft: ((block.depth ?? 1) - 1) * 18 }}>
                        <Txt v={v} color="accentText">{block.marker}</Txt>
                        <Txt v={v} style={{ flex: 1 }}>{words}</Txt>
                    </View>
                );
                if (block.kind === 'quote') return <View key={i} style={{ borderLeftWidth: 2, borderColor: HONEST.goldMetal2, paddingLeft: 14 }}><Txt v={v} color="muted">{words}</Txt></View>;
                if (block.kind === 'code') return <View key={i} style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 12 }}><Txt v={v}>{words}</Txt></View>;
                return <Txt key={i} v={v}>{words}</Txt>;
            })}
            {cut && <Txt v={v} color="accentText" style={{ fontFamily: FONT.medium }}>Read more</Txt>}
        </View>
    );
});
