// Where a lesson's video comes from: a YouTube or Vimeo link, or a file
// uploaded to the classroom's private folder.
export type VideoPlatform = 'youtube' | 'vimeo' | 'upload';

export interface VideoInfo {
    platform: 'youtube' | 'vimeo';
    videoId: string;
    thumbnailUrl: string;
}

const YOUTUBE = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})(?![a-zA-Z0-9_-])/;
const VIMEO = /vimeo\.com\/(?:video\/)?([0-9]+)/;

export function parseVideoUrl(url: string): VideoInfo | null {
    const youtube = YOUTUBE.exec(url);
    if (youtube) {
        return { platform: 'youtube', videoId: youtube[1], thumbnailUrl: `https://img.youtube.com/vi/${youtube[1]}/maxresdefault.jpg` };
    }
    const vimeo = VIMEO.exec(url);
    if (vimeo) return { platform: 'vimeo', videoId: vimeo[1], thumbnailUrl: `https://vumbnail.com/${vimeo[1]}.jpg` };
    return null;
}

export function embedUrl(platform: string | null, videoId: string | null, autoplay = false): string | null {
    if (!videoId) return null;
    if (platform === 'youtube') return `https://www.youtube.com/embed/${videoId}?autoplay=${autoplay ? 1 : 0}&rel=0`;
    if (platform === 'vimeo') return `https://player.vimeo.com/video/${videoId}?autoplay=${autoplay ? 1 : 0}`;
    return null;
}

export function lessonThumbnail(platform: string | null, videoId: string | null): string | null {
    if (platform === 'youtube') return `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
    if (platform === 'vimeo') return `https://vumbnail.com/${videoId}.jpg`;
    return null;
}
