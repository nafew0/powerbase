const ID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

const LESSON = new RegExp(`[?&]lesson=(${ID})(?:[&#]|$)`, 'i');

const EVENT = new RegExp(`[?&]event=(${ID})(?:[&#]|$)`, 'i');

const RULES: [RegExp, (part: string) => string][] = [
    [new RegExp(`^/messages/(${ID})$`, 'i'), id => `/messages/${id}`],
    [new RegExp(`^/posts?/(${ID})$`, 'i'), id => `/post/${id}`],
    [/^\/profile\/([\w.-]{1,60})$/, name => `/member/${name}`],
    [/^\/(?:groups|leagues)\/([a-z0-9-]{1,80})$/, slug => `/leagues/${slug}`],
    [/^\/classrooms\/([a-z0-9-]{1,80})$/, slug => `/classrooms/${slug}`],
    [new RegExp(`^/events?/(${ID})$`, 'i'), id => `/event/${id}`],
    [new RegExp(`^/requests/(${ID})$`, 'i'), id => `/request/${id}`],
    [/^\/(classrooms|calendar|directory|contacts|leaderboard|points|requests|library|settings)$/, page => `/${page}`],
    [/^\/library\/([a-z0-9-]{1,80})$/, slug => `/library?open=${slug}`],
    [/^\/how-it-works$/, () => '/library?open=how-it-works'],
    [/^\/(?:me)?$/, () => ''],
];

/**
 * The app screen for a link in an alert or a push. The links are written for
 * the web. Anything unknown returns null, so nothing odd can be opened.
 */
export function screenFor(link: string | null | undefined): string | null {
    if (!link) return null;
    const path = link.split(/[?#]/)[0];
    // A lesson alert names its classroom and lesson; the app has a page per lesson.
    const lesson = path.startsWith('/classrooms/') && LESSON.exec(link)?.[1];
    if (lesson) return `/lesson/${lesson}`;
    const event = path === '/calendar' && EVENT.exec(link)?.[1];
    if (event) return `/event/${event}`;
    if (path === '/' && /[?&]compose=1\b/.test(link)) return '/compose';
    // "Several requests are open" is about the ones you can answer.
    if (path === '/requests' && /[?&]tab=for-me\b/.test(link)) return '/requests?tab=for-me';
    for (const [rule, to] of RULES) {
        const match = rule.exec(path);
        if (match) return to(match[1] ?? '') || (path.length > 1 ? '/me' : '/');
    }
    return null;
}
