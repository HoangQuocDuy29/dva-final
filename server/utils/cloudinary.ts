import crypto from 'crypto';
import { env } from '../config/env';

const CLOUDINARY_TRANSFORM_PREFIX_RE = /^(f|q|w|h|c|g|dpr|ar|b|e|l|o|r|t|x|y|fl|bo|co|cs|dn|pg|u|a|z)_/;
const CLOUDINARY_SIGNATURE_SEGMENT_RE = /^s--[A-Za-z0-9_-]+--$/;

export interface CloudinaryPurgeReport {
  attempted: number;
  purged: number;
  failed: number;
  skipped: boolean;
  purgedPublicIds: string[];
  candidatePublicIds?: string[];
}

/**
 * Safely extract a Cloudinary `public_id` from a `res.cloudinary.com` image delivery URL.
 * - Filters strictly to `res.cloudinary.com` and (when `expectedCloudName` is set) the active cloud.
 * - Safely ignores local paths (`/assets/...`, `/courts/...`), `data:` URIs, and external domains.
 * - Strips signed URL segments (`s--...--`), transformation segments (`f_auto,q_auto...`),
 *   version segments (`/v173.../`), and the final file extension (`.jpg`, `.png`, `.webp`, ...).
 */
export function extractCloudinaryPublicId(
  rawUrl?: string | null,
  expectedCloudName?: string | null
): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.startsWith('data:')) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.hostname.toLowerCase() !== 'res.cloudinary.com') return null;

  const pathSegments = parsed.pathname.split('/').filter(Boolean);
  if (pathSegments.length < 3) return null;

  const urlCloudName = pathSegments[0];
  const expected = (expectedCloudName || '').trim();
  if (expected && urlCloudName.toLowerCase() !== expected.toLowerCase()) {
    return null;
  }

  const uploadIdx = pathSegments.indexOf('upload');
  if (uploadIdx === -1 || uploadIdx >= pathSegments.length - 1) return null;
  // Require image resource delivery path (e.g. /<cloud>/image/upload/... or /<cloud>/upload/...)
  if (uploadIdx >= 2 && pathSegments[uploadIdx - 1].toLowerCase() !== 'image') return null;

  const afterUpload = pathSegments.slice(uploadIdx + 1);
  if (afterUpload.length === 0) return null;

  let startIdx = 0;
  while (startIdx < afterUpload.length) {
    const seg = afterUpload[startIdx];
    if (
      /^v\d+$/.test(seg) ||
      seg.includes(',') ||
      CLOUDINARY_SIGNATURE_SEGMENT_RE.test(seg) ||
      CLOUDINARY_TRANSFORM_PREFIX_RE.test(seg)
    ) {
      startIdx += 1;
    } else {
      break;
    }
  }

  const assetPath = afterUpload.slice(startIdx).join('/');
  if (!assetPath) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(assetPath);
  } catch {
    decoded = assetPath;
  }

  const publicId = decoded.replace(/\.[a-zA-Z0-9]+$/, '').replace(/^\/+|\/+$/g, '');
  if (!publicId || publicId.includes('..')) return null;

  return publicId;
}

/**
 * Permanently destroy a batch of Cloudinary image `public_id`s using native signed REST API
 * (`POST https://api.cloudinary.com/v1_1/<cloudName>/image/destroy` with `invalidate=true`).
 * Zero external SDK dependencies; uses `Promise.allSettled` + `try/catch` + 6s timeout so
 * Cloudinary/network issues never fail or block primary database mutations.
 */
export async function destroyCloudinaryPublicIds(
  publicIds: string[],
  opts: { label?: string } = {}
): Promise<CloudinaryPurgeReport> {
  const label = opts.label || 'asset';
  const uniqueIds = Array.from(
    new Set(publicIds.map((id) => (typeof id === 'string' ? id.trim() : '')).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    return { attempted: 0, purged: 0, failed: 0, skipped: false, purgedPublicIds: [], candidatePublicIds: [] };
  }

  const cfg = env.cloudinary;
  if (!cfg) {
    console.warn(
      `[Cloudinary Cleanup] Skipping destroy for ${uniqueIds.length} ${label}(s) (${uniqueIds.join(', ')}) because CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET are not configured.`
    );
    return {
      attempted: uniqueIds.length,
      purged: 0,
      failed: 0,
      skipped: true,
      purgedPublicIds: [],
      candidatePublicIds: uniqueIds,
    };
  }

  const destroyUrl = `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/destroy`;

  try {
    const results = await Promise.allSettled(
      uniqueIds.map(async (publicId) => {
        const timestamp = Math.floor(Date.now() / 1000);
        const signBase = `invalidate=true&public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
        const signature = crypto.createHash('sha1').update(signBase).digest('hex');

        const body = new URLSearchParams({
          public_id: publicId,
          invalidate: 'true',
          timestamp: String(timestamp),
          api_key: cfg.apiKey,
          signature,
        });

        const res = await fetch(destroyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
          signal: AbortSignal.timeout(6000),
        });

        const json = (await res.json().catch(() => ({}))) as { result?: string; error?: { message?: string } };
        if (!res.ok || (json.result && json.result !== 'ok' && json.result !== 'not found')) {
          throw new Error(json?.error?.message || json?.result || `HTTP ${res.status}`);
        }
        return publicId;
      })
    );

    const purgedPublicIds: string[] = [];
    let failed = 0;
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled') {
        purgedPublicIds.push(r.value);
      } else {
        failed += 1;
        console.warn(
          `[Cloudinary Cleanup Warning] Failed to destroy "${uniqueIds[idx]}" (${label}):`,
          r.reason?.message || r.reason
        );
      }
    });

    if (purgedPublicIds.length > 0) {
      console.log(
        `[Cloudinary Cleanup] Destroyed ${purgedPublicIds.length}/${uniqueIds.length} ${label}(s): ${purgedPublicIds.join(', ')}`
      );
    }

    return {
      attempted: uniqueIds.length,
      purged: purgedPublicIds.length,
      failed,
      skipped: false,
      purgedPublicIds,
      candidatePublicIds: uniqueIds,
    };
  } catch (err: any) {
    console.warn(`[Cloudinary Cleanup Warning] Unexpected error destroying ${label}(s):`, err?.message || err);
    return {
      attempted: uniqueIds.length,
      purged: 0,
      failed: uniqueIds.length,
      skipped: false,
      purgedPublicIds: [],
      candidatePublicIds: uniqueIds,
    };
  }
}

/**
 * Extract valid Cloudinary `public_id`s from an array of image URLs and delete them concurrently.
 * - Filters strictly to `res.cloudinary.com` belonging to the active cloud.
 * - Safely skips local assets, non-Cloudinary URLs, and invalid URLs.
 * - Never throws: logs warnings on partial or network errors so CRUD mutations always succeed.
 */
export async function deleteCloudinaryImagesByUrls(
  urls: Array<string | null | undefined>,
  opts: { allowedPrefix?: string; label?: string } = {}
): Promise<CloudinaryPurgeReport> {
  if (!Array.isArray(urls) || urls.length === 0) {
    return { attempted: 0, purged: 0, failed: 0, skipped: false, purgedPublicIds: [], candidatePublicIds: [] };
  }

  const expectedCloud =
    env.cloudinary?.cloudName ||
    (process.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim() ||
    undefined;

  const publicIds: string[] = [];
  for (const url of urls) {
    const publicId = extractCloudinaryPublicId(url, expectedCloud);
    if (!publicId) continue;
    if (opts.allowedPrefix && !publicId.startsWith(opts.allowedPrefix)) continue;
    publicIds.push(publicId);
  }

  return destroyCloudinaryPublicIds(publicIds, { label: opts.label || 'shop image' });
}
