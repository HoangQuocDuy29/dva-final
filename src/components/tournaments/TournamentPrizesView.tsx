import React, { useMemo } from 'react';
import { Award, CircleDot, Crown, Flag, Gift, Medal, Sparkles, Trophy } from 'lucide-react';
import type {
  PrizeShowcaseIconHint,
  PrizeShowcaseItem,
  PrizeShowcaseTeamKey,
  PrizeShowcaseTeamTier,
  Tournament,
} from '../../types';
import { resolvePrizeShowcase } from '../../shared/prizeShowcase';
import { optimizeCloudinaryUrl } from '../../utils/cloudinary';
import { useTournamentLang } from './TournamentLangContext';

interface TournamentPrizesViewProps {
  tournament: Tournament;
}

const FALLBACK_ICONS: Record<PrizeShowcaseIconHint, React.ComponentType<{ className?: string }>> = {
  trophy: Trophy,
  medal: Medal,
  flag: Flag,
  ball: CircleDot,
  gift: Gift,
};

const TIER_STYLES: Record<
  PrizeShowcaseTeamKey,
  {
    rankTag: string;
    cardCls: string;
    glowCls: string;
    badgeCls: string;
    qtyCls: string;
    iconWrapCls: string;
    titleCls: string;
  }
> = {
  CHAMPION: {
    rankTag: '1ST',
    cardCls: 'border-amber-400/40 bg-gradient-to-br from-amber-500/[0.13] via-[#101624]/90 to-yellow-500/[0.04] shadow-[0_14px_45px_rgba(245,158,11,0.12)]',
    glowCls: 'from-amber-400/20 via-yellow-400/5 to-transparent',
    badgeCls: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
    qtyCls: 'bg-amber-400 text-[#0B0F19] ring-1 ring-black/15 shadow-[0_4px_14px_rgba(0,0,0,0.45)]',
    iconWrapCls: 'bg-amber-500/12 border-amber-400/25 text-amber-300',
    titleCls: 'text-amber-200',
  },
  RUNNER_UP: {
    rankTag: '2ND',
    cardCls: 'border-slate-300/30 bg-gradient-to-br from-slate-300/[0.10] via-[#101624]/90 to-slate-500/[0.03] shadow-[0_12px_36px_rgba(148,163,184,0.08)]',
    glowCls: 'from-slate-300/15 via-slate-400/5 to-transparent',
    badgeCls: 'bg-slate-300/15 border-slate-300/40 text-slate-100',
    qtyCls: 'bg-slate-200 text-[#0B0F19] ring-1 ring-black/15 shadow-[0_4px_14px_rgba(0,0,0,0.45)]',
    iconWrapCls: 'bg-slate-300/10 border-slate-300/25 text-slate-200',
    titleCls: 'text-slate-100',
  },
  THIRD_PLACE: {
    rankTag: '3RD',
    cardCls: 'border-orange-500/35 bg-gradient-to-br from-orange-600/[0.12] via-[#101624]/90 to-amber-800/[0.04] shadow-[0_12px_36px_rgba(234,88,12,0.10)]',
    glowCls: 'from-orange-500/15 via-amber-600/5 to-transparent',
    badgeCls: 'bg-orange-500/20 border-orange-400/45 text-orange-200',
    qtyCls: 'bg-orange-400 text-[#0B0F19] ring-1 ring-black/15 shadow-[0_4px_14px_rgba(0,0,0,0.45)]',
    iconWrapCls: 'bg-orange-500/12 border-orange-400/25 text-orange-300',
    titleCls: 'text-orange-200',
  },
};

const PrizeItemCard: React.FC<{
  item: PrizeShowcaseItem;
  tierKey: PrizeShowcaseTeamKey;
  lang: 'vi' | 'en';
}> = ({ item, tierKey, lang }) => {
  const style = TIER_STYLES[tierKey];
  const FallbackIcon = FALLBACK_ICONS[item.iconHint || 'gift'] || Gift;
  const label = lang === 'vi'
    ? item.nameVi?.trim() || item.nameEn?.trim() || 'Hiện vật'
    : item.nameEn?.trim() || item.nameVi?.trim() || 'Prize Item';
  const note = lang === 'vi'
    ? item.noteVi?.trim() || item.noteEn?.trim() || ''
    : item.noteEn?.trim() || item.noteVi?.trim() || '';
  const description = lang === 'vi'
    ? item.descriptionVi?.trim() || item.descriptionEn?.trim() || ''
    : item.descriptionEn?.trim() || item.descriptionVi?.trim() || '';

  return (
    <div className="group relative rounded-2xl overflow-hidden bg-white/[0.04] hover:bg-white/[0.06] border border-white/10 flex flex-col transition-colors">
      <span className={`absolute top-2 right-2 z-10 px-2 py-0.5 rounded-full text-[11px] font-mono font-black tabular-nums leading-tight ${style.qtyCls}`}>
        ×{item.qty}
      </span>

      <div className="relative w-full aspect-[4/3] overflow-hidden bg-[#0B0F19]/80 border-b border-white/[0.08] flex items-center justify-center">
        {item.imageUrl ? (
          <>
            <img
              src={optimizeCloudinaryUrl(item.imageUrl, 'card')}
              alt={label}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
            />
            <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10" aria-hidden="true" />
          </>
        ) : (
          <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center ${style.iconWrapCls}`}>
            <FallbackIcon className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
        )}
      </div>

      <div className="text-center px-2.5 py-2.5 sm:px-3 sm:py-3 space-y-0.5">
        <p className="text-xs sm:text-[13px] font-bold text-white leading-snug line-clamp-2">{label}</p>
        {note && <p className="text-[11px] font-medium text-amber-300/85 leading-tight line-clamp-1">{note}</p>}
        {description && <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">{description}</p>}
      </div>
    </div>
  );
};

const TeamTierSection: React.FC<{
  tier: PrizeShowcaseTeamTier;
  lang: 'vi' | 'en';
  tr: (vi: string, en: string) => string;
  featured?: boolean;
}> = ({ tier, lang, tr, featured = false }) => {
  const style = TIER_STYLES[tier.key];
  const HeaderIcon = featured ? Crown : Medal;

  return (
    <section
      className={`relative overflow-hidden rounded-2xl sm:rounded-3xl border space-y-4 ${
        featured ? 'p-4 sm:p-6' : 'p-4 sm:p-5'
      } ${style.cardCls}`}
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b ${featured ? 'h-28' : 'h-24'} ${style.glowCls}`}
        aria-hidden="true"
      />
      <div className="relative flex flex-wrap items-center justify-between gap-2.5">
        <div className={`flex items-center ${featured ? 'gap-3' : 'gap-2.5'}`}>
          <div
            className={`border flex items-center justify-center shrink-0 ${
              featured
                ? 'w-11 h-11 rounded-2xl shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                : 'w-10 h-10 rounded-xl'
            } ${style.badgeCls}`}
          >
            <HeaderIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${style.badgeCls}`}>
                {style.rankTag}
              </span>
              {featured && (
                <span className="text-[11px] font-semibold text-amber-300/80 uppercase tracking-wider">
                  {tr('Giải Tập thể', 'Team Award')}
                </span>
              )}
            </div>
            <h3 className={`font-heading font-black mt-0.5 ${featured ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'} ${style.titleCls}`}>
              {lang === 'vi' ? tier.titleVi : tier.titleEn}
            </h3>
          </div>
        </div>

        <span
          className={`rounded-full bg-white/[0.06] border text-[11px] shrink-0 ${
            featured
              ? 'px-3 py-1 border-amber-400/30 font-bold text-amber-200'
              : 'px-2.5 py-0.5 border-white/10 font-semibold text-slate-300'
          }`}
        >
          {tier.items.length} {featured ? tr('hạng mục hiện vật', 'award items') : tr('vật phẩm', 'items')}
        </span>
      </div>

      <div className={`relative grid grid-cols-2 gap-2.5 ${featured ? 'sm:grid-cols-4 sm:gap-3.5' : 'sm:gap-3'}`}>
        {tier.items.map((item) => (
          <PrizeItemCard key={item.id} item={item} tierKey={tier.key} lang={lang} />
        ))}
      </div>
    </section>
  );
};

export const TournamentPrizesView: React.FC<TournamentPrizesViewProps> = ({ tournament }) => {
  const { lang, tr } = useTournamentLang();
  const showcase = useMemo(() => resolvePrizeShowcase(tournament.prizeShowcase), [tournament.prizeShowcase]);

  const championTier = showcase.teams.find((t) => t.key === 'CHAMPION');
  const secondaryTiers = showcase.teams.filter((t) => t.key === 'RUNNER_UP' || t.key === 'THIRD_PLACE');
  const defaultAwardName = lang === 'vi'
    ? showcase.defaultIndividualAward.nameVi?.trim() || showcase.defaultIndividualAward.nameEn?.trim() || 'Cờ lưu niệm'
    : showcase.defaultIndividualAward.nameEn?.trim() || showcase.defaultIndividualAward.nameVi?.trim() || 'Commemorative Pennant';

  return (
    <div className="space-y-5 sm:space-y-7">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white/[0.03] backdrop-blur-md border border-white/10 p-4 sm:p-6">
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl" aria-hidden="true" />
        <div className="relative space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{tr('Cơ cấu Giải thưởng & Hiện vật', 'Prizes & Trophy Showcase')}</span>
          </div>
          <h2 className="font-heading font-black text-xl sm:text-2xl text-white">
            {tr('Hệ thống Giải thưởng Chính thức', 'Official Tournament Prizes')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
            {tr(
              'Vinh danh các tập thể xuất sắc nhất và đội hình cá nhân tiêu biểu của giải đấu.',
              'Celebrating the top podium teams and standout individual performers of the tournament.'
            )}
          </p>
        </div>
      </section>

      {championTier && <TeamTierSection tier={championTier} lang={lang} tr={tr} featured />}

      {secondaryTiers.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
          {secondaryTiers.map((tier) => (
            <TeamTierSection key={tier.key} tier={tier} lang={lang} tr={tr} />
          ))}
        </div>
      )}

      {/* Individual Awards (2 cols mobile / 3 cols desktop) */}
      <section
        aria-label={tr('Giải Cá Nhân', 'Individual Awards')}
        className="rounded-2xl sm:rounded-3xl bg-white/[0.03] backdrop-blur-md border border-white/10 p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-black text-base sm:text-xl text-white">
                {tr('Giải Cá Nhân Xuất Sắc', 'Individual Awards')}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-400">
                {tr(
                  `${showcase.individuals.length} danh hiệu cá nhân tiêu biểu toàn giải`,
                  `${showcase.individuals.length} standout individual tournament honors`
                )}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[11px] font-bold text-amber-200 self-start sm:self-auto">
            <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate max-w-[240px] sm:max-w-none">{defaultAwardName}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3.5">
          {showcase.individuals.map((ind) => {
            const isMvp = ind.id === 'MVP';
            const resolvedImg = ind.useCustomImage && ind.customImageUrl
              ? ind.customImageUrl
              : showcase.defaultIndividualAward.imageUrl || '';
            const title = lang === 'vi'
              ? ind.titleVi?.trim() || ind.titleEn?.trim() || ind.id
              : ind.titleEn?.trim() || ind.titleVi?.trim() || ind.id;
            const badge = lang === 'vi'
              ? ind.shortBadgeVi?.trim() || ind.shortBadgeEn?.trim() || ind.shortBadge || ind.id
              : ind.shortBadgeEn?.trim() || ind.shortBadgeVi?.trim() || ind.shortBadge || ind.id;
            const customDesc = lang === 'vi'
              ? ind.descriptionVi?.trim() || ind.descriptionEn?.trim() || ''
              : ind.descriptionEn?.trim() || ind.descriptionVi?.trim() || '';
            const subtitle = customDesc || defaultAwardName;
            const qty = typeof ind.qty === 'number' && Number.isFinite(ind.qty) ? ind.qty : 1;

            return (
              <div
                key={ind.id}
                className={`group relative rounded-2xl border p-2.5 sm:p-3.5 flex flex-col gap-2.5 transition-colors ${
                  isMvp
                    ? 'bg-gradient-to-br from-amber-500/[0.12] via-white/[0.03] to-orange-500/[0.05] border-amber-400/40'
                    : 'bg-white/[0.03] hover:bg-white/[0.05] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                      isMvp
                        ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                        : 'bg-orange-500/15 border-orange-500/30 text-orange-300'
                    }`}
                  >
                    {badge}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-white/[0.07] text-[10px] font-mono font-bold text-slate-300 tabular-nums">
                    ×{qty}
                  </span>
                </div>

                <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#0B0F19]/80 border border-white/[0.08] flex items-center justify-center">
                  {resolvedImg ? (
                    <>
                      <img
                        src={optimizeCloudinaryUrl(resolvedImg, 'card')}
                        alt={`${title} — ${subtitle}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-black/10" aria-hidden="true" />
                    </>
                  ) : (
                    <div
                      className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl border flex items-center justify-center ${
                        isMvp
                          ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                          : 'bg-sky-500/10 border-sky-400/25 text-sky-300'
                      }`}
                    >
                      {isMvp ? <Trophy className="w-5 h-5 sm:w-6 sm:h-6" /> : <Flag className="w-5 h-5 sm:w-6 sm:h-6" />}
                    </div>
                  )}
                </div>

                <div className="space-y-0.5 text-center px-0.5">
                  <h4 className="text-xs sm:text-[13px] font-black text-white leading-snug line-clamp-2">{title}</h4>
                  <p className="text-[11px] text-slate-400 line-clamp-2">{subtitle}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
