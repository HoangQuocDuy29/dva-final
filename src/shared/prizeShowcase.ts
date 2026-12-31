import type {
  PrizeShowcaseConfig,
  PrizeShowcaseIconHint,
  PrizeShowcaseIndividualAward,
  PrizeShowcaseItem,
  PrizeShowcaseTeamTier,
} from '../types';

const VALID_ICON_HINTS = new Set<PrizeShowcaseIconHint>(['trophy', 'medal', 'flag', 'ball', 'gift']);

export function createDefaultPrizeShowcase(): PrizeShowcaseConfig {
  return {
    enabled: false,
    teams: [
      {
        key: 'CHAMPION',
        titleVi: 'Hạng Nhất · Vô địch',
        titleEn: '1st Place · Champion',
        items: [
          { id: 'champ-trophy', nameVi: 'Cúp vô địch', nameEn: 'Championship Trophy', noteVi: 'Cao 68cm', noteEn: 'Height 68cm', qty: 1, imageUrl: '', iconHint: 'trophy' },
          { id: 'champ-gold-medal', nameVi: 'Huy chương vàng', nameEn: 'Gold Medal', qty: 10, imageUrl: '', iconHint: 'medal' },
          { id: 'champ-banner', nameVi: 'Cờ lưu niệm', nameEn: 'Commemorative Pennant', qty: 1, imageUrl: '', iconHint: 'flag' },
          { id: 'champ-ball', nameVi: 'Bóng Mikasa V200W', nameEn: 'Mikasa V200W Match Ball', qty: 1, imageUrl: '', iconHint: 'ball' },
        ],
      },
      {
        key: 'RUNNER_UP',
        titleVi: 'Hạng Nhì · Á quân',
        titleEn: '2nd Place · Runner-Up',
        items: [
          { id: 'runner-silver-medal', nameVi: 'Huy chương bạc', nameEn: 'Silver Medal', qty: 10, imageUrl: '', iconHint: 'medal' },
          { id: 'runner-banner', nameVi: 'Cờ lưu niệm', nameEn: 'Commemorative Pennant', qty: 1, imageUrl: '', iconHint: 'flag' },
        ],
      },
      {
        key: 'THIRD_PLACE',
        titleVi: 'Hạng Ba',
        titleEn: '3rd Place',
        items: [
          { id: 'third-bronze-medal', nameVi: 'Huy chương đồng', nameEn: 'Bronze Medal', qty: 10, imageUrl: '', iconHint: 'medal' },
          { id: 'third-banner', nameVi: 'Cờ lưu niệm', nameEn: 'Commemorative Pennant', qty: 1, imageUrl: '', iconHint: 'flag' },
        ],
      },
    ],
    defaultIndividualAward: {
      nameVi: 'Cờ lưu niệm',
      nameEn: 'Commemorative Pennant',
      imageUrl: '',
    },
    individuals: [
      { id: 'MVP', titleVi: 'VĐV Xuất sắc nhất (MVP)', titleEn: 'Most Valuable Player (MVP)', shortBadge: 'MVP', shortBadgeVi: 'MVP', shortBadgeEn: 'MVP', qty: 1, descriptionVi: '', descriptionEn: '', useCustomImage: false, customImageUrl: '' },
      { id: 'BEST_OUTSIDE_HITTER', titleVi: 'Chủ công Xuất sắc nhất', titleEn: 'Best Outside Hitter', shortBadge: 'Best OH', shortBadgeVi: 'Best OH', shortBadgeEn: 'Best OH', qty: 1, descriptionVi: '', descriptionEn: '', useCustomImage: false, customImageUrl: '' },
      { id: 'BEST_MIDDLE_BLOCKER', titleVi: 'Phụ công Xuất sắc nhất', titleEn: 'Best Middle Blocker', shortBadge: 'Best MB', shortBadgeVi: 'Best MB', shortBadgeEn: 'Best MB', qty: 1, descriptionVi: '', descriptionEn: '', useCustomImage: false, customImageUrl: '' },
      { id: 'BEST_OPPOSITE_HITTER', titleVi: 'Đối chuyền Xuất sắc nhất', titleEn: 'Best Opposite Hitter', shortBadge: 'Best OP', shortBadgeVi: 'Best OP', shortBadgeEn: 'Best OP', qty: 1, descriptionVi: '', descriptionEn: '', useCustomImage: false, customImageUrl: '' },
      { id: 'BEST_SETTER', titleVi: 'Chuyền hai Xuất sắc nhất', titleEn: 'Best Setter', shortBadge: 'Best Setter', shortBadgeVi: 'Best Setter', shortBadgeEn: 'Best Setter', qty: 1, descriptionVi: '', descriptionEn: '', useCustomImage: false, customImageUrl: '' },
      { id: 'BEST_LIBERO', titleVi: 'Libero Xuất sắc nhất', titleEn: 'Best Libero', shortBadge: 'Best Libero', shortBadgeVi: 'Best Libero', shortBadgeEn: 'Best Libero', qty: 1, descriptionVi: '', descriptionEn: '', useCustomImage: false, customImageUrl: '' },
    ],
  };
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' && v.trim() ? v : fallback);

function normalizeQty(raw: unknown): number {
  const qtyNum = Number(raw);
  return Number.isFinite(qtyNum) ? Math.max(1, Math.min(999, Math.round(qtyNum))) : 1;
}

function normalizeItem(raw: any, idx: number): PrizeShowcaseItem {
  return {
    id: str(raw?.id).trim() || `item-${idx}-${Math.random().toString(36).slice(2, 7)}`,
    nameVi: typeof raw?.nameVi === 'string' ? raw.nameVi : '',
    nameEn: typeof raw?.nameEn === 'string' ? raw.nameEn : '',
    noteVi: typeof raw?.noteVi === 'string' ? raw.noteVi : '',
    noteEn: typeof raw?.noteEn === 'string' ? raw.noteEn : '',
    descriptionVi: typeof raw?.descriptionVi === 'string' ? raw.descriptionVi : '',
    descriptionEn: typeof raw?.descriptionEn === 'string' ? raw.descriptionEn : '',
    qty: normalizeQty(raw?.qty),
    imageUrl: typeof raw?.imageUrl === 'string' ? raw.imageUrl.trim() : '',
    iconHint: VALID_ICON_HINTS.has(raw?.iconHint) ? raw.iconHint : undefined,
  };
}

function normalizeIndividual(raw: any, fallback?: PrizeShowcaseIndividualAward, idx = 0): PrizeShowcaseIndividualAward {
  const baseBadge = str(raw?.shortBadge, fallback?.shortBadge || '');
  const shortBadgeVi = typeof raw?.shortBadgeVi === 'string' ? raw.shortBadgeVi : baseBadge;
  const shortBadgeEn = typeof raw?.shortBadgeEn === 'string' ? raw.shortBadgeEn : baseBadge;
  const resolvedBadge = shortBadgeEn.trim() || shortBadgeVi.trim() || baseBadge;
  return {
    id: fallback?.id || str(raw?.id).trim() || `ind-${idx}-${Math.random().toString(36).slice(2, 7)}`,
    titleVi: typeof raw?.titleVi === 'string' ? (fallback ? str(raw.titleVi, fallback.titleVi) : raw.titleVi) : (fallback?.titleVi || ''),
    titleEn: typeof raw?.titleEn === 'string' ? (fallback ? str(raw.titleEn, fallback.titleEn) : raw.titleEn) : (fallback?.titleEn || ''),
    shortBadge: resolvedBadge,
    shortBadgeVi,
    shortBadgeEn,
    qty: normalizeQty(raw?.qty ?? fallback?.qty ?? 1),
    descriptionVi: typeof raw?.descriptionVi === 'string' ? raw.descriptionVi : (fallback?.descriptionVi || ''),
    descriptionEn: typeof raw?.descriptionEn === 'string' ? raw.descriptionEn : (fallback?.descriptionEn || ''),
    useCustomImage: Boolean(raw?.useCustomImage),
    customImageUrl: typeof raw?.customImageUrl === 'string' ? raw.customImageUrl.trim() : '',
  };
}

/** Merge stored `prizeShowcase` JSON with defaults so Public & Admin always receive a complete structure. */
export function resolvePrizeShowcase(raw?: PrizeShowcaseConfig | null): PrizeShowcaseConfig {
  const defaults = createDefaultPrizeShowcase();
  if (!raw || typeof raw !== 'object') return defaults;

  const rawTeams = Array.isArray(raw.teams) ? raw.teams : [];
  const teams: PrizeShowcaseTeamTier[] = defaults.teams.map((defTier) => {
    const found = rawTeams.find((t) => t?.key === defTier.key);
    if (!found) return defTier;
    return {
      key: defTier.key,
      titleVi: str(found.titleVi, defTier.titleVi),
      titleEn: str(found.titleEn, defTier.titleEn),
      items: Array.isArray(found.items) ? found.items.map(normalizeItem) : defTier.items,
    };
  });

  const rawDef = raw.defaultIndividualAward && typeof raw.defaultIndividualAward === 'object'
    ? raw.defaultIndividualAward
    : null;
  const defaultIndividualAward = {
    nameVi: str(rawDef?.nameVi, defaults.defaultIndividualAward.nameVi),
    nameEn: str(rawDef?.nameEn, defaults.defaultIndividualAward.nameEn),
    imageUrl: typeof rawDef?.imageUrl === 'string' ? rawDef.imageUrl.trim() : '',
  };

  const rawInds = Array.isArray(raw.individuals) ? raw.individuals : [];
  const defaultIds = new Set(defaults.individuals.map((d) => d.id));
  const coreIndividuals: PrizeShowcaseIndividualAward[] = defaults.individuals.map((defInd, idx) => {
    const found = rawInds.find((ind) => ind?.id === defInd.id);
    if (!found) return defInd;
    return normalizeIndividual(found, defInd, idx);
  });
  const extraIndividuals: PrizeShowcaseIndividualAward[] = rawInds
    .filter((ind) => ind && typeof ind === 'object' && ind.id && !defaultIds.has(ind.id))
    .map((ind, idx) => normalizeIndividual(ind, undefined, coreIndividuals.length + idx));
  const individuals = [...coreIndividuals, ...extraIndividuals];

  return { enabled: Boolean(raw.enabled), teams, defaultIndividualAward, individuals };
}

/** Collect all image URLs stored in a prizeShowcase config (for Cloudinary cleanup). */
export function collectPrizeShowcaseImageUrls(raw?: PrizeShowcaseConfig | null): string[] {
  if (!raw || typeof raw !== 'object') return [];
  const urls: string[] = [];
  const push = (u?: string) => {
    if (typeof u === 'string' && u.trim()) urls.push(u.trim());
  };
  raw.teams?.forEach((tier) => tier?.items?.forEach((it) => push(it?.imageUrl)));
  push(raw.defaultIndividualAward?.imageUrl);
  raw.individuals?.forEach((ind) => push(ind?.customImageUrl));
  return urls;
}
