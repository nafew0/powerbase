/** "just now", "5 min", "3 h", then a date. */
export function ago(iso: string, now = Date.now()): string {
    const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min`;
    if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h`;
    if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / 1440)} d`;
    const date = new Date(iso);
    const sameYear = date.getFullYear() === new Date(now).getFullYear();
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}
