import { expect } from '@playwright/test';
import { STACK } from './stack';

interface Mail { ID: string; Subject: string; Created: string }

/** The newest email to an address in Mailpit, once it is there. Only local mail ends up in it. */
export async function mailTo(address: string, subject: RegExp): Promise<{ subject: string; text: string; html: string }> {
    let found: Mail | undefined;
    await expect.poll(async () => {
        const answer = await fetch(`${STACK.mail}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}`);
        found = ((await answer.json()) as { messages: Mail[] }).messages.find(mail => subject.test(mail.Subject));
        return !!found;
    }, { message: `an email to ${address} about ${subject}`, timeout: 75_000 }).toBe(true);
    const mail = await (await fetch(`${STACK.mail}/api/v1/message/${found!.ID}`)).json() as { Text: string; HTML: string };
    return { subject: found!.Subject, text: mail.Text, html: mail.HTML };
}

/** The six digits of the newest code email. */
export async function codeFor(address: string, subject = /code|confirm|invited/i): Promise<string> {
    const { text, html } = await mailTo(address, subject);
    const code = /\b(\d{6})\b/.exec(text)?.[1] ?? /\b(\d{6})\b/.exec(html.replace(/<style[\s\S]*?<\/style>|<[^>]*>|#\w{6}/g, ' '))?.[1];
    if (!code) throw new Error(`No six-digit code in the email to ${address}`);
    return code;
}
