type Kind = 'like' | 'love' | 'fire' | 'clap' | 'think' | 'haha';
interface Reacted { my_reaction: Kind | null; reactions: Partial<Record<Kind, number>> }

export const REACTIONS: { type: Kind; label: string }[] = [
    { type: 'like', label: 'Like' }, { type: 'love', label: 'Love' }, { type: 'fire', label: 'Fire' },
    { type: 'clap', label: 'Clap' }, { type: 'think', label: 'Think' }, { type: 'haha', label: 'Haha' },
];

/** The post after tapping a reaction: add, switch, or take back. */
export function withReaction<T extends Reacted>(post: T, type: Kind): T {
    const reactions = { ...post.reactions };
    const mine = post.my_reaction;
    if (mine) reactions[mine] = Math.max(0, (reactions[mine] ?? 1) - 1);
    if (mine !== type) reactions[type] = (reactions[type] ?? 0) + 1;
    return { ...post, reactions, my_reaction: mine === type ? null : type };
}

export const total = (reactions: Reacted['reactions']) => Object.values(reactions).reduce((sum, n) => sum + (n ?? 0), 0);
