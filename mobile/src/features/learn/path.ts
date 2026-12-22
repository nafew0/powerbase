import type { ModuleRow } from '@/api/learn';

export interface Spot { x: number; y: number }
export const STEP = 136;
export const NODE = 76;

/** Lessons wind from side to side, like a path between planets. */
export function spots(count: number, width: number): Spot[] {
    const inset = 24 + NODE / 2;
    const swing = [inset, width - inset - 24, inset + 26, width - inset - 60];
    return Array.from({ length: count }, (_, i) => ({ x: swing[i % swing.length], y: i * STEP + NODE / 2 + 10 }));
}

/** A curve through the first `count` spots. */
export function pathThrough(points: Spot[], count = points.length): string {
    return points.slice(0, count).map((point, i) => {
        if (!i) return `M${point.x} ${point.y}`;
        const last = points[i - 1];
        const middle = (last.y + point.y) / 2;
        return `C${last.x} ${middle} ${point.x} ${middle} ${point.x} ${point.y}`;
    }).join(' ');
}

/** Where someone is in the whole classroom. */
export function position(modules: ModuleRow[], lessonId: string) {
    const all = modules.flatMap(module => module.lessons);
    const at = all.findIndex(lesson => lesson.id === lessonId);
    const module = modules.find(item => item.lessons.some(lesson => lesson.id === lessonId));
    return { index: at, total: all.length, previous: all[at - 1] ?? null, next: at >= 0 ? all[at + 1] ?? null : null, lesson: all[at] ?? null, module: module ?? null };
}

/** True when marking this lesson done finishes its module. */
export const finishes = (module: ModuleRow | null, lessonId: string) => Boolean(module?.lessons.length && module.lessons.every(lesson => lesson.done || lesson.id === lessonId));
