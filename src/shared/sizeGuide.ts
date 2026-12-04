export type ProductGenderCategory = 'MALE' | 'FEMALE';

export interface SizeGuideRow {
  size: string;
  weight: string;
  height: string;
}

export interface ShopSizeGuideConfig {
  male: SizeGuideRow[];
  female: SizeGuideRow[];
}

export interface ProductCustomSizeGuide {
  col1Label?: string;
  col2Label?: string;
  rows: SizeGuideRow[];
}

export const DEFAULT_SHOP_SIZE_GUIDE: ShopSizeGuideConfig = {
  male: [
    { size: 'S', weight: '39 – 45 kg', height: '≤ 1m50' },
    { size: 'M', weight: '46 – 55 kg', height: '≤ 1m65' },
    { size: 'L', weight: '56 – 65 kg', height: '≤ 1m75' },
    { size: 'XL', weight: '66 – 75 kg', height: '≤ 1m83' },
    { size: '2XL', weight: '76 – 85 kg', height: '≤ 1m85' },
    { size: '3XL', weight: '86 – 95 kg', height: '≤ 1m90' },
    { size: '4-5XL', weight: '> 125 kg', height: '≤ 1m95' },
  ],
  female: [
    { size: 'S', weight: '38 – 45 kg', height: '≤ 1m55' },
    { size: 'M', weight: '46 – 52 kg', height: '≤ 1m62' },
    { size: 'L', weight: '53 – 59 kg', height: '≤ 1m68' },
    { size: 'XL', weight: '60 – 67 kg', height: '≤ 1m74' },
    { size: '2XL', weight: '68 – 75 kg', height: '≤ 1m78' },
    { size: '3XL', weight: '76 – 85 kg', height: '≤ 1m82' },
  ],
};

function sanitizeRows(raw: unknown, fallback: SizeGuideRow[]): SizeGuideRow[] {
  if (!Array.isArray(raw)) return fallback.map((r) => ({ ...r }));
  const cleaned = raw
    .slice(0, 15)
    .map((item: any) => ({
      size: String(item?.size ?? '').trim().slice(0, 20),
      weight: String(item?.weight ?? '').trim().slice(0, 40),
      height: String(item?.height ?? '').trim().slice(0, 40),
    }))
    .filter((r) => r.size.length > 0);
  return cleaned.length > 0 ? cleaned : fallback.map((r) => ({ ...r }));
}

export function normalizeSizeGuideConfig(raw?: unknown): ShopSizeGuideConfig {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    male: sanitizeRows(src.male, DEFAULT_SHOP_SIZE_GUIDE.male),
    female: sanitizeRows(src.female, DEFAULT_SHOP_SIZE_GUIDE.female),
  };
}

export function normalizeProductCustomSizeGuide(raw?: unknown): ProductCustomSizeGuide | null {
  if (!raw || typeof raw !== 'object') return null;
  const rowsInput = Array.isArray(raw) ? raw : (raw as Record<string, unknown>).rows;
  if (!Array.isArray(rowsInput)) return null;
  const rows = rowsInput
    .slice(0, 15)
    .map((item: any) => ({
      size: String(item?.size ?? '').trim().slice(0, 20),
      weight: String(item?.weight ?? '').trim().slice(0, 40),
      height: String(item?.height ?? '').trim().slice(0, 40),
    }))
    .filter((r) => r.size.length > 0);
  if (rows.length === 0) return null;
  const src = Array.isArray(raw) ? {} : (raw as Record<string, unknown>);
  const col1Label = String(src.col1Label ?? '').trim().slice(0, 40);
  const col2Label = String(src.col2Label ?? '').trim().slice(0, 40);
  return { ...(col1Label ? { col1Label } : {}), ...(col2Label ? { col2Label } : {}), rows };
}

const APPAREL_CATEGORIES = new Set(['SLEEVELESS', 'SHORT_SLEEVE', 'WOMEN', 'JERSEYS']);

export function resolveProductGender(
  product?: { genderCategory?: string | null; category?: string | null } | null
): ProductGenderCategory | null {
  if (!product) return null;
  const cat = String(product.category || '').trim().toUpperCase();
  if (cat && !APPAREL_CATEGORIES.has(cat)) return null;
  const g = String(product.genderCategory || '').trim().toUpperCase();
  if (g === 'MALE' || g === 'FEMALE') return g;
  if (cat === 'WOMEN') return 'FEMALE';
  if (APPAREL_CATEGORIES.has(cat)) return 'MALE';
  return null;
}

export function getAccessorySizeGuidePreset(category?: string | null): ProductCustomSizeGuide {
  const cat = String(category || '').trim().toUpperCase();
  if (cat === 'KNEE_PADS') return {
    col1Label: 'Chu vi vòng gối (cm)', col2Label: 'Khuyến nghị / Chiều cao',
    rows: [
      { size: 'XS/S', weight: '30 – 35 cm', height: 'Vòng gối nhỏ / Thanh thiếu niên' },
      { size: 'S/M', weight: '33 – 38 cm', height: 'Vòng gối trung bình' },
      { size: 'M/L', weight: '35 – 41 cm', height: 'Vòng gối tiêu chuẩn' },
      { size: 'L/XL', weight: '38 – 45 cm', height: 'Vòng gối trung bình – lớn' },
      { size: 'XL', weight: '41 – 48 cm', height: 'Vòng gối lớn' },
    ],
  };
  if (cat === 'SOCKS') return {
    col1Label: 'Size giày (EU)', col2Label: 'Chiều dài bàn chân (cm)',
    rows: [
      { size: 'M (36-40)', weight: 'EU 36 – 40', height: '22.5 – 25.5 cm' },
      { size: 'L (41-45)', weight: 'EU 41 – 45', height: '26.0 – 29.5 cm' },
    ],
  };
  return { col1Label: 'Thông số / Kích thước', col2Label: 'Ghi chú / Tiêu chuẩn', rows: [] };
}
