// Shapes shared by the custom components. Plain functions, so they can be
// tested without a phone (test/geometry.check.ts).

/** Height of the horizon's edge inside the tab bar, and where its curve peaks. */
export const HORIZON = { edge: 30, control: -2, height: 80 } as const;

/** The horizon's y at a fraction of the width (0 to 1). */
export function horizonY(t: number): number {
    'worklet';
    const q = 1 - t;
    return q * q * HORIZON.edge + 2 * q * t * HORIZON.control + t * t * HORIZON.edge;
}

/** Middle of tab `index` as a fraction of the width. */
export function tabCenter(index: number, count = 5): number {
    'worklet';
    return (index + 0.5) / count;
}

export function polar(center: number, radius: number, degrees: number): { x: number; y: number } {
    const a = (degrees * Math.PI) / 180;
    return { x: center + radius * Math.sin(a), y: center - radius * Math.cos(a) };
}

/** SVG arc, clockwise from `from` to `to` (degrees, 0 at the top). */
export function arcPath(center: number, radius: number, from: number, to: number): string {
    const end = to - from >= 360 ? from + 359.99 : to;
    const a = polar(center, radius, from);
    const b = polar(center, radius, end);
    return `M${a.x.toFixed(2)} ${a.y.toFixed(2)} A${radius} ${radius} 0 ${end - from > 180 ? 1 : 0} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

export function starPoints(cx: number, cy: number, outer: number, inner: number, points = 8): string {
    return Array.from({ length: points * 2 }, (_, i) => {
        const r = i % 2 === 0 ? outer : inner;
        const a = (Math.PI * i) / points - Math.PI / 2;
        return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    }).join(' ');
}

/** The logo's starburst, simplified: four long rays, four short, thin between. */
export function sparkPoints(c: number, r: number): string {
    return Array.from({ length: 16 }, (_, k) => {
        const a = (Math.PI * k) / 8 - Math.PI / 2;
        const length = k % 4 === 0 ? r : k % 2 === 0 ? r * 0.5 : r * 0.13;
        return `${(c + length * Math.cos(a)).toFixed(2)},${(c + length * Math.sin(a)).toFixed(2)}`;
    }).join(' ');
}

/** Small repeatable random numbers, so the sky looks the same on every render. */
export function seeded(seed: number): () => number {
    let s = seed;
    return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

/** Light rays around a middle point: `count` wedges, each a third of its slice. */
export function rayPath(radius: number, count: number): string {
    const at = (degrees: number) => { const a = (degrees * Math.PI) / 180; return `${(radius + Math.cos(a) * radius).toFixed(1)} ${(radius + Math.sin(a) * radius).toFixed(1)}`; };
    const slice = 360 / count;
    return Array.from({ length: count }, (_, i) => `M${radius} ${radius}L${at(i * slice)}L${at(i * slice + slice / 3)}Z`).join('');
}
