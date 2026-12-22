import { escapeHtml, renderEmail } from './email-theme.js';

interface Alert { name: string; type: string; title: string; message: string | null; link: string | null }

// The button says what happens next. The last line says why this email came.
const BUTTON: Record<string, string> = {
  new_comment: 'Read the comment', comment_reply: 'Read the reply', mention: 'Open the post', new_message: 'Open the chat',
  request_routed: 'Open the request', request_open: 'Open the request', request_interest: 'See who is interested', request_recommendation: 'See the recommendation', request_follow_up: 'Answer',
  week_one: 'See your week', announcement: 'Open PowerBase', event_reminder: 'Open the event', streak_reminder: 'Write a post', content_report: 'Open the reports', moderation_notice: 'Open PowerBase',
};
const ALWAYS = new Set(['moderation_notice']);

/** Subject, HTML and plain text for one alert. Member text is escaped here. */
export function alertEmail(alert: Alert, frontendUrl: string): { subject: string; html: string; text: string } {
  const origin = new URL(frontendUrl).origin;
  let url = origin;
  try {
    const target = new URL(alert.link ?? '/', origin);
    if (target.origin === origin) url = target.toString();
  } catch { /* keeps the front page */ }
  const settings = `${origin}/settings?tab=notifications`;
  const hello = `Hi ${alert.name.trim().split(/\s+/)[0] || 'there'},`;
  // A chat text stays in the chat (docs/MOBILE_PLAN.md §7 has the same rule for phones).
  const body = alert.type === 'new_message' ? 'Open the chat to read it and answer.' : alert.message ?? '';
  const why = ALWAYS.has(alert.type)
    ? 'Messages from the admins about the rules are always sent.'
    : 'You get this email because it is switched on in your settings.';
  const html = renderEmail({
    title: alert.title,
    preheader: body,
    bodyHtml: `<p style="margin:0 0 12px;">${escapeHtml(hello)}</p><p style="margin:0;white-space:pre-line;">${escapeHtml(body)}</p>`
      + (ALWAYS.has(alert.type) ? '' : `<p style="margin:20px 0 0;font-size:13px;"><a href="${escapeHtml(settings)}" style="color:#c1b38d;">Choose which emails you get</a></p>`),
    cta: { label: BUTTON[alert.type] ?? 'Open PowerBase', url },
    footnote: why,
  });
  const text = [alert.title, hello, body, url, ALWAYS.has(alert.type) ? why : `${why} Change it here: ${settings}`].filter(Boolean).join('\n\n');
  return { subject: alert.title, html, text };
}
