// Questions and short messages from anywhere, without window.confirm() or
// window.alert(). DialogHost (mounted once in App.tsx) draws them.
export interface Question {
    title: string;
    /** What happens, and whether it can be undone. */
    text?: string;
    /** The words on the button that does it. */
    action: string;
    danger?: boolean;
}
export interface Dialogs { question?: Question & { answer: (yes: boolean) => void }; message?: { text: string; bad: boolean; id: number } }

let now: Dialogs = {};
let count = 0;
const listeners = new Set<() => void>();
function set(next: Dialogs) {
    now = next;
    listeners.forEach(listener => listener());
}
export const readDialogs = () => now;
export function watchDialogs(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

/** Asks first. Resolves to true only when the member presses the action. */
export function askFirst(question: Question): Promise<boolean> {
    now.question?.answer(false);
    return new Promise(resolve => set({
        ...now,
        question: { ...question, answer: yes => { set({ ...now, question: undefined }); resolve(yes); } },
    }));
}

/** A short message at the bottom of the screen. `bad` for things that did not work. */
export function tell(text: string, { bad = false } = {}): void {
    set({ ...now, message: { text, bad, id: ++count } });
}
export const clearMessage = () => set({ ...now, message: undefined });
