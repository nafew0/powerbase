import { useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HONEST } from '@/theme/tokens';
import { X } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Photo } from '@/ui/Photo';
import { Txt } from '@/ui/Txt';

/** One large photo, or a grid of up to four. Tap to see them full screen. */
export function PostPhotos({ images, by }: { images: { id: string; url: string }[]; by: string }) {
    const { width, height } = useWindowDimensions();
    const { top } = useSafeAreaInsets();
    const [open, setOpen] = useState<number | null>(null);
    const [at, setAt] = useState(0);
    if (!images.length) return null;
    const single = images.length === 1;
    const label = (i: number) => (single ? `Photo by ${by}` : `Photo ${i + 1} of ${images.length} by ${by}`);
    return (
        <>
            <View style={styles.grid}>
                {images.slice(0, 4).map((image, i) => (
                    <Pressable key={image.id} accessibilityRole="imagebutton" accessibilityLabel={label(i)} onPress={() => { setAt(i); setOpen(i); }}
                        style={{ width: single || (images.length === 3 && i === 0) ? '100%' : '49%', flexGrow: 1 }}>
                        <Photo url={image.url} style={{ width: '100%', aspectRatio: single ? 3 / 2 : images.length === 3 && i === 0 ? 2 : 1, borderRadius: 18 }} />
                        {i === 3 && images.length > 4 && <View style={styles.more}><Txt v="title" style={{ color: HONEST.starlight }}>+{images.length - 4}</Txt></View>}
                    </Pressable>
                ))}
            </View>
            <Modal visible={open !== null} animationType="fade" onRequestClose={() => setOpen(null)} statusBarTranslucent>
                <View style={{ flex: 1, backgroundColor: HONEST.voidDeep }}>
                    <FlatList
                        data={images}
                        horizontal
                        pagingEnabled
                        initialScrollIndex={open ?? 0}
                        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
                        keyExtractor={item => item.id}
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={event => setAt(Math.round(event.nativeEvent.contentOffset.x / width))}
                        renderItem={({ item, index }) => (
                            <ScrollView maximumZoomScale={4} centerContent style={{ width }} contentContainerStyle={{ width, height }}>
                                <Photo url={item.url} contentFit="contain" accessibilityLabel={label(index)} style={{ width, height, backgroundColor: 'transparent' }} />
                            </ScrollView>
                        )}
                    />
                    <View style={[styles.bar, { top: top + 4 }]}>
                        <Txt v="small" style={{ color: HONEST.starlight, paddingLeft: 16 }}>{single ? '' : `${at + 1} of ${images.length}`}</Txt>
                        <IconButton icon={X} label="Close photo" color={HONEST.starlight} onPress={() => setOpen(null)} />
                    </View>
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    more: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: `${HONEST.voidDeep}99`, pointerEvents: 'none' },
    bar: { position: 'absolute', left: 0, right: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
