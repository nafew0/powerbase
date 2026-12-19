// PowerBase email look (docs/DESIGN.md §10). Owned by Opus. Email templates in
// services/email.ts (Astra) wrap their content with `renderEmail()` so every
// message has the same header, colours and button.
//
// Email clients ignore most CSS and web fonts, so this uses tables, inline
// styles, a PNG logo and serif/sans fallbacks close to Bodoni Moda and Inter.

const COLORS = {
    void: '#0e0e14',
    void2: '#1a1a22',
    void3: '#2a2a32',
    starlight: '#f5f3ef',
    silver: '#b0b0b8',
    gold: '#c1b38d',
} as const;

const DISPLAY_FONT = "'Bodoni Moda', 'Bodoni 72', Didot, Georgia, 'Times New Roman', serif";
const TEXT_FONT = "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export interface EmailContent {
    /** Shown as the big serif heading. */
    title: string;
    /** Short preview line some inboxes show next to the subject. */
    preheader?: string;
    /** Trusted HTML for the message body (escape any member-supplied text first). */
    bodyHtml: string;
    cta?: { label: string; url: string };
    /** Small grey line at the bottom, e.g. why they got this email. */
    footnote?: string;
}

export function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function renderEmail({ title, preheader = '', bodyHtml, cta, footnote }: EmailContent): string {
    const frontend = process.env.FRONTEND_URL || 'http://localhost:5173';
    const logoUrl = `${frontend}/logo-hd.png`;
    const button = cta
        ? `<tr><td style="padding: 8px 0 4px;">
             <a href="${escapeHtml(cta.url)}" style="display:inline-block;background:${COLORS.gold};color:${COLORS.void};font-family:${TEXT_FONT};font-size:14px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;text-decoration:none;padding:14px 26px;border-radius:12px;">${escapeHtml(cta.label)}</a>
           </td></tr>`
        : '';

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.void};">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.void};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
      <tr><td style="padding:0 0 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td><img src="${logoUrl}" width="44" height="44" alt="" style="display:block;border:0;border-radius:10px;"></td>
          <td style="padding-left:12px;font-family:${DISPLAY_FONT};font-size:24px;font-weight:600;color:${COLORS.gold};">PowerBase</td>
        </tr></table>
      </td></tr>
      <tr><td style="background:${COLORS.void2};border:1px solid ${COLORS.void3};border-radius:16px;padding:32px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="font-family:${DISPLAY_FONT};font-size:28px;line-height:1.15;color:${COLORS.starlight};padding-bottom:16px;">${escapeHtml(title)}</td></tr>
          <tr><td style="font-family:${TEXT_FONT};font-size:16px;line-height:1.6;color:${COLORS.starlight};padding-bottom:20px;">${bodyHtml}</td></tr>
          ${button}
        </table>
      </td></tr>
      <tr><td style="padding:24px 4px 0;font-family:${TEXT_FONT};font-size:12px;line-height:1.5;color:${COLORS.silver};">
        ${footnote ? `${escapeHtml(footnote)}<br>` : ''}PowerBase · Powered by HONEST
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
