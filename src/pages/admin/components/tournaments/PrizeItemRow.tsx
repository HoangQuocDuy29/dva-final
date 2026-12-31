import React from 'react';
import { Trash2, X } from 'lucide-react';
import type { PrizeShowcaseItem, PrizeShowcaseTeamKey } from '../../../../types';
import { PrizeThumbUpload } from './PrizeThumbUpload';

export interface PrizeItemRowProps {
  tierKey: PrizeShowcaseTeamKey;
  item: PrizeShowcaseItem;
  tournamentSlug: string;
  onChange: (tierKey: PrizeShowcaseTeamKey, itemId: string, patch: Partial<PrizeShowcaseItem>) => void;
  onDelete: (tierKey: PrizeShowcaseTeamKey, itemId: string) => void;
  onUploadingChange: (delta: number) => void;
  notify: (msg: string, durationMs?: number) => void;
}

const INPUT_CLS =
  'h-9 flex-1 min-w-0 rounded-lg bg-white/[0.04] border border-white/10 px-2.5 text-xs placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50';
const NOTE_CLS =
  'h-9 w-full min-w-0 rounded-lg bg-white/[0.03] border border-white/[0.08] px-2.5 text-xs text-slate-300 placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50';

export const PrizeItemRow = React.memo<PrizeItemRowProps>(
  ({ tierKey, item, tournamentSlug, onChange, onDelete, onUploadingChange, notify }) => {
    const handleQtyChange = (raw: string) => {
      const digits = raw.replace(/\D/g, '');
      const qty = digits === '' ? 1 : Math.max(1, Math.min(999, Number(digits)));
      onChange(tierKey, item.id, { qty });
    };

    return (
      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5 space-y-2">
        {/* Row 1: Thumbnail + VI Name + Clear Image + Delete */}
        <div className="flex items-center gap-2 min-w-0">
          <PrizeThumbUpload
            imageUrl={item.imageUrl}
            alt={item.nameVi || item.nameEn || 'Prize item'}
            title={item.imageUrl ? 'Bấm để đổi ảnh hiện vật' : 'Bấm để tải ảnh hiện vật'}
            subFolder={`${tournamentSlug || 'general'}/prizes`}
            onUploaded={(url) => onChange(tierKey, item.id, { imageUrl: url })}
            onUploadingChange={onUploadingChange}
            notify={notify}
          />
          <input
            type="text"
            value={item.nameVi}
            onChange={(e) => onChange(tierKey, item.id, { nameVi: e.target.value })}
            placeholder="Tên giải thưởng / hiện vật (VI)..."
            aria-label="Tên hiện vật tiếng Việt"
            className={`${INPUT_CLS} text-white`}
          />
          {item.imageUrl && (
            <button
              type="button"
              onClick={() => onChange(tierKey, item.id, { imageUrl: '' })}
              aria-label="Xoá ảnh hiện vật"
              title="Xoá ảnh hiện vật"
              className="h-9 w-9 shrink-0 rounded-lg bg-white/[0.04] hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 text-slate-400 hover:text-amber-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDelete(tierKey, item.id)}
            aria-label="Xoá vật phẩm"
            title="Xoá vật phẩm"
            className="h-9 w-9 shrink-0 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Row 2: EN Name + Quantity */}
        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            value={item.nameEn}
            onChange={(e) => onChange(tierKey, item.id, { nameEn: e.target.value })}
            placeholder="Item name (EN)..."
            aria-label="Item name in English"
            className={`${INPUT_CLS} text-slate-200`}
          />
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] font-mono text-slate-400 select-none">×</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={999}
              value={item.qty}
              onChange={(e) => handleQtyChange(e.target.value)}
              aria-label="Số lượng"
              className="h-9 w-16 text-center rounded-lg bg-white/[0.04] border border-white/10 px-1.5 text-xs font-mono font-bold text-amber-300 tabular-nums focus:outline-none focus:border-orange-500/50"
            />
          </div>
        </div>

        {/* Row 3: Optional Note / Short Badge (VI | EN) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={item.noteVi || ''}
            onChange={(e) => onChange(tierKey, item.id, { noteVi: e.target.value })}
            placeholder="Chú thích / Badge ngắn VI (VD: Cao 68cm)..."
            aria-label="Chú thích tiếng Việt"
            className={NOTE_CLS}
          />
          <input
            type="text"
            value={item.noteEn || ''}
            onChange={(e) => onChange(tierKey, item.id, { noteEn: e.target.value })}
            placeholder="Note / Short badge EN (e.g. Height 68cm)..."
            aria-label="Note in English"
            className={NOTE_CLS}
          />
        </div>

        {/* Row 4: Optional Description (VI | EN) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={item.descriptionVi || ''}
            onChange={(e) => onChange(tierKey, item.id, { descriptionVi: e.target.value })}
            placeholder="Mô tả chi tiết VI (tuỳ chọn)..."
            aria-label="Mô tả chi tiết tiếng Việt"
            className={NOTE_CLS}
          />
          <input
            type="text"
            value={item.descriptionEn || ''}
            onChange={(e) => onChange(tierKey, item.id, { descriptionEn: e.target.value })}
            placeholder="Description EN (optional)..."
            aria-label="Description in English"
            className={NOTE_CLS}
          />
        </div>
      </div>
    );
  }
);

PrizeItemRow.displayName = 'PrizeItemRow';
