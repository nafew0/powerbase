import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Constants from 'expo-constants';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WebView } from 'react-native-webview';
import { videoLink, type Lesson } from '@/api/learn';
import { HONEST } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Play } from '@/ui/icons';
import { Txt } from '@/ui/Txt';

function Frame({ children }: { children: React.ReactNode }) {
    const { width } = useWindowDimensions();
    return <View style={{ width, height: Math.round((width * 9) / 16), backgroundColor: HONEST.voidDeep, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}

/** Plays a file from our own server. Its link lasts three hours, so an expired one is replaced where it stopped. */
function Uploaded({ marker }: { marker: string }) {
    const [url, setUrl] = useState<string | null>(null);
    const [failed, setFailed] = useState<string | null>(null);
    const at = useRef(0);
    const renewed = useRef(0);
    const player = useVideoPlayer(url, made => { made.timeUpdateEventInterval = 1; if (at.current) { made.currentTime = at.current; made.play(); } });
    const { status, error } = useEvent(player, 'statusChange', { status: player.status });
    const [started, setStarted] = useState(false);
    const time = useEvent(player, 'timeUpdate')?.currentTime;
    useEffect(() => { if (time) at.current = time; }, [time]);

    const load = useCallback(() => {
        setFailed(null);
        videoLink(marker).then(setUrl).catch((e: Error) => setFailed(e.message));
    }, [marker]);
    useEffect(load, [load]);
    useEffect(() => {
        if (status !== 'error') return;
        // One quiet try with a new link; a second failure so soon is a real one.
        if (Date.now() - renewed.current > 60_000) { renewed.current = Date.now(); load(); } else setFailed('This video could not be played on this phone.');
        if (__DEV__) console.warn('Video', error?.message);
    }, [error, load, status]);

    if (failed) return <Frame><View style={styles.message}><Txt style={{ color: HONEST.starlight, textAlign: 'center' }}>{failed}</Txt><Button title="Try again" kind="secondary" onPress={() => { renewed.current = 0; load(); }} /></View></Frame>;
    return (
        <Frame>
            {url && <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls fullscreenOptions={{ enable: true }} accessibilityLabel="Lesson video" />}
            {url && status === 'readyToPlay' && !started && (
                <Pressable accessibilityRole="button" accessibilityLabel="Play the video" onPress={() => { setStarted(true); player.play(); }} style={[StyleSheet.absoluteFill, styles.cover]}>
                    <View style={styles.play}><Play size={30} strokeWidth={2} color={HONEST.goldPale} /></View>
                </Pressable>
            )}
            {(!url || status === 'loading') && <ActivityIndicator size="large" color={HONEST.gold} style={{ pointerEvents: 'none' }} />}
        </Frame>
    );
}

/** YouTube and Vimeo play in their own page. YouTube wants to know which app asks. */
function Embedded({ platform, id }: { platform: 'youtube' | 'vimeo'; id: string }) {
    const [failed, setFailed] = useState(false);
    const app = Platform.OS === 'ios' ? Constants.expoConfig?.ios?.bundleIdentifier : Constants.expoConfig?.android?.package;
    const key = encodeURIComponent(id);
    const uri = platform === 'youtube' ? `https://www.youtube-nocookie.com/embed/${key}?playsinline=1&rel=0` : `https://player.vimeo.com/video/${key}?dnt=1`;
    if (failed) return <Frame><View style={styles.message}><Txt style={{ color: HONEST.starlight, textAlign: 'center' }}>The video could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => setFailed(false)} /></View></Frame>;
    return (
        <Frame>
            <View style={StyleSheet.absoluteFill}>
                <WebView
                    source={{ uri, headers: { Referer: __DEV__ ? 'https://localhost' : `https://${app}` } }}
                    style={{ flex: 1, backgroundColor: HONEST.voidDeep }}
                    startInLoadingState
                    renderLoading={() => <View style={[StyleSheet.absoluteFill, styles.loading]}><ActivityIndicator size="large" color={HONEST.gold} /></View>}
                    allowsFullscreenVideo
                    allowsInlineMediaPlayback
                    mediaPlaybackRequiresUserAction={false}
                    // The player stays in its frame: links inside it do not take over the lesson.
                    onShouldStartLoadWithRequest={request => !request.isTopFrame || request.url.startsWith(uri.split('?')[0]) || request.url === 'about:blank'}
                    onError={() => setFailed(true)}
                />
            </View>
        </Frame>
    );
}

export function LessonVideo({ lesson }: { lesson: Lesson }) {
    // New uploads are MP4 or MOV. Older WebM lessons cannot play on an iPhone.
    if (Platform.OS === 'ios' && lesson.video_platform === 'upload' && /\.webm$/i.test(lesson.video_url ?? '')) return <Frame><View style={styles.message}><Txt style={{ color: HONEST.starlight, textAlign: 'center' }}>iPhones cannot play this video. Watch it on the web, or ask the teacher to upload it as MP4.</Txt></View></Frame>;
    if (lesson.video_platform === 'upload' && lesson.video_url) return <Uploaded key={lesson.id} marker={lesson.video_url} />;
    if ((lesson.video_platform === 'youtube' || lesson.video_platform === 'vimeo') && lesson.video_id) return <Embedded key={lesson.id} platform={lesson.video_platform} id={lesson.video_id} />;
    return null;
}

const styles = StyleSheet.create({
    message: { gap: 14, padding: 24 },
    cover: { alignItems: 'center', justifyContent: 'center' },
    play: { width: 80, height: 80, borderRadius: 40, borderWidth: 2, borderColor: HONEST.gold, alignItems: 'center', justifyContent: 'center', paddingLeft: 4, backgroundColor: `${HONEST.voidDeep}c7` },
    loading: { alignItems: 'center', justifyContent: 'center', backgroundColor: HONEST.voidDeep },
});
