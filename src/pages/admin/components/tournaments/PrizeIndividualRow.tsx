import React from 'react';
import { X } from 'lucide-react';
import type { PrizeShowcaseIndividualAward } from '../../../../types';
import { PrizeThumbUpload } from './PrizeThumbUpload';

export interface PrizeIndividualRowProps {
  award: PrizeShowcaseIndividualAward;
  tournamentSlug: string;
  onChange: (awardId: string, patch: Partial<PrizeShowcaseIndividualAward>) => void;
  onUploadingChange: (delta: number) => void;
  notify: (msg: string, durationMs?: number) => void;
}

export const PrizeIndividualRow = React.memo<PrizeIndividualRowProps>(
  ({ award, tournamentSlug, onChange, onUploadingChange, notify }) => {
    const isCustom = Boolean(award.useCustomImage);

    return (
      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="px-1.5 py-0.5 rounded bg-orange-500/15 border border-orange-500/30 text-[10px] font-black text-orange-300 shrink-0">
                {award.shortBadge || award.id}
              </span>
              <span className="text-xs font-bold text-white truncate">{award.titleVi}</span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">{award.titleEn}</p>
          </div>

          <button
            type="button"
            onClick={() => onChange(award.id, { useCustomImage: !isCustom })}
            aria-pressed={isCustom}
            className={`h-9 px-2.5 rounded-lg text-[11px] font-bold border shrink-0 transition-colors cursor-pointer ${
              isCustom
                ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            {isCustom ? 'Custom Image' : 'Override Image'}
          </button>
        </div>

        {isCustom && (
          <div className="flex items-center gap-2.5 pt-1.5 border-t border-white/[0.08]">
            <PrizeThumbUpload
              imageUrl={award.customImageUrl}
              alt={award.titleEn || award.titleVi}
              title={`Upload custom image for ${award.shortBadge || award.titleEn}`}
              subFolder={`${tournamentSlug || 'general'}/prizes/individual`}
              tone="sky"
              successMessage={`Updated custom image for ${award.shortBadge || award.titleEn}.`}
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
