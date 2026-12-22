import { Txt } from './Txt';

/** A problem the person can act on. Read aloud when it appears. */
export function ErrorText({ children }: { children?: string | null }) {
    if (!children) return null;
    return <Txt color="error" accessibilityRole="alert" accessibilityLiveRegion="assertive">{children}</Txt>;
}
