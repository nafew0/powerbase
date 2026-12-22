import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { HONEST } from '@/theme/tokens';
import { Photo } from '@/ui/Photo';
import { PhotoViewer } from '@/ui/PhotoViewer';
import { Txt } from '@/ui/Txt';

/** One large photo, or a grid of up to four. Tap to see them full screen. */
export function PostPhotos({ images, by }: { images: { id: string; url: string }[]; by: string }) {
    const [open, setOpen] = useState<number | null>(null);
    if (!images.length) return null;
    const single = images.length === 1;
    const label = (i: number) => (single ? `Photo by ${by}` : `Photo ${i + 1} of ${images.length} by ${by}`);
    return (
        <>
            <View style={styles.grid}>
                {images.slice(0, 4).map((image, i) => (
                    <Pressable key={image.id} accessibilityRole="imagebutton" accessibilityLabel={label(i)} onPress={() => setOpen(i)}
                        style={{ width: single || (images.length === 3 && i === 0) ? '100%' : '49%', flexGrow: 1 }}>
                        <Photo url={image.url} style={{ width: '100%', aspectRatio: single ? 3 / 2 : images.length === 3 && i === 0 ? 2 : 1, borderRadius: 18 }} />
                        {i === 3 && images.length > 4 && <View style={styles.more}><Txt v="title" style={{ color: HONEST.starlight }}>+{images.length - 4}</Txt></View>}
                    </Pressable>
                ))}
            </View>
            <PhotoViewer images={images} open={open} onClose={() => setOpen(null)} label={label} />
        </>
    );
}

const styles = StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    more: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: `${HONEST.voidDeep}99`, pointerEvents: 'none' },
});
