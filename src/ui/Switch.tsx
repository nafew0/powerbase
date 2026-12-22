import { useId } from 'react';

interface SwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
    /** One short line under the label. */
    hint?: string;
    disabled?: boolean;
}

/** A setting that is on or off. The whole row is the tap target. */
export function Switch({ checked, onChange, label, hint, disabled = false }: SwitchProps) {
    const id = useId();
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-labelledby={id}
            aria-describedby={hint ? `${id}-hint` : undefined}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className="flex min-h-11 w-full items-center justify-between gap-4 rounded-xl py-2 text-left disabled:opacity-70"
        >
            <span className="min-w-0">
                <span id={id} className="block text-sm font-medium text-pb-text">{label}</span>
                {hint && <span id={`${id}-hint`} className="block text-xs text-pb-muted">{hint}</span>}
            </span>
            <span className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200 ${checked ? 'border-pb-accent bg-pb-accent' : 'border-pb-muted/50 bg-pb-raised'}`} aria-hidden="true">
                <span className={`absolute left-0.5 top-0.5 h-[1.125rem] w-[1.125rem] rounded-full transition-transform duration-200 ease-out-expo ${checked ? 'translate-x-5 bg-pb-on-accent' : 'bg-pb-muted'}`} />
            </span>
        </button>
    );
}

export default Switch;
