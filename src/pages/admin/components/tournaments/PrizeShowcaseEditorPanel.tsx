import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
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
    label: '1st Place',
    sub: 'Champion',
    badgeCls: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
    Icon: Trophy,
  },
  RUNNER_UP: {
    label: '2nd Place',
    sub: 'Runner-Up',
    badgeCls: 'bg-slate-400/15 border-slate-300/35 text-slate-200',
    Icon: Medal,
  },
  THIRD_PLACE: {
    label: '3rd Place',
    sub: 'Bronze',
    badgeCls: 'bg-orange-600/15 border-orange-500/40 text-orange-300',
    Icon: Medal,
  },
  INDIVIDUALS: {
    label: 'Individual',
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

  const handleTeamTierTitleChange = useCallback(
    (tierKey: PrizeShowcaseTeamKey, patch: { titleVi?: string; titleEn?: string }) => {
      setDraft((prev) => ({
        ...prev,
        teams: prev.teams.map((t) => (t.key !== tierKey ? t : { ...t, ...patch })),
      }));
      setDirty(true);
    },
    []
  );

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
      noteVi: '',
      noteEn: '',
      descriptionVi: '',
      descriptionEn: '',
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

  const handleAddIndividualAward = useCallback(() => {
    const newAward: PrizeShowcaseIndividualAward = {
      id: `CUSTOM_AWARD_${Date.now().toString(36).toUpperCase()}`,
      titleVi: '',
      titleEn: '',
      shortBadge: 'Special',
      shortBadgeVi: 'Đặc biệt',
      shortBadgeEn: 'Special',
      qty: 1,
      descriptionVi: '',
      descriptionEn: '',
      useCustomImage: false,
      customImageUrl: '',
    };
    setDraft((prev) => ({
      ...prev,
      individuals: [...prev.individuals, newAward],
    }));
    setDirty(true);
  }, []);

  const handleDeleteIndividualAward = useCallback((awardId: string) => {
    setDraft((prev) => ({
      ...prev,
      individuals: prev.individuals.filter((ind) => ind.id !== awardId),
    }));
    setDirty(true);
  }, []);

  const patchDefaultAward = (patch: Partial<PrizeShowcaseConfig['defaultIndividualAward']>) => {
    setDraft((prev) => ({ ...prev, defaultIndividualAward: { ...prev.defaultIndividualAward, ...patch } }));
    setDirty(true);
  };

  const handleResetDefaults = () => {
    setDraft((prev) => ({ ...createDefaultPrizeShowcase(), enabled: prev.enabled }));
    setDirty(true);
    notify('Default prize items restored. Click Save Changes to apply.');
  };

  const handleToggleEnabled = () => {
    setDraft((prev) => ({ ...prev, enabled: !prev.enabled }));
    setDirty(true);
  };

  const handleSave = async () => {
    if (saving || uploadingCount > 0) return;
    setSaving(true);
    try {
      await tournamentService.updateTournament(tournament.id, { prizeShowcase: draft });
      await onRefresh();
      setDirty(false);
      notify('Saved Prizes & Awards configuration.');
    } catch (err: any) {
      notify(err?.message || 'Failed to save Prizes & Awards.');
    } finally {
      setSaving(false);
    }
  };

  const isBusy = saving || uploadingCount > 0;
  const isEnabled = Boolean(draft.enabled);

  return (
    <div className="space-y-4 pb-20 sm:pb-6">
      {/* Header Card */}
      <div className="rounded-2xl bg-white/[0.03] backdrop-blur-md border border-white/10 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-black text-sm sm:text-base text-white">
                Edit Prizes &amp; Awards
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 leading-relaxed">
                Customize bilingual (VI/EN) names, quantities, notes, and images shown on the public{' '}
                <span className="text-amber-300 font-semibold">/prizes</span> tab.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={isEnabled}
              onClick={handleToggleEnabled}
              className={`h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                isEnabled
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/15 text-slate-300'
              }`}
            >
              {isEnabled ? <Eye className="w-3.5 h-3.5 text-emerald-300" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
              <span>Show Public Prizes Tab</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase ${
                  isEnabled ? 'bg-emerald-400/25 text-emerald-200' : 'bg-white/10 text-slate-400'
                }`}
              >
                {isEnabled ? 'Visible' : 'Hidden'}
              </span>
            </button>

            <a
              href={`/tournaments/${tournament.slug}/prizes`}
              target="_blank"
              rel="noreferrer"
              className="h-9 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-bold text-sky-300 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              View Prizes Tab
            </a>
          </div>
        </div>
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
            countLabel={`${tier.items.length} items`}
            isOpen={openSection === tier.key}
            onOpen={() => setOpenSection(tier.key)}
          >
            {/* Bilingual Tier Title (VI / EN) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pb-1">
              <input
                type="text"
                value={tier.titleVi}
                onChange={(e) => handleTeamTierTitleChange(tier.key, { titleVi: e.target.value })}
                placeholder="Tiêu đề hạng mục (VI)..."
                aria-label={`${SECTION_META[tier.key].label} title in Vietnamese`}
                className="h-9 w-full rounded-lg bg-white/[0.04] border border-white/10 px-2.5 text-xs font-bold text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
              />
              <input
                type="text"
                value={tier.titleEn}
                onChange={(e) => handleTeamTierTitleChange(tier.key, { titleEn: e.target.value })}
                placeholder="Tier title (EN)..."
                aria-label={`${SECTION_META[tier.key].label} title in English`}
                className="h-9 w-full rounded-lg bg-white/[0.04] border border-white/10 px-2.5 text-xs font-semibold text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
              />
            </div>

            {tier.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 py-5 text-center text-xs text-slate-400">
                No items configured for this tier yet.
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
              <span>Add Item</span>
            </button>
          </AccordionCard>
        ))}

        <AccordionCard
          sectionKey="INDIVIDUALS"
          countLabel={`${draft.individuals.length} awards`}
          isOpen={openSection === 'INDIVIDUALS'}
          onOpen={() => setOpenSection('INDIVIDUALS')}
        >
          {/* Highlighted Default Individual Award Card */}
          <div className="rounded-xl bg-gradient-to-br from-amber-500/10 via-orange-500/[0.06] to-transparent border border-amber-400/35 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-amber-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="text-xs font-black">Default Award Item (applies to individual awards)</span>
              </div>
              {draft.defaultIndividualAward.imageUrl && (
                <button
                  type="button"
                  onClick={() => patchDefaultAward({ imageUrl: '' })}
                  title="Remove default image"
                  className="h-7 px-2 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-[10px] font-bold text-slate-300 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <p className="text-[11px] text-slate-300/90 leading-relaxed">
              Fallback bilingual item name &amp; image used when an individual award leaves its description or custom image empty.
            </p>

            <div className="flex items-start gap-2.5">
              <PrizeThumbUpload
                imageUrl={draft.defaultIndividualAward.imageUrl}
                alt="Default individual award"
                title="Upload default image for individual awards"
                subFolder={`${tournament.slug || 'general'}/prizes/individual-default`}
                size="md"
                tone="amber"
                successMessage="Updated default image for individual awards."
                onUploaded={(url) => patchDefaultAward({ imageUrl: url })}
                onUploadingChange={handleUploadingChange}
                notify={notify}
              />
              <div className="flex-1 min-w-0 space-y-2">
                <input
                  type="text"
                  value={draft.defaultIndividualAward.nameVi}
                  onChange={(e) => patchDefaultAward({ nameVi: e.target.value })}
                  placeholder="Default award name (VI) — e.g. Bảng vinh danh in decal formex"
                  aria-label="Default award name in Vietnamese"
                  className="h-9 w-full rounded-lg bg-white/[0.05] border border-white/15 px-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                />
                <input
                  type="text"
                  value={draft.defaultIndividualAward.nameEn}
                  onChange={(e) => patchDefaultAward({ nameEn: e.target.value })}
                  placeholder="Default award name (EN) — e.g. Printed Formex Plaque"
                  aria-label="Default award name in English"
                  className="h-9 w-full rounded-lg bg-white/[0.05] border border-white/15 px-2.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {draft.individuals.map((award) => {
              const isCoreAward = ['MVP', 'BEST_OUTSIDE_HITTER', 'BEST_MIDDLE_BLOCKER', 'BEST_OPPOSITE_HITTER', 'BEST_SETTER', 'BEST_LIBERO'].includes(award.id);
              return (
                <PrizeIndividualRow
                  key={award.id}
                  award={award}
                  tournamentSlug={tournament.slug}
                  canDelete={!isCoreAward}
                  onChange={handleIndividualChange}
                  onDelete={handleDeleteIndividualAward}
                  onUploadingChange={handleUploadingChange}
                  notify={notify}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleAddIndividualAward}
            className="w-full h-9 rounded-xl bg-white/[0.04] hover:bg-orange-500/15 border border-dashed border-white/20 hover:border-orange-400/50 text-xs font-bold text-orange-300 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Individual Award</span>
          </button>
        </AccordionCard>
      </div>

      {/* Sticky Save Bar */}
      <div className="sticky bottom-3 z-30 rounded-2xl bg-[#0B0F17]/95 backdrop-blur-xl border border-white/15 shadow-[0_14px_40px_rgba(0,0,0,0.75)] p-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {uploadingCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 truncate">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>Uploading ({uploadingCount})...</span>
            </span>
          ) : dirty ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-orange-300 truncate">
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse shrink-0" />
              <span>Unsaved changes</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 truncate">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Synced</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleResetDefaults}
            title="Restore default prize items"
            className="h-9 px-2.5 sm:px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-slate-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Defaults</span>
          </button>

          <button
            type="button"
            disabled={isBusy || !dirty}
            onClick={() => void handleSave()}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 disabled:opacity-45 text-xs font-black text-white inline-flex items-center gap-1.5 shadow-lg cursor-pointer transition-all"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
