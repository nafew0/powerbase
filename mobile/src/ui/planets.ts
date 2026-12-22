/** Planet colours: light, middle, dark. Approved in the mobile design. */
export const PLANETS: readonly (readonly [string, string, string])[] = [
    ['#e2d7bb', '#a2682c', '#2a1f3d'],
    ['#b8a4e3', '#8b6fc0', '#2a1f3d'],
    ['#8fd0e2', '#2f7f9c', '#14202c'],
    ['#f3b3c1', '#b0566c', '#2a1420'],
    ['#e8b2e0', '#8f4d8b', '#28122a'],
    ['#b9d8bd', '#557f5b', '#132018'],
    ['#efe8d6', '#958464', '#2c2114'],
    ['#c9c9d2', '#6f6f7b', '#1a1a22'],
    ['#f0a184', '#b0512c', '#2a120a'],
    ['#a9b6ee', '#5b69a8', '#161a30'],
];

/** FNV-1a with a final mix, so similar names still land on different planets. */
export function planetIndex(name: string): number {
    let hash = 2166136261;
    for (const letter of name.trim().toLowerCase()) hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 16777619);
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    return ((hash ^ (hash >>> 13)) >>> 0) % PLANETS.length;
}
