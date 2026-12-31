/**
 * Vercel Serverless Function: Dynamic Open Graph (OG) HTML for Social Crawlers
 * Serves lightweight static HTML with per-tournament / per-article OG tags to
 * Zalo, Facebook, Instagram, Messenger, Telegram, Discord, Twitter, LinkedIn, WhatsApp & Slack bots.
 */

interface OgRequest {
  query?: Record<string, string | string[] | undefined>;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface OgResponse {
  status: (code: number) => OgResponse;
  setHeader: (name: string, value: string) => void;
  send: (body: string) => void;
}

interface OgMeta {
  title: string;
  description: string;
  image: string;
  url: string;
  type: 'website' | 'article';
}

const SITE_ORIGIN = (process.env.SITE_URL || 'https://dva-volleyball-hanoi.com').replace(/\/+$/, '');
const API_BASE = (
  process.env.API_URL ||
  process.env.VITE_API_URL ||
  'https://dva-backend-jask.onrender.com'
).replace(/\/+$/, '');
const FETCH_TIMEOUT_MS = 2500;

const DEFAULT_OG: OgMeta = {
  title: 'DVA Volleyball Hanoi | Official',
  description:
    'Official platform for DVA Volleyball Hanoi - Court booking, player roster, technical training courses, and competitive youth academy.',
  image: `${SITE_ORIGIN}/og-banner.jpg`,
  url: SITE_ORIGIN,
  type: 'website',
};

const SUBVIEW_TITLES: Record<string, string> = {
  teams: 'Teams & Rosters',
  bracket: 'Bracket & Standings',
  schedule: 'Match Schedule & Results',
  prizes: 'Prizes & Awards',
  rules: 'Official Rules & Regulations',
  officials: 'Officials & Referees',
  checkin: 'Squad Check-In',
  roster: 'Official Roster',
  join: 'Athlete Registration',
};

function firstQuery(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return (val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatYmd(dateStr?: string | null): string {
  if (!dateStr) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  return m ? `${m[3]}/${m[2]}/${m[1]}` : dateStr.trim();
}

/**
 * Convert raw Cloudinary image URL into a 1200x630 JPEG optimized for Zalo/Facebook/Instagram OG crawlers.
 * Replaces trailing .webp/.png/.avif extensions with .jpg so strict bots recognize JPEG.
 * Preserves non-Cloudinary or already-transformed URLs safely.
 */
function optimizeOgImageUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return DEFAULT_OG.image;
  const trimmed = rawUrl.trim();
  if (!trimmed) return DEFAULT_OG.image;
  if (trimmed.startsWith('/')) return `${SITE_ORIGIN}${trimmed}`;
  if (!/^https?:\/\//i.test(trimmed)) return DEFAULT_OG.image;

  const marker = '/image/upload/';
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname.endsWith('cloudinary.com')) return trimmed;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return trimmed;
    const prefix = parsed.pathname.slice(0, idx + marker.length);
    const suffix = parsed.pathname
      .slice(idx + marker.length)
      .replace(/\.(?:webp|png|avif)$/i, '.jpg');
    const firstSeg = suffix.split('/')[0] || '';
    const hasTransform = /(?:^|,)(?:f|q|w|h|c|g)_[^/]+/.test(firstSeg);
    parsed.pathname = hasTransform
      ? `${prefix}${suffix}`
      : `${prefix}w_1200,h_630,c_fill,g_auto,q_auto,f_jpg/${suffix}`;
    return parsed.toString();
  } catch {
    return DEFAULT_OG.image;
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type EntityResolver = (slug: string, subView: string, canonicalUrl: string) => Promise<OgMeta | null>;

const RESOLVERS: Record<string, EntityResolver> = {
  async tournaments(slug, subView, canonicalUrl) {
    const data = await fetchJsonWithTimeout<{
      name?: string;
      subtitle?: string;
      startDate?: string;
      endDate?: string;
      location?: string;
      bannerUrl?: string;
      rulesPosterUrl?: string;
    }>(`${API_BASE}/api/tournaments/${encodeURIComponent(slug)}`);

    if (!data?.name) return null;

    const subLabel = subView ? SUBVIEW_TITLES[subView.toLowerCase()] : '';
    const title = subLabel
      ? `${data.name} — ${subLabel} | DVA Volleyball`
      : `${data.name} | DVA Volleyball Hanoi`;

    const datePart = formatYmd(data.startDate);
    const descParts = [data.subtitle?.trim(), datePart, data.location?.trim()].filter(Boolean);
    const description =
      descParts.length > 0 ? descParts.join(' · ').slice(0, 220) : DEFAULT_OG.description;

    const rawImg =
      subView.toLowerCase() === 'rules' && data.rulesPosterUrl
        ? data.rulesPosterUrl
        : data.bannerUrl || data.rulesPosterUrl;

    return {
      title,
      description,
      image: optimizeOgImageUrl(rawImg),
      url: canonicalUrl,
      type: 'website',
    };
  },

  async news(slug, _subView, canonicalUrl) {
    const post = await fetchJsonWithTimeout<{
      title?: string;
      excerpt?: string;
      thumbnail?: string;
      imageUrl?: string;
    }>(`${API_BASE}/api/news/${encodeURIComponent(slug)}`);

    if (!post?.title) return null;

    return {
      title: `${post.title} | DVA Volleyball Hanoi`,
      description: (post.excerpt?.trim() || DEFAULT_OG.description).slice(0, 220),
      image: optimizeOgImageUrl(post.thumbnail || post.imageUrl),
      url: canonicalUrl,
      type: 'article',
    };
  },
};

function renderOgHtml(meta: OgMeta): string {
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const image = escapeHtml(meta.image);
  const url = escapeHtml(meta.url);
  const type = escapeHtml(meta.type);

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:site_name" content="DVA Volleyball Hanoi" />
  <meta property="og:type" content="${type}" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${image}" />
  <meta property="og:image:secure_url" content="${image}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="${image}" />
</head>
<body></body>
</html>`;
}

export default async function handler(req: OgRequest, res: OgResponse) {
  let type = firstQuery(req.query?.type).toLowerCase();
  let slug = firstQuery(req.query?.slug).split(/[?#]/)[0];
  let subView = firstQuery(req.query?.subView).split(/[?#]/)[0];
  const rawPath = firstQuery(req.query?.path);
  const cleanRawPath = rawPath.split(/[?#]/)[0].replace(/\/+$/, '');

  if ((!type || !slug) && cleanRawPath) {
    const segs = cleanRawPath.replace(/^\/+/, '').split('/');
    if (segs.length >= 2) {
      type = type || segs[0].toLowerCase();
      slug = slug || segs[1];
      subView = subView || segs[2] || '';
    }
  }

  const canonicalPath = cleanRawPath
    ? cleanRawPath.startsWith('/') ? cleanRawPath : `/${cleanRawPath}`
    : type && slug
      ? `/${type}/${encodeURIComponent(slug)}${subView ? `/${encodeURIComponent(subView)}` : ''}`
      : '';
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;

  let meta: OgMeta = { ...DEFAULT_OG, url: canonicalUrl };
  const resolver = type && slug ? RESOLVERS[type] : undefined;
  if (resolver) {
    const resolved = await resolver(slug, subView, canonicalUrl);
    if (resolved) meta = resolved;
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.setHeader('Vary', 'User-Agent');
  res.status(200).send(renderOgHtml(meta));
}
