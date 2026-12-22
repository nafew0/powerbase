/** Waits until the calls stop for `wait` ms, then makes the last one. Lodash's version brings the whole library into the first load. */
export function debounce<A extends unknown[]>(run: (...args: A) => void, wait: number) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = (...args: A) => {
        clearTimeout(timer);
        timer = setTimeout(() => run(...args), wait);
    };
    later.cancel = () => clearTimeout(timer);
    return later;
}
