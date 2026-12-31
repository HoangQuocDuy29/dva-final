import crypto from 'crypto';
import { env } from '../config/env';

const CLOUDINARY_TRANSFORM_PREFIX_RE = /^(f|q|w|h|c|g|dpr|ar|b|e|l|o|r|t|x|y|fl|bo|co|cs|dn|pg|u|a|z)_/;
const CLOUDINARY_SIGNATURE_SEGMENT_RE = /^s--[A-Za-z0-9_-]+--$/;

export interface CloudinaryAssetRef {
  publicId: string;
  resourceType: 'image' | 'raw';
}

export interface CloudinaryPurgeReport {
  attempted: number;
  purged: number;
  failed: number;
  skipped: boolean;
  purgedPublicIds: string[];
  candidatePublicIds?: string[];
}

/**
 * Safely extract a Cloudinary `{ publicId, resourceType }` from a `res.cloudinary.com` delivery URL.
 * Supports both `/image/upload/...` (images & auto-uploaded PDFs) and `/raw/upload/...` (raw PDFs).
 * - For `image`, strips the final extension (`.jpg`, `.png`, `.pdf`, ...).
 * - For `raw`, preserves the extension as required by Cloudinary's `/raw/destroy` API.
 */
export function extractCloudinaryAsset(
  rawUrl?: string | null,
  expectedCloudName?: string | null
): CloudinaryAssetRef | null {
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

  const rawResourceSeg = uploadIdx >= 2 ? pathSegments[uploadIdx - 1].toLowerCase() : 'image';
  if (rawResourceSeg !== 'image' && rawResourceSeg !== 'raw') return null;
  const resourceType: 'image' | 'raw' = rawResourceSeg;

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

  const publicId =
    resourceType === 'raw'
      ? decoded.replace(/^\/+|\/+$/g, '')
      : decoded.replace(/\.[a-zA-Z0-9]+$/, '').replace(/^\/+|\/+$/g, '');
  if (!publicId || publicId.includes('..')) return null;

  return { publicId, resourceType };
}

/**
 * Safely extract a Cloudinary `public_id` from a `res.cloudinary.com` image delivery URL.
 */
export function extractCloudinaryPublicId(
  rawUrl?: string | null,
  expectedCloudName?: string | null
): string | null {
  const asset = extractCloudinaryAsset(rawUrl, expectedCloudName);
  if (!asset || asset.resourceType !== 'image') return null;
  return asset.publicId;
}

/**
 * Permanently destroy a batch of Cloudinary assets (`image` or `raw`) using native signed REST API.
 */
export async function destroyCloudinaryAssets(
  assets: CloudinaryAssetRef[],
  opts: { label?: string } = {}
): Promise<CloudinaryPurgeReport> {
  const label = opts.label || 'asset';
  const uniqueMap = new Map<string, CloudinaryAssetRef>();
  for (const a of assets) {
    const pid = typeof a?.publicId === 'string' ? a.publicId.trim() : '';
    if (!pid) continue;
    const rt: 'image' | 'raw' = a.resourceType === 'raw' ? 'raw' : 'image';
    uniqueMap.set(`${rt}:${pid}`, { publicId: pid, resourceType: rt });
  }
  const uniqueAssets = Array.from(uniqueMap.values());
  const candidatePublicIds = uniqueAssets.map((a) => a.publicId);

  if (uniqueAssets.length === 0) {
    return { attempted: 0, purged: 0, failed: 0, skipped: false, purgedPublicIds: [], candidatePublicIds: [] };
  }

  const cfg = env.cloudinary;
  if (!cfg) {
    console.warn(
      `[Cloudinary Cleanup] Skipping destroy for ${uniqueAssets.length} ${label}(s) (${candidatePublicIds.join(', ')}) because CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET are not configured.`
    );
    return {
      attempted: uniqueAssets.length,
      purged: 0,
      failed: 0,
      skipped: true,
      purgedPublicIds: [],
      candidatePublicIds,
    };
  }

  try {
    const results = await Promise.allSettled(
      uniqueAssets.map(async (asset) => {
        const destroyUrl = `https://api.cloudinary.com/v1_1/${cfg.cloudName}/${asset.resourceType}/destroy`;
        const timestamp = Math.floor(Date.now() / 1000);
        const signBase = `invalidate=true&public_id=${asset.publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
        const signature = crypto.createHash('sha1').update(signBase).digest('hex');

        const body = new URLSearchParams({
          public_id: asset.publicId,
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
        return asset.publicId;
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
          `[Cloudinary Cleanup Warning] Failed to destroy "${uniqueAssets[idx].publicId}" (${label}):`,
          r.reason?.message || r.reason
        );
      }
    });

    if (purgedPublicIds.length > 0) {
      console.log(
        `[Cloudinary Cleanup] Destroyed ${purgedPublicIds.length}/${uniqueAssets.length} ${label}(s): ${purgedPublicIds.join(', ')}`
      );
    }

    return {
      attempted: uniqueAssets.length,
      purged: purgedPublicIds.length,
      failed,
      skipped: false,
      purgedPublicIds,
      candidatePublicIds,
    };
  } catch (err: any) {
    console.warn(`[Cloudinary Cleanup Warning] Unexpected error destroying ${label}(s):`, err?.message || err);
    return {
      attempted: uniqueAssets.length,
      purged: 0,
      failed: uniqueAssets.length,
      skipped: false,
      purgedPublicIds: [],
      candidatePublicIds,
    };
  }
}

/**
 * Permanently destroy a batch of Cloudinary image `public_id`s using native signed REST API
 * (`POST https://api.cloudinary.com/v1_1/<cloudName>/image/destroy` with `invalidate=true`).
 */
export async function destroyCloudinaryPublicIds(
  publicIds: string[],
  opts: { label?: string } = {}
): Promise<CloudinaryPurgeReport> {
  return destroyCloudinaryAssets(
    publicIds.map((publicId) => ({ publicId, resourceType: 'image' as const })),
    opts
  );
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
