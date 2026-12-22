import { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '@/theme/ThemeProvider';
import { Planet, RING, type Ring } from './Planet';

/** A member's photo, or their planet when there is none or it fails to load. */
export function Avatar({ name, url, size = 44, ring }: { name: string; url?: string | null; size?: number; ring?: Ring }) {
    const { colors } = useTheme();
    const [failed, setFailed] = useState<string | null>(null);
    if (!url || failed === url) return <Planet name={name} size={size} ring={ring} />;
    return (
        <View style={ring && { padding: 2, margin: -3.5, borderWidth: 1.5, borderRadius: size, borderColor: RING[ring], backgroundColor: colors.bg }}>
            <Image
                source={url}
                onError={() => setFailed(url)}
                accessibilityLabel={ring ? `${name}, ${ring} badge this week` : name}
                contentFit="cover"
                transition={200}
                style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.raised }}
            />
        </View>
    );
}
