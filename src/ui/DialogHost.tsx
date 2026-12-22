import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';
import { EASE } from './tokens';
import { clearMessage, readDialogs, watchDialogs, type Question } from './dialogs';

/** Draws what askFirst() and tell() ask for. Mounted once, in App.tsx. */
export function DialogHost() {
    const { question, message } = useSyncExternalStore(watchDialogs, readDialogs);
    // The words stay while the dialog closes.
    const last = useRef<Question | undefined>(undefined);
    if (question) last.current = question;
    const shown = question ?? last.current;
    const no = useCallback(() => readDialogs().question?.answer(false), []);

    useEffect(() => {
        if (!message) return;
        const timer = window.setTimeout(clearMessage, 7000);
        return () => window.clearTimeout(timer);
    }, [message]);

    return <>
        <Modal open={Boolean(question)} onClose={no} title={shown?.title ?? ''} footer={<>
            <Button variant="secondary" className="min-h-11" onClick={no}>Cancel</Button>
            <Button variant={shown?.danger ? 'danger' : 'primary'} className="min-h-11" onClick={() => question?.answer(true)}>{shown?.action}</Button>
        </>}>
            <p className="text-sm text-pb-text">{shown?.text ?? 'Please confirm.'}</p>
        </Modal>
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[120] flex justify-center px-4 lg:bottom-24">
            <AnimatePresence mode="wait">
                {message && (
                    <motion.div key={message.id} role={message.bad ? 'alert' : 'status'}
                        className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border bg-pb-surface py-2 pl-4 pr-2 text-sm text-pb-text ${message.bad ? 'border-danger' : 'border-pb-border'}`}
                        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE.out }}>
                        <span className="min-w-0 break-words">{message.text}</span>
                        <button type="button" className="btn-ghost min-h-11 min-w-11 p-2" aria-label="Close message" onClick={clearMessage}><X className="h-4 w-4" /></button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    </>;
}

export default DialogHost;
