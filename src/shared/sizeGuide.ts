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

export function resolveProductGender(
  product?: { genderCategory?: string | null; category?: string | null } | null
): ProductGenderCategory | null {
  if (!product) return null;
  const g = String(product.genderCategory || '').trim().toUpperCase();
  if (g === 'MALE' || g === 'FEMALE') return g;
  const cat = String(product.category || '').trim().toUpperCase();
  if (cat === 'WOMEN') return 'FEMALE';
  if (cat === 'SLEEVELESS' || cat === 'SHORT_SLEEVE' || cat === 'JERSEYS') return 'MALE';
  return null;
}
