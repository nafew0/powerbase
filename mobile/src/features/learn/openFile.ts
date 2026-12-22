import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { tokenStore } from '@/api/client';
import { ENV } from '@/api/env';
import { base64Url } from '@/lib/base64';

const folder = () => new Directory(Paths.cache, 'pb-files');

/** Opens a private file with the phone's own viewer, or offers to share it. */
export async function openFile(url: string, name: string): Promise<void> {
    const key = url.startsWith('private:') ? url.slice('private:'.length) : null;
    const place = folder();
    if (!place.exists) place.create({ intermediates: true });
    const file = new File(place, name.replace(/[/\\:*?"<>|\u0000-\u001f]/g, '-').replace(/^\.+/, '').slice(-120) || 'file');
    if (file.exists) file.delete();
    await File.downloadFileAsync(key ? `${ENV.apiUrl}/api/upload/content/${base64Url(key)}` : url, file, key ? { headers: { Authorization: `Bearer ${tokenStore.get() ?? ''}` } } : undefined);
    if (await File.canPreview(file).catch(() => false)) await file.preview();
    else await Sharing.shareAsync(file.uri);
}

/** Files must not stay on the phone after signing out. */
export function forgetFiles(): void {
    try { const place = folder(); if (place.exists) place.delete(); } catch { /* nothing to clear */ }
}
