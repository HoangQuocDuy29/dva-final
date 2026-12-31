import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  Gift,
  Loader2,
  Medal,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type {
  PrizeShowcaseConfig,
  PrizeShowcaseIndividualAward,
  PrizeShowcaseItem,
  PrizeShowcaseTeamKey,
  Tournament,
} from '../../../../types';
import { createDefaultPrizeShowcase, resolvePrizeShowcase } from '../../../../shared/prizeShowcase';
import { tournamentService } from '../../../../services/api';
import { PrizeItemRow } from './PrizeItemRow';
import { PrizeIndividualRow } from './PrizeIndividualRow';
import { PrizeThumbUpload } from './PrizeThumbUpload';

type AccordionSectionKey = PrizeShowcaseTeamKey | 'INDIVIDUALS';

interface PrizeShowcaseEditorPanelProps {
  tournament: Tournament;
  onRefresh: () => Promise<void>;
  notify: (msg: string, durationMs?: number) => void;
}

const SECTION_META: Record<
  AccordionSectionKey,
  { label: string; sub: string; badgeCls: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  CHAMPION: {
    label: 'Hạng Nhất',
    sub: 'Champion',
    badgeCls: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
    Icon: Trophy,
  },
  RUNNER_UP: {
    label: 'Hạng Nhì',
    sub: 'Runner-Up',
    badgeCls: 'bg-slate-400/15 border-slate-300/35 text-slate-200',
    Icon: Medal,
  },
  THIRD_PLACE: {
    label: 'Hạng Ba',
    sub: '3rd Place',
    badgeCls: 'bg-orange-600/15 border-orange-500/40 text-orange-300',
    Icon: Medal,
  },
  INDIVIDUALS: {
    label: 'Cá Nhân',
    sub: 'Individual Awards',
    badgeCls: 'bg-sky-500/15 border-sky-400/35 text-sky-300',
    Icon: Award,
  },
};

const AccordionCard: React.FC<{
  sectionKey: AccordionSectionKey;
  countLabel: string;
  isOpen: boolean;
  onOpen: () => void;
  children: React.ReactNode;
}> = ({ sectionKey, countLabel, isOpen, onOpen, children }) => {
  const { label, sub, badgeCls, Icon } = SECTION_META[sectionKey];
  return (
    <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/10 overflow-hidden">
      <button
        type="button"
        onClick={onOpen}
        aria-expanded={isOpen}
        className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${badgeCls}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs sm:text-sm font-black text-white">{label}</span>
            <span className="text-[11px] text-slate-400 font-semibold truncate">{sub}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono text-slate-300">
            {countLabel}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-orange-400' : ''
            }`}
          />
        </div>
      </button>
      {isOpen && <div className="px-3 pb-3 pt-2 border-t border-white/[0.07] space-y-2.5">{children}</div>}
    </div>
  );
};

export const PrizeShowcaseEditorPanel: React.FC<PrizeShowcaseEditorPanelProps> = ({
  tournament,
  onRefresh,
  notify,
}) => {
  const [draft, setDraft] = useState<PrizeShowcaseConfig>(() => resolvePrizeShowcase(tournament.prizeShowcase));
  const [openSection, setOpenSection] = useState<AccordionSectionKey>('CHAMPION');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);

  useEffect(() => {
    setDraft(resolvePrizeShowcase(tournament.prizeShowcase));
    setDirty(false);
  }, [tournament.id, tournament.prizeShowcase]);

  const handleUploadingChange = useCallback((delta: number) => {
    setUploadingCount((c) => Math.max(0, c + delta));
  }, []);

  const handleTeamItemChange = useCallback(
    (tierKey: PrizeShowcaseTeamKey, itemId: string, patch: Partial<PrizeShowcaseItem>) => {
      setDraft((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.key !== tierKey ? t : { ...t, items: t.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)) }
        ),
      }));
      setDirty(true);
    },
    []
  );

  const handleTeamItemDelete = useCallback((tierKey: PrizeShowcaseTeamKey, itemId: string) => {
    setDraft((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => (t.key !== tierKey ? t : { ...t, items: t.items.filter((it) => it.id !== itemId) })),
    }));
    setDirty(true);
  }, []);

  const handleAddTeamItem = useCallback((tierKey: PrizeShowcaseTeamKey) => {
    const newItem: PrizeShowcaseItem = {
      id: `prize-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      nameVi: '',
      nameEn: '',
      qty: 1,
      imageUrl: '',
      iconHint: 'gift',
    };
    setDraft((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => (t.key !== tierKey ? t : { ...t, items: [...t.items, newItem] })),
    }));
    setDirty(true);
  }, []);

  const handleIndividualChange = useCallback((awardId: string, patch: Partial<PrizeShowcaseIndividualAward>) => {
    setDraft((prev) => ({
      ...prev,
      individuals: prev.individuals.map((ind) => (ind.id === awardId ? { ...ind, ...patch } : ind)),
    }));
    setDirty(true);
  }, []);

  const patchDefaultAward = (patch: Partial<PrizeShowcaseConfig['defaultIndividualAward']>) => {
    setDraft((prev) => ({ ...prev, defaultIndividualAward: { ...prev.defaultIndividualAward, ...patch } }));
    setDirty(true);
  };

  const handleResetDefaults = () => {
    setDraft(createDefaultPrizeShowcase());
    setDirty(true);
    notify('Đã nạp lại cấu trúc hiện vật mặc định (bấm Lưu thay đổi để áp dụng).');
  };

  const handleSave = async () => {
    if (saving || uploadingCount > 0) return;
    setSaving(true);
    try {
      await tournamentService.updateTournament(tournament.id, { prizeShowcase: draft });
      await onRefresh();
      setDirty(false);
      notify('Đã lưu cơ cấu Giải thưởng & Hiện vật thành công!');
    } catch (err: any) {
      notify(err?.message || 'Lưu giải thưởng thất bại.');
    } finally {
      setSaving(false);
    }
  };

  const isBusy = saving || uploadingCount > 0;

  return (
    <div className="space-y-4 pb-20 sm:pb-6">
      {/* Header Card */}
      <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
            <Gift className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-heading font-black text-sm sm:text-base text-white">
              Chỉnh sửa Giải thưởng &amp; Hiện vật
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 leading-relaxed">
              Tuỳ chỉnh tên (VI/EN), số lượng và ảnh từng vật phẩm hiển thị trên tab công khai{' '}
              <span className="text-amber-300 font-semibold">/prizes</span>.
            </p>
          </div>
        </div>
        <a
          href={`/tournaments/${tournament.slug}/prizes`}
          target="_blank"
          rel="noreferrer"
          className="h-9 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-bold text-sky-300 inline-flex items-center justify-center gap-1.5 shrink-0 self-start sm:self-auto transition-colors"
        >
          Xem tab Giải thưởng
        </a>
      </div>

      {/* Quick Pill Jump Bar */}
      <div className="grid grid-cols-4 gap-1.5">
        {(['CHAMPION', 'RUNNER_UP', 'THIRD_PLACE', 'INDIVIDUALS'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setOpenSection(key)}
            className={`h-9 px-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors truncate cursor-pointer ${
              openSection === key
                ? 'bg-gradient-to-r from-red-600/90 to-orange-500/90 border-orange-300/35 text-white shadow'
                : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07] hover:text-white'
            }`}
          >
            {SECTION_META[key].label}
          </button>
        ))}
      </div>

      {/* Accordion Sections */}
      <div className="space-y-2.5">
        {draft.teams.map((tier) => (
          <AccordionCard
            key={tier.key}
            sectionKey={tier.key}
            countLabel={`${tier.items.length} vật phẩm`}
            isOpen={openSection === tier.key}
            onOpen={() => setOpenSection(tier.key)}
          >
            {tier.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 py-5 text-center text-xs text-slate-400">
                Chưa có vật phẩm nào cho hạng này.
              </div>
            ) : (
              <div className="space-y-2">
                {tier.items.map((item) => (
                  <PrizeItemRow
                    key={item.id}
                    tierKey={tier.key}
                    item={item}
                    tournamentSlug={tournament.slug}
                    onChange={handleTeamItemChange}
                    onDelete={handleTeamItemDelete}
                    onUploadingChange={handleUploadingChange}
                    notify={notify}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => handleAddTeamItem(tier.key)}
              className="w-full h-9 rounded-xl bg-white/[0.04] hover:bg-orange-500/15 border border-dashed border-white/20 hover:border-orange-400/50 text-xs font-bold text-orange-300 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Thêm vật phẩm</span>
            </button>
          </AccordionCard>
        ))}

        <AccordionCard
          sectionKey="INDIVIDUALS"
          countLabel={`${draft.individuals.length} danh hiệu`}
          isOpen={openSection === 'INDIVIDUALS'}
          onOpen={() => setOpenSection('INDIVIDUALS')}
        >
          {/* Highlighted Default Individual Award Card */}
          <div className="rounded-xl bg-gradient-to-br from-amber-500/10 via-orange-500/[0.06] to-transparent border border-amber-400/35 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-amber-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="text-xs font-black">Vật phẩm mặc định (áp dụng cả 6 giải)</span>
              </div>
              {draft.defaultIndividualAward.imageUrl && (
                <button
                  type="button"
                  onClick={() => patchDefaultAward({ imageUrl: '' })}
                  title="Xoá ảnh mặc định"
                  className="h-7 px-2 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-[10px] font-bold text-slate-300 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>Xoá ảnh</span>
                </button>
              )}
            </div>

            <p className="text-[11px] text-slate-300/90 leading-relaxed">
              Đổi tên hoặc tải 1 ảnh mới tại đây để đồng bộ ngay cho cả 6 danh hiệu cá nhân bên dưới.
            </p>

            <div className="flex items-start gap-2.5">
              <PrizeThumbUpload
                imageUrl={draft.defaultIndividualAward.imageUrl}
                alt="Default individual award"
                title="Tải ảnh mặc định cho 6 giải cá nhân"
                subFolder={`${tournament.slug || 'general'}/prizes/individual-default`}
                size="md"
                tone="amber"
                successMessage="Đã cập nhật ảnh mặc định cho cả 6 giải cá nhân."
                onUploaded={(url) => patchDefaultAward({ imageUrl: url })}
                onUploadingChange={handleUploadingChange}
                notify={notify}
              />
              <div className="flex-1 min-w-0 space-y-2">
                <input
                  type="text"
                  value={draft.defaultIndividualAward.nameVi}
                  onChange={(e) => patchDefaultAward({ nameVi: e.target.value })}
                  placeholder="Tên vật phẩm mặc định (VI) — VD: Bảng vinh danh in decal formex"
                  aria-label="Tên vật phẩm mặc định tiếng Việt"
                  className="h-9 w-full rounded-lg bg-white/[0.05] border border-white/15 px-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                />
                <input
                  type="text"
                  value={draft.defaultIndividualAward.nameEn}
                  onChange={(e) => patchDefaultAward({ nameEn: e.target.value })}
                  placeholder="Default award item (EN) — e.g. Printed Formex Plaque"
                  aria-label="Default award item in English"
                  className="h-9 w-full rounded-lg bg-white/[0.05] border border-white/15 px-2.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {draft.individuals.map((award) => (
              <PrizeIndividualRow
                key={award.id}
                award={award}
                tournamentSlug={tournament.slug}
                onChange={handleIndividualChange}
                onUploadingChange={handleUploadingChange}
                notify={notify}
              />
            ))}
          </div>
        </AccordionCard>
      </div>

      {/* Sticky Save Bar */}
      <div className="sticky bottom-3 z-30 rounded-2xl bg-[#0B0F17]/95 backdrop-blur-xl border border-white/15 shadow-[0_14px_40px_rgba(0,0,0,0.75)] p-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {uploadingCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 truncate">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>Đang tải ảnh lên ({uploadingCount})...</span>
            </span>
          ) : dirty ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-orange-300 truncate">
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse shrink-0" />
              <span>Có thay đổi chưa lưu</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 truncate">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Đã đồng bộ</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleResetDefaults}
            title="Khôi phục bộ hiện vật mặc định"
            className="h-9 px-2.5 sm:px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-slate-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mặc định</span>
          </button>

          <button
            type="button"
            disabled={isBusy || !dirty}
            onClick={() => void handleSave()}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 disabled:opacity-45 text-xs font-black text-white inline-flex items-center gap-1.5 shadow-lg cursor-pointer transition-all"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
