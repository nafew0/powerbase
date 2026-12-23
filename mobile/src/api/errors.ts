/** An error whose words are already meant for the member. */
export class ForMember extends Error {}

/** Our own database messages (P0001) are written for members too; anything else is not. */
export function sayError(error: unknown, fallback: string): string {
    const { code, message } = (error ?? {}) as { code?: string; message?: string };
    return (code === 'P0001' || error instanceof ForMember) && message ? message.replace(/[.\s]*$/, '.') : fallback;
}

/** The server's answer to a photo it did not take. */
export function uploadProblem(status: number, said?: string): Error {
    if (said) return new ForMember(said);
    if (status === 413) return new ForMember('This photo is too large. Choose a smaller one.');
    if (status === 429) return new ForMember('You sent many photos in a short time. Try again in a few minutes.');
    return new Error('The photo could not be sent.');
}
