import { useState } from 'react';
import { FlatList, Modal, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HONEST } from '@/theme/tokens';
import { X } from './icons';
import { IconButton } from './IconButton';
import { Photo } from './Photo';
import { Txt } from './Txt';

/** Photos full screen: swipe between them, pinch to zoom. */
export function PhotoViewer({ images, open, onClose, label }: { images: { id: string; url: string }[]; open: number | null; onClose: () => void; label: (index: number) => string }) {
    const { width, height } = useWindowDimensions();
    const { top } = useSafeAreaInsets();
    const [at, setAt] = useState(0);
    return (
        <Modal visible={open !== null} onShow={() => setAt(open ?? 0)} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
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
                    <Txt v="small" style={{ color: HONEST.starlight, paddingLeft: 16 }}>{images.length === 1 ? '' : `${at + 1} of ${images.length}`}</Txt>
                    <IconButton icon={X} label="Close photo" color={HONEST.starlight} onPress={onClose} />
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    bar: { position: 'absolute', left: 0, right: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
