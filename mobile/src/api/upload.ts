import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from './client';
import { ENV } from './env';
import { uploadProblem } from './errors';

export interface Uploaded { key: string; url: string }

async function token(): Promise<string> {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error('Please sign in again.');
    return data.session.access_token;
}

/**
 * Expo's fetch cannot send a file by its address, and XMLHttpRequest can. It
 * also reports progress.
 */
function sendFile(uri: string, folder: string, access: string, onProgress?: (part: number) => void): Promise<Uploaded> {
    return new Promise((resolve, reject) => {
        const body = new FormData();
        body.append('folder', folder);
        body.append('file', { uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
        const request = new XMLHttpRequest();
        request.open('POST', `${ENV.apiUrl}/api/upload/file`);
        request.setRequestHeader('Authorization', `Bearer ${access}`);
        request.timeout = 60_000;
        request.upload.onprogress = event => { if (event.lengthComputable) onProgress?.(event.loaded / event.total); };
        request.onerror = () => reject(new Error('No connection. The photo was not sent.'));
        request.ontimeout = () => reject(new Error('The photo took too long to send.'));
        request.onload = () => {
            let result: { key?: string; publicUrl?: string; error?: string } = {};
            try { result = JSON.parse(request.responseText); } catch { /* handled below */ }
            if (request.status < 200 || request.status > 299 || !result.key || !result.publicUrl) return reject(uploadProblem(request.status, result.error));
            resolve({ key: result.key, url: result.publicUrl });
        };
        request.send(body);
    });
}

/**
 * Shrinks a photo and sends it as JPEG. iPhone photos are often HEIC, which
 * the server does not accept. Saving it again also drops the photo's location.
 */
export async function uploadPhoto(uri: string, folder: string, maxSide = 1600, onProgress?: (part: number) => void): Promise<Uploaded> {
    const original = await ImageManipulator.manipulate(uri).renderAsync();
    const scale = Math.min(1, maxSide / Math.max(original.width, original.height));
    const image = scale < 1
        ? await ImageManipulator.manipulate(uri).resize({ width: Math.round(original.width * scale) }).renderAsync()
        : original;
    const file = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
    return sendFile(file.uri, folder, await token(), onProgress);
}

/** Removes a file of your own. A failure only leaves an unused file behind. */
export async function deleteUpload(marker: string): Promise<void> {
    await fetch(`${ENV.apiUrl}/api/upload/delete`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` }, body: JSON.stringify({ key: marker.replace(/^private:/, '') }) }).catch(() => undefined);
}
