export interface Place { x: number; y: number }

/** Places around the middle of a 390 by 400 sky, nearest people first. */
const ORBIT: Place[] = [{ x: 195, y: 104 }, { x: 276, y: 226 }, { x: 78, y: 156 }, { x: 122, y: 286 }, { x: 322, y: 134 }, { x: 246, y: 332 }, { x: 46, y: 248 }, { x: 96, y: 62 }];
export const SKY = { width: 390, height: 400, middle: { x: 195, y: 190 }, rings: [70, 122, 172], most: ORBIT.length };

/** Where the first people of a list stand, sized to the room there is. */
export function places(count: number, width: number, height: number): { at: Place[]; middle: Place; scale: number } {
    const scale = Math.min(width / SKY.width, height / SKY.height);
    const left = (width - SKY.width * scale) / 2;
    const put = ({ x, y }: Place) => ({ x: left + x * scale, y: y * scale });
    return { at: ORBIT.slice(0, count).map(put), middle: put(SKY.middle), scale };
}

const CONSTELLATION: Place[] = [{ x: 90, y: 84 }, { x: 306, y: 92 }, { x: 288, y: 288 }, { x: 116, y: 318 }, { x: 196, y: 44 }, { x: 342, y: 196 }, { x: 48, y: 204 }];
export const MOST_STARS = CONSTELLATION.length;

/** Saved contacts as stars, joined into one figure that passes through you. */
export function constellation(count: number, width: number): { stars: Place[]; middle: Place; line: string } {
    const scale = width / SKY.width;
    const put = ({ x, y }: Place) => ({ x: x * scale, y: y * scale });
    const stars = CONSTELLATION.slice(0, count).map(put);
    const middle = put({ x: 200, y: 182 });
    const [a, b, c, d, ...rest] = stars;
    const step = (p: Place) => `L${p.x} ${p.y}`;
    const main = [a && `M${a.x} ${a.y}${step(middle)}`, b && step(b), c && `M${middle.x} ${middle.y}${step(c)}`, d && `${step(d)}${step(middle)}`];
    const extra = rest.map((star, i) => { const from = [a, b, d][i] ?? middle; return `M${from.x} ${from.y}${step(star)}`; });
    return { stars, middle, line: [...main, ...extra].filter(Boolean).join(' ') };
}
