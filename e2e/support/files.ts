import { crc32, deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

function chunk(type: string, data: Buffer) {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const size = Buffer.alloc(4), sum = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([size, body, sum]);
}

/** A real picture of one colour, ready for setInputFiles(). */
export function picture(name = 'photo.png', [red, green, blue] = [212, 163, 42], side = 64) {
    const head = Buffer.alloc(13);
    head.writeUInt32BE(side, 0);
    head.writeUInt32BE(side, 4);
    head.set([8, 2, 0, 0, 0], 8);
    const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: side }, () => [red, green, blue]).flat())]);
    const buffer = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head),
        chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: side }, () => row)))), chunk('IEND', Buffer.alloc(0)),
    ]);
    return { name, mimeType: 'image/png', buffer };
}

/** Two seconds of colour bars. VP9 inside MP4, because the test browser has no H.264. */
export const LESSON_VIDEO = fileURLToPath(new URL('./lesson.mp4', import.meta.url));
