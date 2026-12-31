/**
 * Cloudinary Direct Upload Utility for DVA Volleyball Club
 * 
 * Uploads images directly from browser to Cloudinary CDN using Unsigned Presets.
 * Supports automatic multi-level folder hierarchy (dva_club/<module>/<subModule>)
 * without needing to manually create folders on Cloudinary Dashboard.
 */

export type CloudinaryModule = 'players' | 'courts' | 'news' | 'coaches' | 'training' | 'shop' | 'tournaments' | 'staff' | 'general';

export type CloudinaryImagePreset = 'card' | 'thumb' | 'detail' | 'zoom' | 'logo';

const CLOUDINARY_PRESETS: Record<CloudinaryImagePreset, string> = {
  card: 'f_auto,q_auto:good,w_600,c_limit',
  thumb: 'f_auto,q_auto,w_160,c_limit',
  detail: 'f_auto,q_auto:good,w_1000,c_limit',
  zoom: 'f_auto,q_auto:good,w_1600,c_limit',
  logo: 'c_pad,b_white,w_160,h_160,f_auto,q_auto',
};

const CLOUDINARY_UPLOAD_MARKER = '/image/upload/';
const CLOUDINARY_TRANSFORM_TOKEN_RE = /(?:^|,)(?:f|q|w|h|c|dpr|e|ar|g|b|r|t|fl|bo|co|o|z)_[^/]+/;
const LEGACY_LOCAL_PNG_RE = /^\/(?:logo|(?:courts|teams|coaches)\/[^/?#]+)\.png$/i;
const normalizeLocalAssetUrl = (url: string): string =>
  LEGACY_LOCAL_PNG_RE.test(url) ? url.replace(/\.png$/i, '.webp') : url;

interface ParsedCloudinaryUrl {
  prefix: string;
  suffix: string;
  hasTransform: boolean;
}

function parseCloudinaryUploadUrl(url?: string | null): ParsedCloudinaryUrl | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.startsWith('data:') || !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname.endsWith('cloudinary.com')) return null;
  } catch {
    return null;
  }

  const markerIdx = trimmed.indexOf(CLOUDINARY_UPLOAD_MARKER);
  if (markerIdx === -1) return null;

  const prefix = trimmed.slice(0, markerIdx + CLOUDINARY_UPLOAD_MARKER.length);
  const suffix = trimmed.slice(markerIdx + CLOUDINARY_UPLOAD_MARKER.length);
  if (!suffix) return null;

  const firstSegment = suffix.split('/')[0] || '';
  const hasTransform = CLOUDINARY_TRANSFORM_TOKEN_RE.test(firstSegment);
  return { prefix, suffix, hasTransform };
}

/**
 * Inject on-the-fly Cloudinary CDN transformations (`f_auto,q_auto...`) into raw Cloudinary URLs.
 * Preserves local paths (`/courts/...`), Base64 data URLs, non-Cloudinary URLs, and URLs that already contain transforms.
 */
export function optimizeCloudinaryUrl(
  url?: string | null,
  presetOrWidth: CloudinaryImagePreset | number = 'card'
): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = normalizeLocalAssetUrl(url.trim());
  const parsed = parseCloudinaryUploadUrl(trimmed);
  if (!parsed || parsed.hasTransform) return trimmed;

  const transform =
    typeof presetOrWidth === 'number'
      ? `f_auto,q_auto:good,w_${Math.max(1, Math.round(presetOrWidth))},c_limit`
      : CLOUDINARY_PRESETS[presetOrWidth];

  return `${parsed.prefix}${transform}/${parsed.suffix}`;
}

/**
 * Normalize team/club logos into square white-padded 1:1 Cloudinary images (`c_pad,b_white`)
 * so landscape, portrait, and transparent logos frame identically inside circular badges.
 */
export function optimizeCloudinaryLogoUrl(
  url?: string | null,
  size: number = 160
): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = normalizeLocalAssetUrl(url.trim());
  const parsed = parseCloudinaryUploadUrl(trimmed);
  if (!parsed || parsed.hasTransform) return trimmed;

  const s = Math.max(32, Math.round(size));
  const transform =
    s === 160 ? CLOUDINARY_PRESETS.logo : `c_pad,b_white,w_${s},h_${s},f_auto,q_auto`;
  return `${parsed.prefix}${transform}/${parsed.suffix}`;
}

/**
 * Generate a responsive `srcSet` string for raw Cloudinary URLs (e.g. `400w, 600w, 800w`).
 * Returns `undefined` for non-Cloudinary, local, Base64, or already-transformed URLs.
 */
export function buildCloudinarySrcSet(
  url?: string | null,
  widths: readonly number[] = [400, 600, 800]
): string | undefined {
  const parsed = parseCloudinaryUploadUrl(url);
  if (!parsed || parsed.hasTransform || widths.length === 0) return undefined;

  return widths
    .map((width) => {
      const w = Math.max(1, Math.round(width));
      return `${parsed.prefix}f_auto,q_auto:good,w_${w},c_limit/${parsed.suffix} ${w}w`;
    })
    .join(', ');
}

export interface UploadResult {
  url: string;
  secure_url: string;
  publicId?: string;
  folder: string;
  originalFilename?: string;
  resourceType?: string;
  source: 'cloudinary' | 'local_fallback';
}

export const MAX_PDF_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

/**
 * Strip `fl_attachment` flags from a PDF URL so inline `<iframe>` viewing & "Open new tab" work cleanly.
 */
export function sanitizePdfViewUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  return url.trim().replace(/\/fl_attachment(?::[^/]*)?\//gi, '/');
}

/**
 * Build a Cloudinary attachment download URL when possible (injects `fl_attachment` for `/image/upload/`).
 * Leaves `/raw/upload/` and non-Cloudinary URLs untouched (Cloudinary `raw` does not accept image transforms).
 */
export function buildCloudinaryDownloadUrl(url?: string | null): string {
  const clean = sanitizePdfViewUrl(url);
  if (!clean) return '';
  const parsed = parseCloudinaryUploadUrl(clean);
  if (!parsed || parsed.hasTransform) return clean;
  return `${parsed.prefix}fl_attachment/${parsed.suffix}`;
}

function resolveTargetFolder(folderOrModule: CloudinaryModule | string, subModule?: string): string {
  return folderOrModule.includes('/')
    ? folderOrModule
        .split('/')
        .map((seg, idx) =>
          idx === 0 && seg.trim().toLowerCase() === 'dva_club' ? 'dva_club' : sanitizeFolderSegment(seg)
        )
        .filter(Boolean)
        .join('/')
    : buildCloudinaryFolder(folderOrModule, subModule);
}

/**
 * Upload a PDF document directly to Cloudinary with `resource_type: 'raw'` (`/raw/upload`),
 * validating type (.pdf) and size (<= 10MB). Ensures `/raw/upload/...pdf` URL without `fl_attachment`.
 */
export async function uploadPdfToCloudinary(
  file: File,
  folderOrModule: CloudinaryModule | string = 'tournaments',
  subModule: string = 'rules'
): Promise<UploadResult> {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Chỉ chấp nhận định dạng file PDF (.pdf).');
  }
  if (file.size > MAX_PDF_UPLOAD_BYTES) {
    throw new Error('Dung lượng file PDF vượt quá giới hạn tối đa 10MB.');
  }

  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'dsezvx7xf';
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'dva_sports';
  const targetFolder = resolveTargetFolder(folderOrModule, subModule);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', targetFolder);
  formData.append('asset_folder', targetFolder);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`, {
    method: 'POST',
    body: formData,
  });
  if (!response.ok) {
    throw new Error(`Tải file PDF lên Cloudinary thất bại (HTTP ${response.status}).`);
  }

  const data = await response.json();
  const secureUrl = sanitizePdfViewUrl(data.secure_url || data.url);
  if (!secureUrl) throw new Error('Cloudinary không trả về đường dẫn file PDF hợp lệ.');

  return {
    url: secureUrl,
    secure_url: secureUrl,
    publicId: data.public_id,
    folder: data.asset_folder || data.folder || targetFolder,
    originalFilename: file.name,
    resourceType: data.resource_type || 'raw',
    source: 'cloudinary',
  };
}

/**
 * Slugify & sanitize a single folder segment (e.g. "TOURNAMENT" -> "tournament", "Giải Đấu" -> "giai-dau")
 */
export function sanitizeFolderSegment(segment: string): string {
  return segment
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Build a hierarchical Cloudinary folder path by module and optional sub-module.
 * Examples:
 * - buildCloudinaryFolder('players', 'SENIOR') -> 'dva_club/players/senior'
 * - buildCloudinaryFolder('news', 'TOURNAMENT') -> 'dva_club/news/tournament'
 * - buildCloudinaryFolder('courts', 'court-btl') -> 'dva_club/courts/court-btl'
 * - buildCloudinaryFolder('coaches') -> 'dva_club/coaches'
 */
export function buildCloudinaryFolder(
  moduleName: CloudinaryModule | string,
  subModule?: string
): string {
  const root = 'dva_club';
  const cleanModule = moduleName
    .split('/')
    .map(sanitizeFolderSegment)
    .filter(Boolean)
    .join('/') || 'general';
  const cleanSub = subModule
    ? subModule
        .split('/')
        .map(sanitizeFolderSegment)
        .filter(Boolean)
        .join('/')
    : '';
  return cleanSub ? `${root}/${cleanModule}/${cleanSub}` : `${root}/${cleanModule}`;
}

/**
 * Upload an image file to Cloudinary with automatic nested folder creation & fallback
 * @param file File object from <input type="file">
 * @param folderOrModule Full folder path (e.g. 'dva_club/news/tournament') or module name ('news')
 * @param subModule Optional sub-module / category name (e.g. 'TOURNAMENT', 'senior', 'court-btl')
 */
export async function uploadToCloudinary(
  file: File,
  folderOrModule: CloudinaryModule | string = 'general',
  subModule?: string
): Promise<UploadResult> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'dsezvx7xf';
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'dva_sports';

  const targetFolder = resolveTargetFolder(folderOrModule, subModule);

  // 1. Direct upload to Cloudinary using unsigned upload preset `dva_sports`
  if (cloudName && uploadPreset) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', uploadPreset);
      // Pass both `folder` (Fixed Folder mode / public_id prefix) and `asset_folder` (Dynamic Folder mode)
      // Cloudinary automatically creates all parent & child folders if they do not exist yet.
      formData.append('folder', targetFolder);
      formData.append('asset_folder', targetFolder);

      const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        const secureUrl = data.secure_url || data.url;
        return {
          url: secureUrl,
          secure_url: secureUrl,
          publicId: data.public_id,
          folder: data.asset_folder || data.folder || targetFolder,
          source: 'cloudinary',
        };
      } else {
        const errText = await response.text().catch(() => '');
        console.warn(`Cloudinary upload returned HTTP ${response.status}:`, errText);
      }
    } catch (err) {
      console.warn('Cloudinary direct upload failed, falling back to local compressed image:', err);
    }
  }

  // 2. Fallback: Compress image in canvas to optimized WebP/JPEG data URL
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (loadEvt) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 800; // max width/height
        let w = img.width;
        let h = img.height;

        if (w > h) {
          if (w > maxDim) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          }
        } else {
          if (h > maxDim) {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve({
          url: compressedDataUrl,
          secure_url: compressedDataUrl,
          folder: targetFolder,
          source: 'local_fallback',
        });
      };
      img.src = loadEvt.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}
