const ID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

const RULES: [RegExp, (part: string) => string][] = [
    [new RegExp(`^/messages/(${ID})$`, 'i'), id => `/messages/${id}`],
    [new RegExp(`^/posts?/(${ID})$`, 'i'), id => `/post/${id}`],
    [/^\/profile\/([\w.-]{1,60})$/, name => `/member/${name}`],
    [/^\/(?:groups|leagues)\/([a-z0-9-]{1,80})$/, slug => `/leagues/${slug}`],
    [/^\/classrooms\/([a-z0-9-]{1,80})$/, slug => `/classrooms/${slug}`],
    [new RegExp(`^/events?/(${ID})$`, 'i'), id => `/event/${id}`],
    [/^\/(classrooms|calendar|directory|contacts)$/, page => `/${page}`],
    [/^\/(?:me|leaderboard|points)?$/, () => ''],
];

/**
 * The app screen for a link in an alert or a push. The links are written for
 * the web. Anything unknown returns null, so nothing odd can be opened.
 */
export function screenFor(link: string | null | undefined): string | null {
    if (!link) return null;
    const path = link.split(/[?#]/)[0];
    for (const [rule, to] of RULES) {
        const match = rule.exec(path);
        if (match) return to(match[1] ?? '') || (path.length > 1 ? '/me' : '/');
    }
    return null;
}
