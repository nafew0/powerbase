// Roost groups come in two kinds (groups.kind): leagues, where members post,
// and classrooms, which hold modules and lessons. Shared group screens use
// these words and paths so each kind reads and links correctly.
export type GroupKind = 'league' | 'classroom';

const WORDS = {
    league: { one: 'league', One: 'League', many: 'leagues', Many: 'Leagues', base: '/leagues' },
    classroom: { one: 'classroom', One: 'Classroom', many: 'classrooms', Many: 'Classrooms', base: '/classrooms' },
} as const;

export function groupKind(group: { kind?: string | null } | null | undefined): GroupKind {
    return group?.kind === 'classroom' ? 'classroom' : 'league';
}

export function kindWords(kind: GroupKind) {
    return WORDS[kind];
}

/** What leaving costs, for the question before it (askFirst in src/ui). */
export function leaveQuestion(kind: GroupKind, name: string) {
    return {
        title: `Leave ${name}?`,
        text: kind === 'league' ? 'Your open requests in this league close, and a trade badge you hold in it ends. Your posts stay. You can join again.' : 'You no longer see its lessons and discussion.',
        action: 'Leave', danger: true,
    };
}

export function groupPath(group: { kind?: string | null; slug: string }, suffix = ''): string {
    return `${WORDS[groupKind(group)].base}/${group.slug}${suffix}`;
}
