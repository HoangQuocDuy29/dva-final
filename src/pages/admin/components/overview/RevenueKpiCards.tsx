import React, { useState } from 'react';
import {
  Wallet,
  CreditCard,
  Dumbbell,
  ShoppingBag,
  Users,
  Clock,
  Info,
  Ticket,
  UserCheck,
  ChevronDown,
} from 'lucide-react';
import { useAdminDashboard } from '../../context/AdminDashboardContext';
import { useAdminMetrics } from '../../hooks/useAdminMetrics';
import { AnimatedNumber } from '../../../../components/ui/Reveal';

const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')} đ`;

interface RevenueKpiCardsProps {
  onJumpToGuestSessions?: () => void;
}

/** Overview top KPI grid: balanced 2x4 grid covering 5 cashflow streams + club ops. */
export const RevenueKpiCards: React.FC<RevenueKpiCardsProps> = ({ onJumpToGuestSessions }) => {
  const {
    isSuperAdmin,
    setActiveModule,
  } = useAdminDashboard();
  const {
    verifiedClubRevenue,
    totalClubRevenue,
    courtRevenue,
    trainingRevenue,
    storeRevenue,
    guestSessionRevenue,
    tryoutRevenue,
    tournamentRevenue,
    paidBookingsCount,
    paidStoreOrdersCount,
    paidGuestSessionsCount,
    approvedTryoutsCount,
    paidTryoutsCount,
    confirmedTrainingCount,
    pendingBookingsCount,
    pendingTrainingCount,
    pendingApplicationsCount,
    pendingStoreOrdersCount,
    pendingGuestSessionsCount,
    pendingTournamentFeesCount,
    playersCount,
    activePlayersCount,
  } = useAdminMetrics();

  const [includeEstTuition, setIncludeEstTuition] = useState(false);
  const [isKpiGridOpen, setIsKpiGridOpen] = useState(false);

  const activeAthletesCount = activePlayersCount;
  const totalPendingApprovals =
    pendingBookingsCount +
    pendingStoreOrdersCount +
    pendingGuestSessionsCount +
    pendingTrainingCount +
    pendingApplicationsCount +
    pendingTournamentFeesCount;

  const displayedTotal = includeEstTuition ? totalClubRevenue : verifiedClubRevenue;

  return (
    <section>
      <button
        type="button"
        aria-expanded={isKpiGridOpen}
        aria-controls="revenue-kpi-accordion"
        onClick={() => setIsKpiGridOpen((v) => !v)}
        className="group/kpi flex flex-wrap items-center gap-2.5 text-left cursor-pointer"
      >
        <span className="w-6 h-6 rounded-full bg-white/[0.06] group-hover/kpi:bg-white/[0.12] border border-white/[0.12] flex items-center justify-center shrink-0 transition-colors">
          <ChevronDown className={`w-3.5 h-3.5 text-slate-300 group-hover/kpi:text-white transition-transform duration-300 ${isKpiGridOpen ? 'rotate-180' : ''}`} />
        </span>
        <h2 className="font-heading font-black text-base text-white tracking-tight">Tổng Quan Doanh Thu &amp; Chỉ Số</h2>
        <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono font-bold text-slate-300 shrink-0">8 chỉ số</span>
        {!isKpiGridOpen && (
          <span className="px-2.5 py-0.5 rounded-full bg-orange-500/15 border border-orange-500/30 text-[11px] font-mono font-bold text-orange-300 tabular-nums shrink-0">{formatVnd(displayedTotal)}</span>
        )}
      </button>

      <div id="revenue-kpi-accordion" aria-hidden={!isKpiGridOpen} className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out ${isKpiGridOpen ? 'grid-rows-[1fr] opacity-100 mt-4' : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'}`}>
        <div className="overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-5">
      {/* Row 1, Card 1: Total Revenue — Hero card with Verified Cash vs Include Est. Tuition toggle */}
      <div className="relative overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-[#8B0000] via-[#7A1A0A] to-[#F97316] shadow-lg shadow-orange-950/30 flex flex-col justify-between">
        <div className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-white/10" aria-hidden="true" />
        <div className="relative flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-white/90 flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-white/90" />
            <span>Total Revenue</span>
          </span>
          <button
            type="button"
            onClick={() => setIncludeEstTuition((v) => !v)}
            className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-black/30 hover:bg-black/45 text-white border border-white/25 transition-colors cursor-pointer shrink-0"
            title="Switch between Verified Bank Cashflow and Combined Total including Estimated Training Tuition"
          >
            {includeEstTuition ? 'Include Est. Tuition' : 'Verified Cash Only'}
          </button>
        </div>

        <div className="relative mt-2 font-mono font-black text-xl text-white tabular-nums">
          <AnimatedNumber value={displayedTotal} active={isKpiGridOpen} format={formatVnd} />
        </div>

        <div className="relative text-[10px] text-white/85 mt-1.5 space-y-0.5">
          {includeEstTuition ? (
            <span className="block truncate" title={`Verified Cash: ${formatVnd(verifiedClubRevenue)} + Est. Tuition: ${formatVnd(trainingRevenue)}`}>
              Verified: {formatVnd(verifiedClubRevenue)} + Est. Tuition: {formatVnd(trainingRevenue)}
            </span>
          ) : (
            <span
              className="block truncate"
              title={`Bookings + Shop + Guest + Tryout + Tournaments (${formatVnd(tournamentRevenue)}) | Est. Tuition: ${formatVnd(trainingRevenue)}`}
            >
              Bookings + Shop + Guest + Tryout{tournamentRevenue > 0 ? ` + Tour (${formatVnd(tournamentRevenue)})` : ''}
            </span>
          )}
        </div>
      </div>

      {/* Row 1, Card 2: Booking Revenue */}
      <KpiCard
        icon={CreditCard}
        label="Booking Revenue"
        value={<AnimatedNumber value={courtRevenue} active={isKpiGridOpen} format={formatVnd} />}
        note={`${paidBookingsCount} verified sessions (PAID)`}
        accent="text-[#F97316]"
        bar="bg-[#F97316]"
        onClick={isSuperAdmin ? () => setActiveModule('BOOKINGS') : undefined}
      />

      {/* Row 1, Card 3: Shop Revenue */}
      <KpiCard
        icon={ShoppingBag}
        label="Shop Revenue"
        badge="Live"
        value={<AnimatedNumber value={storeRevenue} active={isKpiGridOpen} format={formatVnd} />}
        note={`${paidStoreOrdersCount} verified store orders`}
        accent="text-[#FACC15]"
        bar="bg-[#FACC15]"
        onClick={isSuperAdmin ? () => setActiveModule('STORE') : undefined}
      />

      {/* Row 1, Card 4: Est. Training Tuition */}
      <KpiCard
        icon={Dumbbell}
        label="Est. Training Tuition"
        badge="Est."
        badgeTone="sky"
        value={<AnimatedNumber value={trainingRevenue} active={isKpiGridOpen} format={formatVnd} />}
        note={`${confirmedTrainingCount} confirmed enrollments`}
        accent="text-[#38BDF8]"
        bar="bg-[#38BDF8]"
        hint="Estimated as current course price × each CONFIRMED registration (not included in Verified Cash Only)."
        onClick={isSuperAdmin ? () => setActiveModule('TRAINING') : undefined}
      />

      {/* Row 2, Card 5: Guest Sessions */}
      <KpiCard
        icon={Ticket}
        label="Guest Sessions"
        value={<AnimatedNumber value={guestSessionRevenue} active={isKpiGridOpen} format={formatVnd} />}
        note={`${paidGuestSessionsCount} paid · ${pendingGuestSessionsCount} pending`}
        accent="text-[#A855F7]"
        bar="bg-[#A855F7]"
        hint="Verified drop-in & scrimmage guest passes marked as PAID."
        onClick={isSuperAdmin ? onJumpToGuestSessions : undefined}
      />

      {/* Row 2, Card 6: Tryout Fees */}
      <KpiCard
        icon={UserCheck}
        label="Tryout Fees"
        value={<AnimatedNumber value={tryoutRevenue} active={isKpiGridOpen} format={formatVnd} />}
        note={`${paidTryoutsCount} paid · ${approvedTryoutsCount} approved`}
        accent="text-[#10B981]"
        bar="bg-[#10B981]"
        hint="Try-out & club entry fees recorded from PAID or APPROVED applications (default 100,000 đ, adjustable for waived athletes)."
        onClick={() => setActiveModule('APPLICATIONS')}
      />

      {/* Row 2, Card 7: Active Athletes */}
      <KpiCard
        icon={Users}
        label="Active Athletes"
        value={<><AnimatedNumber value={activeAthletesCount} active={isKpiGridOpen} /> / <AnimatedNumber value={playersCount} active={isKpiGridOpen} /></>}
        note="Published on public roster"
        accent="text-emerald-400"
        bar="bg-emerald-400"
        onClick={isSuperAdmin ? () => setActiveModule('PLAYERS') : undefined}
      />

      {/* Row 2, Card 8: Pending Approvals */}
      <KpiCard
        icon={Clock}
        label="Pending Approvals"
        value={<AnimatedNumber value={totalPendingApprovals} active={isKpiGridOpen} suffix=" Items" />}
        note={`${pendingBookingsCount} bookings · ${pendingStoreOrdersCount} shop · ${pendingGuestSessionsCount} guest · ${pendingTournamentFeesCount} tour · ${pendingTrainingCount} trainees · ${pendingApplicationsCount} tryouts`}
        accent="text-amber-400"
        bar="bg-amber-400"
        onClick={() => {
          if (!isSuperAdmin) {
            setActiveModule('APPLICATIONS');
            return;
          }
          if (pendingBookingsCount > 0) setActiveModule('BOOKINGS');
          else if (pendingStoreOrdersCount > 0) setActiveModule('STORE');
          else if (pendingTournamentFeesCount > 0) setActiveModule('TOURNAMENTS');
          else if (pendingGuestSessionsCount > 0 && onJumpToGuestSessions) onJumpToGuestSessions();
          else if (pendingTrainingCount > 0) setActiveModule('TRAINING');
          else setActiveModule('APPLICATIONS');
        }}
      />
          </div>
        </div>
      </div>
    </section>
  );
};

interface KpiCardProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  badge?: string;
  badgeTone?: 'yellow' | 'sky';
  value: React.ReactNode;
  note: string;
  accent: string;
  bar: string;
  hint?: string;
  onClick?: () => void;
}

const KpiCard: React.FC<KpiCardProps> = ({
  icon: Icon,
  label,
  badge,
  badgeTone = 'yellow',
  value,
  note,
  accent,
  bar,
  hint,
  onClick,
}) => (
  <div
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={
      onClick
        ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClick();
            }
          }
        : undefined
    }
    className={`relative overflow-hidden rounded-3xl p-5 bg-white/[0.04] border border-white/10 transition-all shadow-lg shadow-black/20 ${
      onClick ? 'hover:bg-white/[0.07] hover:border-white/20 cursor-pointer' : ''
    }`}
  >
    <span className={`absolute left-0 top-5 bottom-5 w-1 rounded-r ${bar}`} aria-hidden="true" />
    <div className="flex items-center justify-between gap-1">
      <span className="text-xs font-semibold text-slate-400 flex items-center gap-1 truncate">
        <span className="truncate">{label}</span>
        {hint && (
          <span title={hint} aria-label={hint} className="inline-flex cursor-help shrink-0">
            <Info className="w-3 h-3 text-slate-500" />
          </span>
        )}
      </span>
      {badge ? (
        <span
          className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wide border shrink-0 ${
            badgeTone === 'sky'
              ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40'
              : 'bg-[#FACC15]/15 text-[#FACC15] border-[#FACC15]/40'
          }`}
        >
          {badge}
        </span>
      ) : (
        <Icon className="w-4 h-4 text-slate-500 shrink-0" />
      )}
    </div>
    <div className={`mt-2 font-mono font-black text-xl tabular-nums ${accent}`}>{value}</div>
    <span className="text-[10px] text-slate-500 block mt-1 truncate" title={note}>
      {note}
    </span>
  </div>
);
