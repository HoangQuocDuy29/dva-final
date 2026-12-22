const SITE_ORIGIN = 'https://dva-volleyball-hanoi.com';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildMarketingNewsletterEmail(p: {
  recipientName?: string | null;
  subject: string;
  headline: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  bannerUrl?: string;
  unsubscribeToken: string;
}): { subject: string; html: string; headers: Record<string, string> } {
  const unsubPageUrl = `${SITE_ORIGIN}/unsubscribe?token=${encodeURIComponent(p.unsubscribeToken)}`;
  const unsubApiUrl = `${SITE_ORIGIN}/api/marketing/unsubscribe?token=${encodeURIComponent(p.unsubscribeToken)}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px 12px;background:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
  <div style="max-width:620px;margin:0 auto;background:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;">
    <div style="padding:24px 28px;background:linear-gradient(135deg,#0f172a 0%,#9a3412 100%);">
      <div style="font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#fdba74;">DVA VOLLEYBALL CLUB · NEWSLETTER</div>
      <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;color:#ffffff;">${esc(p.headline)}</h1>
    </div>
    ${p.bannerUrl ? `<img src="${esc(p.bannerUrl)}" alt="${esc(p.headline)}" style="width:100%;max-height:280px;object-fit:cover;display:block;" />` : ''}
    <div style="padding:24px 28px;font-size:14px;line-height:1.7;color:#cbd5e1;">
      <p>Hi <strong style="color:#ffffff;">${esc(p.recipientName || 'Volleyball Friend')}</strong>,</p>
      <div style="white-space:pre-line;">${esc(p.body)}</div>
      ${
        p.ctaUrl
          ? `<p style="margin-top:22px;"><a href="${esc(p.ctaUrl)}" style="display:inline-block;padding:12px 22px;border-radius:12px;background:linear-gradient(90deg,#8b0000,#ea580c);color:#ffffff;text-decoration:none;font-weight:800;">${esc(p.ctaLabel || 'Explore Now')}</a></p>`
          : ''
      }
    </div>
    <div style="padding:18px 28px;border-top:1px solid #1e293b;background:#0b0f19;font-size:11px;color:#64748b;text-align:center;line-height:1.6;">
      You are receiving this promotional newsletter because you opted in to DVA Volleyball Club updates.<br/>
      DVA Volleyball Club · 155 Truong Chinh, Thanh Xuan, Hanoi<br/>
      <a href="${unsubPageUrl}" style="color:#94a3b8;text-decoration:underline;">Unsubscribe from promotional emails</a>
    </div>
  </div>
</body>
</html>`;

  return {
    subject: p.subject,
    html,
    headers: {
      'List-Unsubscribe': `<${unsubApiUrl}>, <${unsubPageUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}
