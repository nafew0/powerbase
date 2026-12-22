import { useSyncExternalStore } from 'react';
import { Image, type ImageProps } from 'expo-image';
import { tokenStore } from '@/api/client';
import { ENV } from '@/api/env';
import { base64Url } from '@/lib/base64';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * A photo from a post or chat. Private ones are stored as `private:<key>` and
 * need the sign-in token; the server checks that this member may see them.
 */
export function Photo({ url, style, ...props }: { url: string } & Omit<ImageProps, 'source'>) {
    const { colors } = useTheme();
    const token = useSyncExternalStore(tokenStore.subscribe, tokenStore.get);
    const key = url.startsWith('private:') ? url.slice('private:'.length) : null;
    const source = key
        ? token ? { uri: `${ENV.apiUrl}/api/upload/content/${base64Url(key)}`, headers: { Authorization: `Bearer ${token}` }, cacheKey: key } : undefined
        : { uri: url };
    return <Image contentFit="cover" transition={200} recyclingKey={url} {...props} source={source} style={[{ backgroundColor: colors.raised }, style]} />;
}

/** Private photos must not stay on the phone after signing out. */
export async function forgetPhotos(): Promise<void> {
    await Promise.all([Image.clearMemoryCache(), Image.clearDiskCache()]).catch(() => undefined);
}
