import { useId } from 'react';

/** Gradient ids must be unique on the web preview and contain no colons. */
export function useSvgId(): string {
    return `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}
