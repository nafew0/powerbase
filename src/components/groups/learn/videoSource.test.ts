import { describe, expect, it } from 'vitest';
import { embedUrl, parseVideoUrl } from './videoSource';

describe('lesson video links', () => {
    it.each([
        ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'youtube', 'dQw4w9WgXcQ'],
        ['https://www.youtube.com/watch?list=abc&v=dQw4w9WgXcQ&t=10', 'youtube', 'dQw4w9WgXcQ'],
        ['https://youtu.be/dQw4w9WgXcQ?si=x', 'youtube', 'dQw4w9WgXcQ'],
        ['https://youtube.com/shorts/dQw4w9WgXcQ', 'youtube', 'dQw4w9WgXcQ'],
        ['https://vimeo.com/76979871', 'vimeo', '76979871'],
        ['https://player.vimeo.com/video/76979871', 'vimeo', '76979871'],
    ])('reads %s', (url, platform, videoId) => {
        expect(parseVideoUrl(url)).toMatchObject({ platform, videoId });
    });

    it('rejects other links', () => {
        expect(parseVideoUrl('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
        expect(parseVideoUrl('not a link')).toBeNull();
    });

    it('has no embed for uploads or text lessons', () => {
        expect(embedUrl('upload', 'clip.mp4')).toBeNull();
        expect(embedUrl(null, null)).toBeNull();
    });
});
