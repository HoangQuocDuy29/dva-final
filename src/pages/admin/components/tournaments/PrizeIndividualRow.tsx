import React from 'react';
import { Trash2, X } from 'lucide-react';
import type { PrizeShowcaseIndividualAward } from '../../../../types';
import { PrizeThumbUpload } from './PrizeThumbUpload';

export interface PrizeIndividualRowProps {
  award: PrizeShowcaseIndividualAward;
  tournamentSlug: string;
  canDelete?: boolean;
  onChange: (awardId: string, patch: Partial<PrizeShowcaseIndividualAward>) => void;
  onDelete?: (awardId: string) => void;
  onUploadingChange: (delta: number) => void;
  notify: (msg: string, durationMs?: number) => void;
}

const INPUT_CLS =
  'h-9 w-full min-w-0 rounded-lg bg-white/[0.04] border border-white/10 px-2.5 text-xs placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50';
const NOTE_CLS =
  'h-9 w-full min-w-0 rounded-lg bg-white/[0.03] border border-white/[0.08] px-2.5 text-xs text-slate-300 placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50';

export const PrizeIndividualRow = React.memo<PrizeIndividualRowProps>(
  ({ award, tournamentSlug, canDelete = false, onChange, onDelete, onUploadingChange, notify }) => {
    const isCustom = Boolean(award.useCustomImage);
    const badgeVi = award.shortBadgeVi ?? award.shortBadge ?? '';
    const badgeEn = award.shortBadgeEn ?? award.shortBadge ?? '';
    const previewBadge = badgeVi.trim() || badgeEn.trim() || award.shortBadge || award.id;
    const qty = typeof award.qty === 'number' && Number.isFinite(award.qty) ? award.qty : 1;

    const handleQtyChange = (raw: string) => {
      const digits = raw.replace(/\D/g, '');
      const nextQty = digits === '' ? 1 : Math.max(1, Math.min(999, Number(digits)));
      onChange(award.id, { qty: nextQty });
    };

    const handleBadgeViChange = (val: string) => {
      onChange(award.id, {
        shortBadgeVi: val,
        shortBadge: (badgeEn.trim() || val.trim() || award.shortBadge || ''),
      });
    };

    const handleBadgeEnChange = (val: string) => {
      onChange(award.id, {
        shortBadgeEn: val,
        shortBadge: (val.trim() || badgeVi.trim() || award.shortBadge || ''),
      });
    };

    return (
      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2.5">
        {/* Header: Badge preview + Custom Image toggle + optional Delete */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/30 text-[10px] font-black text-orange-300 shrink-0">
              {previewBadge}
            </span>
            <span className="text-xs font-bold text-white truncate">
              {award.titleVi || award.titleEn || 'Individual Award'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono font-bold text-amber-300 shrink-0 tabular-nums">
              ×{qty}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onChange(award.id, { useCustomImage: !isCustom })}
              aria-pressed={isCustom}
              className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border shrink-0 transition-colors cursor-pointer ${
                isCustom
                  ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                  : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              {isCustom ? 'Custom Image' : 'Override Image'}
            </button>

            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(award.id)}
                aria-label="Xoá giải thưởng cá nhân"
                title="Xoá giải thưởng cá nhân"
                className="h-8 w-8 shrink-0 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Row 1: Award Title (VI / EN) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={award.titleVi}
            onChange={(e) => onChange(award.id, { titleVi: e.target.value })}
            placeholder="Tên giải thưởng (VI)..."
            aria-label="Tên giải thưởng tiếng Việt"
            className={`${INPUT_CLS} text-white`}
          />
          <input
            type="text"
            value={award.titleEn}
            onChange={(e) => onChange(award.id, { titleEn: e.target.value })}
            placeholder="Award title (EN)..."
            aria-label="Award title in English"
            className={`${INPUT_CLS} text-slate-200`}
          />
        </div>

        {/* Row 2: Short Badge / Note (VI / EN) + Quantity */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="grid grid-cols-2 gap-2 flex-1 min-w-0">
            <input
              type="text"
              value={badgeVi}
              onChange={(e) => handleBadgeViChange(e.target.value)}
              placeholder="Badge / Chú thích ngắn (VI)..."
              aria-label="Badge ngắn tiếng Việt"
              className={NOTE_CLS}
            />
            <input
              type="text"
              value={badgeEn}
              onChange={(e) => handleBadgeEnChange(e.target.value)}
              placeholder="Short badge / Note (EN)..."
              aria-label="Short badge in English"
              className={NOTE_CLS}
            />
          </div>
          <div className="flex items-center gap-1 shrink-0 self-end sm:self-auto">
            <span className="text-[11px] font-mono text-slate-400 select-none">×</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={999}
              value={qty}
              onChange={(e) => handleQtyChange(e.target.value)}
              aria-label="Số lượng giải"
              className="h-9 w-16 text-center rounded-lg bg-white/[0.04] border border-white/10 px-1.5 text-xs font-mono font-bold text-amber-300 tabular-nums focus:outline-none focus:border-orange-500/50"
            />
          </div>
        </div>

        {/* Row 3: Description (VI / EN) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={award.descriptionVi || ''}
            onChange={(e) => onChange(award.id, { descriptionVi: e.target.value })}
            placeholder="Mô tả VI (để trống = dùng hiện vật mặc định)..."
            aria-label="Mô tả tiếng Việt"
            className={NOTE_CLS}
          />
          <input
            type="text"
            value={award.descriptionEn || ''}
            onChange={(e) => onChange(award.id, { descriptionEn: e.target.value })}
            placeholder="Description EN (blank = default award item)..."
            aria-label="Description in English"
            className={NOTE_CLS}
          />
        </div>

        {/* Row 4: Custom Image upload / remove */}
        {isCustom && (
          <div className="flex items-center gap-2.5 pt-2 border-t border-white/[0.08]">
            <PrizeThumbUpload
              imageUrl={award.customImageUrl}
              alt={award.titleEn || award.titleVi}
              title={`Upload custom image for ${previewBadge}`}
              subFolder={`${tournamentSlug || 'general'}/prizes/individual`}
              tone="sky"
              successMessage={`Updated custom image for ${previewBadge}.`}
              onUploaded={(url) => onChange(award.id, { useCustomImage: true, customImageUrl: url })}
              onUploadingChange={onUploadingChange}
              notify={notify}
            />

            <div className="flex-1 min-w-0 text-[11px]">
              {award.customImageUrl ? (
                <span className="text-emerald-300 font-semibold">Custom image active for this award</span>
              ) : (
                <span className="text-slate-400">Click thumbnail to upload custom image</span>
              )}
            </div>

            {award.customImageUrl && (
              <button
                type="button"
                onClick={() => onChange(award.id, { customImageUrl: '' })}
                title="Remove custom image"
                className="h-9 w-9 shrink-0 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
);

PrizeIndividualRow.displayName = 'PrizeIndividualRow';
