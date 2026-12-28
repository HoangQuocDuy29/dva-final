import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Link2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  PlayerGender,
  PublicCheckInSquadOption,
  SkillRank,
  Tournament,
  TournamentCheckInPublicResponse,
  TournamentCheckInSubmitResponse,
  VolleyballPosition,
  countryCodeToFlagEmoji,
  resolvePlayerSquads,
} from '../../types';
import { TermsConsentCheckbox } from '../TermsConsentCheckbox';
import { withCurrentLangParam } from '../../lib/i18n';
import { tournamentService } from '../../services/api';
import { SKILL_RANK_LIST } from '../../shared/skillRanks';
import {
  POSITION_QUOTA_ORDER,
  formatCheckInDeadlineDisplay,
  formatTournamentScheduleDisplay,
  formatTournamentSetFormatLabel,
  isCheckInDeadlinePassed,
  isValidVnPhone,
  normalizeCheckInPhone,
} from '../../shared/tournaments';
import { TournamentDocsGallery } from './TournamentDocsGallery';
import { optimizeCloudinaryUrl } from '../../utils/cloudinary';

interface TournamentCheckInViewProps {
  tournament: Tournament;
}

type CheckInTab = 'SQUAD' | 'GUEST';

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const POSITION_LABELS: Record<VolleyballPosition, { short: string; en: string; badge: string }> = {
  OH: { short: 'OH', en: 'Outside Hitter', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  MB: { short: 'MB', en: 'Middle Blocker', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  OP: { short: 'OP', en: 'Opposite Hitter', badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  S: { short: 'S', en: 'Setter', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  L: { short: 'L', en: 'Libero', badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
};

const GLASS_SURFACE =
  'rounded-3xl bg-white/[0.03] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]';
const GLASS_SUBCARD =
  'rounded-2xl bg-white/[0.03] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]';
const GLASS_INPUT =
  'w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 focus:border-[#F97316] text-sm text-white placeholder:text-slate-500 focus:outline-none transition-colors';

export const TournamentCheckInView: React.FC<TournamentCheckInViewProps> = ({ tournament }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTypeParam = (searchParams.get('type') || '').trim().toLowerCase();
  const lockedMode: CheckInTab | null =
    rawTypeParam === 'squad' ? 'SQUAD' : rawTypeParam === 'guest' ? 'GUEST' : null;

  const [data, setData] = useState<TournamentCheckInPublicResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form mode: Squad vs Guest (NO image uploads anywhere)
  const [activeTab, setActiveTab] = useState<CheckInTab>(() => lockedMode ?? 'SQUAD');

  useEffect(() => {
    if (lockedMode) {
      setActiveTab(lockedMode);
      setSubmitError(null);
      if (lockedMode === 'GUEST') {
        setSelectedPlayerId('');
        setJerseyNumber('');
      }
    }
  }, [lockedMode]);

  const handleSwitchToGuestEscape = () => {
    setSelectedPlayerId('');
    setJerseyNumber('');
    setSubmitError(null);
    setActiveTab('GUEST');
    if (lockedMode === 'SQUAD') {
      const next = new URLSearchParams(searchParams);
      next.set('type', 'guest');
      setSearchParams(next, { replace: true });
    }
  };
  const [squadSearch, setSquadSearch] = useState('');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');

  // Shared & Contact fields
  const [position, setPosition] = useState<VolleyballPosition>('OH');
  const [note, setNote] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [jerseyNumber, setJerseyNumber] = useState('');

  // Guest-specific fields
  const [fullName, setFullName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [gender, setGender] = useState<PlayerGender>('MALE');
  const [skillRank, setSkillRank] = useState<SkillRank>('B');
  const [spikeTouch, setSpikeTouch] = useState('');
  const [blockTouch, setBlockTouch] = useState('');
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);

  // Inline USAV Guide Bottom Sheet
  const [usavSheetOpen, setUsavSheetOpen] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const [copiedListLink, setCopiedListLink] = useState(false);
  const hasScrolledToHashRef = useRef(false);
  const renderAvatar = (id: string, url: string, alt: string, size = 'w-8 h-8') => (
    <img src={optimizeCloudinaryUrl(url, 'thumb')} alt={alt} loading="lazy" decoding="async" onError={() => setFailedAvatars((p) => ({ ...p, [id]: true }))} className={`${size} rounded-full object-cover object-top bg-white/[0.06] ring-1 ring-white/15 shrink-0`} />
  );

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<TournamentCheckInSubmitResponse | null>(null);

  // Local tick to lock form immediately when exact VN deadline passes
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchCheckInState = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await tournamentService.getPublicCheckIn(tournament.slug);
        setData(res);
        setLoadError(null);
      } catch (err: any) {
        if (!silent) setLoadError(err?.message || 'Unable to load tournament check-in data.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [tournament.slug]
  );

  useEffect(() => {
    void fetchCheckInState(false);
  }, [fetchCheckInState]);

  useEffect(() => {
    if (!data || hasScrolledToHashRef.current || window.location.hash !== '#registered-players') return;
    hasScrolledToHashRef.current = true;
    requestAnimationFrame(() => {
      document.getElementById('registered-players')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [data]);

  const handleCopyRegisteredListLink = async () => {
    const url = withCurrentLangParam(`${window.location.origin}${window.location.pathname}${window.location.search}#registered-players`);
    await navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopiedListLink(true);
    window.setTimeout(() => setCopiedListLink(false), 2000);
  };

  // Visibility-aware 15s live applicant count & taken jersey refresh
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void fetchCheckInState(true);
    }, 15_000);
    return () => clearInterval(interval);
  }, [fetchCheckInState]);

  const selectedSquadPlayer: PublicCheckInSquadOption | null = useMemo(() => {
    if (!data || !selectedPlayerId) return null;
    return data.squadOptions.find((p) => p.id === selectedPlayerId) || null;
  }, [data, selectedPlayerId]);

  const genderRestriction = data?.tournament.genderRestriction || 'ALL';
  const filteredSquadOptions = useMemo(() => {
    if (!data) return [];
    const base =
      genderRestriction === 'FEMALE' || genderRestriction === 'MALE'
        ? data.squadOptions.filter((p) => p.gender === genderRestriction)
        : data.squadOptions;
    const q = squadSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        String(p.jerseyNumber).includes(q.replace('#', '')) ||
        p.position.toLowerCase().includes(q) ||
        resolvePlayerSquads(p).join(' ').toLowerCase().includes(q)
    );
  }, [data, genderRestriction, squadSearch]);

  const takenJerseySet = useMemo(() => new Set(data?.takenJerseyNumbers || []), [data]);

  const parsedJerseyNumber = useMemo(() => {
    if (!jerseyNumber.trim()) return null;
    const n = Number(jerseyNumber);
    return Number.isInteger(n) && n >= 0 && n <= 99 ? n : null;
  }, [jerseyNumber]);

  const isJerseyTaken = parsedJerseyNumber !== null && takenJerseySet.has(parsedJerseyNumber);

  const deadlinePassed = useMemo(() => {
    const tInfo = data?.tournament;
    return (
      Boolean(data?.isExpired) ||
      isCheckInDeadlinePassed(
        tInfo?.registrationDeadline ?? tournament.registrationDeadline,
        tInfo?.registrationDeadlineTime ?? tournament.registrationDeadlineTime,
        new Date(nowMs)
      )
    );
  }, [data, tournament.registrationDeadline, tournament.registrationDeadlineTime, nowMs]);

  const canSubmit = useMemo(() => {
    if (!data) return false;
    return (
      data.checkInEnabled &&
      data.tournament.isRegistrationOpen &&
      !data.tournament.isRosterLocked &&
      data.tournament.status === 'UPCOMING' &&
      !deadlinePassed
    );
  }, [data, deadlinePassed]);

  const handleSelectSquadPlayer = (player: PublicCheckInSquadOption) => {
    if (player.alreadyCheckedIn) return;
    setSelectedPlayerId(player.id);
    setPosition(player.position);
    setJerseyNumber(player.jerseyNumber != null ? String(player.jerseyNumber) : '');
    setSubmitError(null);
  };

  const handleResetForAnother = () => {
    setSubmitResult(null);
    setSubmitError(null);
    setSelectedPlayerId('');
    setPhone('');
    setEmail('');
    setNote('');
    setFullName('');
    setBirthYear('');
    setSpikeTouch('');
    setBlockTouch('');
    setJerseyNumber('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || submitting) return;
    setSubmitError(null);

    if (jerseyNumber.trim()) {
      const jn = Number(jerseyNumber);
      if (!Number.isInteger(jn) || jn < 0 || jn > 99) {
        setSubmitError('Jersey number must be a whole number between 0 and 99.');
        return;
      }
      if (takenJerseySet.has(jn)) {
        setSubmitError(`Jersey #${jn} is already taken for this tournament. Please choose another number.`);
        return;
      }
    }

    if (activeTab === 'SQUAD') {
      if (!selectedSquadPlayer) {
        setSubmitError('Please select your name from the DVA Squad list.');
        return;
      }
      const trimmedPhone = phone.trim();
      if (!trimmedPhone && !selectedSquadPlayer.hasAccountPhone) {
        setSubmitError('Please enter your Phone / Zalo number for roster confirmation.');
        return;
      }
      if (trimmedPhone && !isValidVnPhone(normalizeCheckInPhone(trimmedPhone))) {
        setSubmitError('Please enter a valid 10-digit Phone / Zalo number starting with 0.');
        return;
      }
      const trimmedEmail = email.trim().toLowerCase();
      if (!trimmedEmail && !selectedSquadPlayer.hasAccountEmail) {
        setSubmitError('Please enter your email address to receive roster updates.');
        return;
      }
      if (trimmedEmail && !VALID_EMAIL_RE.test(trimmedEmail)) {
        setSubmitError('Please enter a valid email address.');
        return;
      }
    } else {
      if (fullName.trim().length < 2) {
        setSubmitError('Please enter your full name (at least 2 characters).');
        return;
      }
      const yr = Number(birthYear);
      if (!Number.isInteger(yr) || yr < 1950 || yr > 2016) {
        setSubmitError('Please enter a valid birth year (1950–2016).');
        return;
      }
      const normPhone = normalizeCheckInPhone(phone);
      if (!isValidVnPhone(normPhone)) {
        setSubmitError('Please enter a valid 10-digit Phone / Zalo number starting with 0.');
        return;
      }
      const trimmedEmail = email.trim().toLowerCase();
      if (!trimmedEmail || !VALID_EMAIL_RE.test(trimmedEmail)) {
        setSubmitError('Please enter a valid email address to receive roster updates.');
        return;
      }
      if (spikeTouch.trim()) {
        const st = Number(spikeTouch);
        if (!Number.isFinite(st) || st < 150 || st > 420) {
          setSubmitError('Spike touch must be between 150 and 420 cm.');
          return;
        }
      }
      if (blockTouch.trim()) {
        const bt = Number(blockTouch);
        if (!Number.isFinite(bt) || bt < 140 || bt > 400) {
          setSubmitError('Block touch must be between 140 and 400 cm.');
          return;
        }
      }
    }

    if (!termsAgreed) {
      setTermsError(true);
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        activeTab === 'SQUAD'
          ? {
              playerId: selectedSquadPlayer!.id,
              position,
              ...(jerseyNumber.trim() ? { jerseyNumber: Number(jerseyNumber) } : {}),
              ...(phone.trim() ? { phone: phone.trim() } : {}),
              ...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
              ...(note.trim() ? { note: note.trim() } : {}),
            }
          : {
              fullName: fullName.trim(),
              birthYear: Number(birthYear),
              gender,
              position,
              skillRank,
              ...(spikeTouch.trim() ? { spikeTouch: Number(spikeTouch) } : {}),
              ...(blockTouch.trim() ? { blockTouch: Number(blockTouch) } : {}),
              ...(jerseyNumber.trim() ? { jerseyNumber: Number(jerseyNumber) } : {}),
              phone: phone.trim(),
              email: email.trim().toLowerCase(),
              ...(note.trim() ? { note: note.trim() } : {}),
            };

      const res = await tournamentService.submitPublicCheckIn(tournament.slug, payload);
      setSubmitResult(res);
      setTermsAgreed(false);
      setTermsError(false);
      await fetchCheckInState(true);
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to submit registration. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className={`${GLASS_SURFACE} p-8 text-center space-y-3`}>
        <Loader2 className="w-7 h-7 text-[#F97316] animate-spin mx-auto" />
        <p className="text-xs text-slate-400">Loading roster spots &amp; registered players...</p>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="rounded-3xl bg-white/[0.03] border border-red-500/30 p-8 text-center space-y-3">
        <AlertTriangle className="w-7 h-7 text-red-400 mx-auto" />
        <p className="text-sm font-bold text-white">{loadError || 'Tournament check-in not found.'}</p>
      </div>
    );
  }

  if (!data.checkInEnabled) {
    return (
      <div className={`${GLASS_SURFACE} p-8 text-center space-y-2`}>
        <Users className="w-8 h-8 text-slate-500 mx-auto" />
        <p className="text-sm font-bold text-white">Squad Check-In Not Enabled</p>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Roster spots have not been configured for this tournament yet.
        </p>
      </div>
    );
  }

  const deadlineText = formatCheckInDeadlineDisplay(
    data.tournament.registrationDeadline,
    data.tournament.registrationDeadlineTime
  );
  const { feeSplit } = data;

  return (
    <div className="space-y-5">
      {/* Header Summary + Position Target Bar (Single backdrop-blur-xl glass panel inside this view) */}
      <div className="dva-glass-panel rounded-3xl bg-white/[0.03] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-500/15 text-[#F97316] border border-orange-500/30">
                Invitational Squad Check-In
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/[0.05] text-sky-300 border border-white/12 font-mono tabular-nums">
                {data.tournament.maxTeams} Teams · {formatTournamentSetFormatLabel(data.tournament.groupSetFormat, 'en')}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/[0.05] text-slate-200 border border-white/12 font-mono tabular-nums">
                Max {data.tournament.maxSquadSize} Players / Team
              </span>
              <span className="text-[11px] font-mono text-emerald-400 font-bold tabular-nums">
                Registered: {data.totals.registered} · Roster Spots: {data.totals.totalQuota}
              </span>
            </div>
            <h2 className="font-heading font-black text-xl sm:text-2xl text-white">
              {data.tournament.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span className="font-mono">{formatTournamentScheduleDisplay(tournament)}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#F97316]" />
                <span>{data.tournament.location}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0 text-xs">
            {deadlineText && (
              <div
                className={`px-3.5 py-1.5 rounded-full border font-mono font-bold tabular-nums inline-flex items-center gap-1.5 ${
                  deadlinePassed
                    ? 'bg-red-500/15 border-red-500/40 text-red-300'
                    : 'bg-sky-500/10 border-sky-400/30 text-sky-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Deadline: {deadlineText}</span>
              </div>
            )}

            {/* Dynamic Auto-Split Team Entry Fee Glass Pill */}
            <div
              className={`px-3.5 py-1.5 rounded-2xl bg-white/[0.05] border font-mono tabular-nums inline-flex items-center gap-2 ${
                feeSplit.isFree
                  ? 'border-white/15 text-slate-300'
                  : 'border-amber-400/30 text-[#FACC15]'
              }`}
            >
              <Wallet className={`w-3.5 h-3.5 shrink-0 ${feeSplit.isFree ? 'text-slate-400' : 'text-amber-300'}`} />
              {feeSplit.isFree ? (
                <span className="font-semibold">Team Entry Fee: TBD (split equally)</span>
              ) : feeSplit.legacyFixedFee ? (
                <span className="font-bold">
                  {feeSplit.perPlayerFee.toLocaleString('en-US')} VND / player
                </span>
              ) : feeSplit.isFinalized ? (
                <span className="font-bold">
                  Team Entry Fee: {feeSplit.totalTeamFee.toLocaleString('en-US')} VND ·{' '}
                  <span className="text-white">
                    {feeSplit.perPlayerFee.toLocaleString('en-US')} VND/player
                  </span>{' '}
                  <span className="text-slate-300 font-normal">({feeSplit.divisor} players)</span>
                </span>
              ) : (
                <span className="font-bold">
                  Team Entry Fee: {feeSplit.totalTeamFee.toLocaleString('en-US')} VND · Est.{' '}
                  <span className="text-white">
                    ~{feeSplit.perPlayerFee.toLocaleString('en-US')} VND/player
                  </span>{' '}
                  <span className="text-slate-400 font-normal">(split {feeSplit.divisor} players)</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Position Target vs Registered Chips (Lightweight translucent tiles — ZERO per-tile blur) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 border-t border-white/10">
          {POSITION_QUOTA_ORDER.map((pos) => {
            const c = data.counts[pos];
            const meta = POSITION_LABELS[pos];
            return (
              <div
                key={pos}
                className={`${GLASS_SUBCARD} px-3 py-2.5 hover:bg-white/[0.055] transition-colors`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black border ${meta.badge}`}>
                    {pos}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-300 tabular-nums">
                    Need {c.quota}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 truncate">{meta.en}</span>
                  <span className="font-mono font-black text-sky-300 whitespace-nowrap tabular-nums">
                    Filled: {c.registered}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* BTC Official Rules & Timeline Posters (Spatial Glass Gallery + Lightbox) */}
      <TournamentDocsGallery
        compact
        tournamentName={data.tournament.name}
        rulesPosterUrl={data.tournament.rulesPosterUrl}
        timelinePosterUrl={data.tournament.timelinePosterUrl}
      />

      {/* Main 2-Column Responsive Layout: Form + Unified Attendee List (Lightweight translucent glass, ZERO extra blur) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={`lg:col-span-7 ${GLASS_SURFACE} p-4 sm:p-6 space-y-5`}>
          {!canSubmit ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-300">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="font-heading font-black text-lg text-white">
                {deadlinePassed ? 'Registration Deadline Passed' : 'Registration Closed'}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                {deadlinePassed
                  ? `The registration deadline (${deadlineText}) has passed. For urgent roster changes, please contact the Team Captain directly.`
                  : 'Registration is currently closed or the roster has been locked by the Team Captain.'}
              </p>
            </div>
          ) : submitResult ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto border-2 bg-emerald-500/15 border-emerald-400 text-emerald-400">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-1.5">
                <h3 className="font-heading font-black text-xl text-white">
                  Registration Received!
                </h3>
                <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                  Thank you, <strong className="text-white">{submitResult.checkIn.fullName}</strong>! The Team Captain will finalize the squad and send an <strong className="text-sky-300">official confirmation email</strong> once the roster and schedule are set.
                </p>
              </div>

              <div className={`max-w-sm mx-auto ${GLASS_SUBCARD} p-4 text-xs text-left space-y-2`}>
                <div className="flex justify-between">
                  <span className="text-slate-400">Full Name:</span>
                  <span className="font-bold text-white">
                    {submitResult.checkIn.fullName}
                    {submitResult.checkIn.jerseyNumber != null ? ` (#${submitResult.checkIn.jerseyNumber})` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Position:</span>
                  <span className="font-mono font-bold text-[#38BDF8]">{submitResult.checkIn.position}</span>
                </div>
                {submitResult.checkIn.isGuest && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Category:</span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[10px] font-bold">
                      Guest / External
                    </span>
                  </div>
                )}
              </div>

              {submitResult.squadMatchHint && (
                <div className="max-w-md mx-auto rounded-2xl bg-sky-500/10 border border-sky-500/30 px-4 py-2.5 text-[11px] text-sky-200 flex items-start gap-2 text-left">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
                  <span>{submitResult.squadMatchHint}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleResetForAnother}
                className="px-5 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                Register Another Teammate
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Segmented Mode Switcher (hidden when URL locks ?type=squad or ?type=guest) */}
              {lockedMode ? (
                <div className="flex items-center justify-between gap-2 pb-1">
                  {lockedMode === 'SQUAD' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10px] font-black uppercase tracking-wider">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>FOR DVA SQUAD MEMBERS</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-300 text-[10px] font-black uppercase tracking-wider">
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>FOR GUEST / EXTERNAL PLAYERS</span>
                    </span>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white/[0.03] border border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('SQUAD');
                      setSubmitError(null);
                    }}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      activeTab === 'SQUAD'
                        ? 'bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white shadow'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <UserCheck className="w-4 h-4 shrink-0" />
                    <span>From DVA Squad</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('GUEST');
                      setSubmitError(null);
                      setSelectedPlayerId('');
                      setJerseyNumber('');
                    }}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      activeTab === 'GUEST'
                        ? 'bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white shadow'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>Guest / External Player</span>
                  </button>
                </div>
              )}

              {activeTab === 'SQUAD' ? (
                <div className="space-y-4">
                  {/* Searchable Squad List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-slate-200">Search and select your name from DVA Squad *</label>
                      {(genderRestriction === 'FEMALE' || genderRestriction === 'MALE') && (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${genderRestriction === 'FEMALE' ? 'bg-pink-500/15 text-pink-300 border-pink-500/30' : 'bg-sky-500/15 text-sky-300 border-sky-500/30'}`}>
                          {genderRestriction === 'FEMALE' ? 'Female Only' : 'Male Only'}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={squadSearch}
                        onChange={(e) => setSquadSearch(e.target.value)}
                        placeholder="Search by name, jersey (#7), or position (OH, S)..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 focus:border-[#F97316] text-sm text-white placeholder:text-slate-500 focus:outline-none transition-colors"
                      />
                    </div>

                    <div className="max-h-56 overflow-y-auto rounded-2xl bg-white/[0.025] border border-white/10 divide-y divide-white/[0.06]">
                      {filteredSquadOptions.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400 space-y-1.5">
                          <p>Can&apos;t find your name? Check with the Organizing Committee or switch to the Guest / External Player tab.</p>
                          <button
                            type="button"
                            onClick={handleSwitchToGuestEscape}
                            className="text-[#F97316] hover:text-orange-300 font-bold underline cursor-pointer"
                          >
                            Switch to Guest / External Player →
                          </button>
                        </div>
                      ) : (
                        <>
                          {filteredSquadOptions.map((p) => {
                            const isSelected = p.id === selectedPlayerId;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                disabled={p.alreadyCheckedIn}
                                onClick={() => handleSelectSquadPlayer(p)}
                                className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                                  p.alreadyCheckedIn
                                    ? 'opacity-45 cursor-not-allowed bg-white/[0.01]'
                                    : isSelected
                                      ? 'bg-[#F97316]/15 text-white cursor-pointer'
                                      : 'hover:bg-white/[0.055] text-slate-200 cursor-pointer'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {p.avatarUrl && !failedAvatars[p.id] ? (
                                    renderAvatar(p.id, p.avatarUrl, p.fullName)
                                  ) : (
                                    <span className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/10 font-mono font-black text-xs text-[#FACC15] flex items-center justify-center shrink-0 tabular-nums">
                                      #{p.jerseyNumber}
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold truncate">{p.fullName}</div>
                                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                                      {p.avatarUrl && !failedAvatars[p.id] && (
                                        <><span className="font-mono font-bold text-[#FACC15]">#{p.jerseyNumber}</span><span>·</span></>
                                      )}
                                      <span>{resolvePlayerSquads(p).join(' / ')}</span>
                                      <span>·</span>
                                      <span className="font-mono">{p.position}</span>
                                      {p.skillRank && (
                                        <>
                                          <span>·</span>
                                          <span className="text-sky-300 font-bold">USAV {p.skillRank}</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="shrink-0">
                                  {p.alreadyCheckedIn ? (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                                      Registered ✓
                                    </span>
                                  ) : isSelected ? (
                                    <span className="px-2 py-0.5 rounded-full bg-[#F97316] text-white text-[10px] font-bold">
                                      Selected
                                    </span>
                                  ) : null}
                                </div>
                              </button>
                            );
                          })}
                          <div className="px-3.5 py-2.5 text-center bg-white/[0.015]">
                            <button
                              type="button"
                              onClick={handleSwitchToGuestEscape}
                              className="text-[11px] text-slate-400 hover:text-orange-300 transition-colors cursor-pointer"
                            >
                              Not listed in DVA Squad?{' '}
                              <span className="font-bold text-orange-300 underline">
                                Switch to Guest / External Player →
                              </span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Inherited Athletic Summary */}
                  {selectedSquadPlayer && (
                    <div className="rounded-2xl bg-sky-500/[0.06] border border-sky-400/25 p-3.5 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
                          Inherited Profile: {selectedSquadPlayer.fullName}
                        </span>
                        <span className="text-[10px] font-mono text-sky-300 font-bold">
                          {resolvePlayerSquads(selectedSquadPlayer).join(' / ')}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11px] text-slate-300 font-mono tabular-nums">
                        {selectedSquadPlayer.bornYear && (
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10">
                            Born: {selectedSquadPlayer.bornYear}
                          </span>
                        )}
                        {selectedSquadPlayer.gender && (
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10">
                            {selectedSquadPlayer.gender === 'FEMALE' ? '♀ Female' : '♂ Male'}
                          </span>
                        )}
                        {selectedSquadPlayer.skillRank && (
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-amber-300">
                            USAV {selectedSquadPlayer.skillRank}
                          </span>
                        )}
                        {selectedSquadPlayer.spikeTouch && (
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10">
                            Spike: {selectedSquadPlayer.spikeTouch}cm
                          </span>
                        )}
                        {selectedSquadPlayer.blockTouch && (
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10">
                            Block: {selectedSquadPlayer.blockTouch}cm
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Editable Jersey + Email + Phone for Squad */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-200 mb-1">Jersey Number</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={99}
                        value={jerseyNumber}
                        onChange={(e) => setJerseyNumber(e.target.value)}
                        placeholder="e.g. 7"
                        className={`w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border text-sm text-white font-mono tabular-nums placeholder:text-slate-500 focus:outline-none ${
                          isJerseyTaken ? 'border-red-500' : 'border-white/10 focus:border-[#F97316]'
                        }`}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        Phone / Zalo {selectedSquadPlayer?.hasAccountPhone ? '(optional)' : '*'}
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        required={!selectedSquadPlayer?.hasAccountPhone}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={
                          selectedSquadPlayer?.hasAccountPhone
                            ? 'On file — optional'
                            : '0987 654 321'
                        }
                        className={`${GLASS_INPUT} font-mono tabular-nums`}
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-xs font-bold text-slate-200 mb-1">
                        Email {selectedSquadPlayer?.hasAccountEmail ? '(optional)' : '*'}
                      </label>
                      <input
                        type="email"
                        required={!selectedSquadPlayer?.hasAccountEmail}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={
                          selectedSquadPlayer?.hasAccountEmail
                            ? 'On file — optional'
                            : 'you@example.com'
                        }
                        className={GLASS_INPUT}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Guest info banner */}
                  <div className="rounded-2xl bg-purple-500/10 border border-purple-400/25 px-3.5 py-2.5 text-[11px] text-purple-200 leading-relaxed">
                    Guest profiles are stored only for this tournament (tagged as <strong>Guest / External</strong>) for roster selection and organizer submission. No profile photo required.
                  </div>

                  {/* Name, BirthYear, Gender */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-6">
                      <label className="block text-xs font-bold text-slate-200 mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Alex Nguyen"
                        className={GLASS_INPUT}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-200 mb-1">Birth Year *</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        required
                        min={1950}
                        max={2016}
                        value={birthYear}
                        onChange={(e) => setBirthYear(e.target.value)}
                        placeholder="1999"
                        className={`${GLASS_INPUT} font-mono tabular-nums`}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-200 mb-1">Gender *</label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'MALE', label: '♂ Male' },
                            { id: 'FEMALE', label: '♀ Female' },
                          ] as const
                        ).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setGender(g.id)}
                            className={`py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                              gender === g.id
                                ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-white'
                                : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white hover:bg-white/[0.06]'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* USAV Skill Rank + Inline USAV Guide Trigger */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-200">
                        Skill Level (USAV Rank) *
                      </label>
                      <button
                        type="button"
                        onClick={() => setUsavSheetOpen(true)}
                        className="rounded-full bg-orange-500/10 border border-orange-500/30 hover:bg-orange-500/20 px-3 py-1 text-xs font-medium text-orange-200 hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Award className="w-3.5 h-3.5 text-[#F97316]" />
                        <span>USAV Skill Guide</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {SKILL_RANK_LIST.map((meta) => {
                        const active = skillRank === meta.code;
                        return (
                          <button
                            key={meta.code}
                            type="button"
                            onClick={() => setSkillRank(meta.code)}
                            className={`py-2.5 px-2 rounded-xl border text-center transition-colors cursor-pointer ${
                              active
                                ? 'bg-gradient-to-r from-[#8B0000] to-[#F97316] border-orange-400 text-white shadow'
                                : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.06] hover:border-white/25'
                            }`}
                          >
                            <div className="font-mono font-black text-sm">{meta.code}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Spike Touch & Block Touch */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1">Spike Touch (cm)</label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={150}
                        max={420}
                        step="1"
                        value={spikeTouch}
                        onChange={(e) => setSpikeTouch(e.target.value)}
                        placeholder="e.g. 315"
                        className={`${GLASS_INPUT} font-mono tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1">Block Touch (cm)</label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={140}
                        max={400}
                        step="1"
                        value={blockTouch}
                        onChange={(e) => setBlockTouch(e.target.value)}
                        placeholder="e.g. 300"
                        className={`${GLASS_INPUT} font-mono tabular-nums`}
                      />
                    </div>
                  </div>

                  {/* Jersey Number, Phone, Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-200 mb-1">Jersey Number</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={99}
                        value={jerseyNumber}
                        onChange={(e) => setJerseyNumber(e.target.value)}
                        placeholder="e.g. 7"
                        className={`w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border text-sm text-white font-mono tabular-nums placeholder:text-slate-500 focus:outline-none ${
                          isJerseyTaken ? 'border-red-500' : 'border-white/10 focus:border-[#F97316]'
                        }`}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-bold text-slate-200 mb-1">Phone / Zalo *</label>
                      <input
                        type="tel"
                        inputMode="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0987 654 321"
                        className={`${GLASS_INPUT} font-mono tabular-nums`}
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-xs font-bold text-slate-200 mb-1">Email *</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className={GLASS_INPUT}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Instant Duplicate Jersey Warning */}
              {isJerseyTaken && (
                <div className="rounded-2xl bg-red-500/15 border border-red-500/45 px-3.5 py-2.5 text-xs text-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                  <span>
                    Jersey <strong>#{parsedJerseyNumber}</strong> is already taken for this tournament. Please choose a different number to avoid conflicts on the official roster.
                  </span>
                </div>
              )}

              {/* Position Selector (Open registration — displays Target vs Registered count) */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <label className="block text-xs font-bold text-slate-200">
                  Preferred Playing Position *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {POSITION_QUOTA_ORDER.map((pos) => {
                    const c = data.counts[pos];
                    const meta = POSITION_LABELS[pos];
                    const isSelected = position === pos;

                    return (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => {
                          setPosition(pos);
                          setSubmitError(null);
                        }}
                        className={`p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#F97316]/15 border-[#F97316] text-white'
                            : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.055] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono font-black text-sm">{pos}</span>
                          <span className="font-mono text-[10px] font-bold tabular-nums text-slate-400">
                            Need {c.quota}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 truncate">{meta.en}</div>
                        <div className="text-[10px] font-mono font-bold mt-1 text-sky-300 tabular-nums">
                          Filled: {c.registered}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Note & Email Notice */}
              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1">
                    Short Note (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Can also cover OP, or arriving at 7:45 AM..."
                    className={`${GLASS_INPUT} text-xs`}
                  />
                </div>
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                  <span>
                    Final roster selections and official tournament details will be sent directly to your email by the Team Captain.
                  </span>
                </p>
              </div>

              {submitError && (
                <div className="rounded-2xl bg-red-500/15 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                  <span>{submitError}</span>
                </div>
              )}

              <TermsConsentCheckbox
                checked={termsAgreed}
                onChange={(v) => { setTermsAgreed(v); if (v) setTermsError(false); }}
                error={termsError}
              />

              <button
                type="submit"
                disabled={submitting || isJerseyTaken || !termsAgreed}
                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-sm shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <span>Submit Registration</span>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Public Unified Attendee List Card (Single-layer backdrop-blur-md on outer container only) */}
        <div id="registered-players" className="lg:col-span-5 self-start h-auto scroll-mt-24 bg-white/[0.03] backdrop-blur-md border border-white/[0.08] rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading font-black text-sm sm:text-base text-white flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span className="truncate">List of registered players</span>
            </h3>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/12 font-mono text-[11px] font-bold text-slate-200 tabular-nums">
                {data.totals.totalQuota > 0
                  ? `${data.attendees.length}/${data.totals.totalQuota}`
                  : `${data.attendees.length} ${data.attendees.length === 1 ? 'player' : 'players'}`}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyRegisteredListLink()}
                title="Copy link to registered players list"
                aria-label="Copy link to registered players list"
                className="w-7 h-7 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.12] flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                {copiedListLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {data.takenJerseyNumbers.length > 0 && (
            <div className="rounded-xl bg-white/[0.025] border border-white/[0.07] px-3 py-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400 mr-0.5">Taken jerseys:</span>
              {[...data.takenJerseyNumbers].sort((a, b) => a - b).map((n) => (
                <span key={n} className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold tabular-nums">
                  #{n}
                </span>
              ))}
            </div>
          )}

          {data.attendees.length === 0 ? (
            <div className="rounded-xl bg-white/[0.025] border border-white/[0.07] p-6 text-center text-xs text-slate-400">
              No players registered yet. Be the first to join the DVA roster!
            </div>
          ) : (
            <div className="space-y-2">
              {data.attendees.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-white/[0.025] hover:bg-white/[0.05] border border-white/[0.07] px-3 py-2.5 flex items-center gap-2 sm:gap-2.5 transition-colors"
                >
                  <span className="w-4 text-right text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                    {idx + 1}.
                  </span>
                  {item.avatarUrl && !failedAvatars[item.id] ? (
                    <div className="relative shrink-0">
                      {renderAvatar(item.id, item.avatarUrl, item.fullName, 'w-9 h-9')}
                      <span className="absolute -bottom-1 -right-1 rounded bg-[#0B0D12]">
                        <span className={`block px-1 rounded text-[8px] leading-tight font-black border ${POSITION_LABELS[item.position].badge}`}>
                          {item.position}
                        </span>
                      </span>
                    </div>
                  ) : (
                    <span className={`w-9 h-9 rounded-full text-[10px] font-black border flex items-center justify-center shrink-0 ${POSITION_LABELS[item.position].badge}`}>
                      {item.position}
                    </span>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{item.fullName}</div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-400">
                      {item.jerseyNumber != null && (
                        <>
                          <span className="font-semibold text-amber-400 tabular-nums">#{item.jerseyNumber}</span>
                          <span>•</span>
                        </>
                      )}
                      <span>{POSITION_LABELS[item.position].en}</span>
                      {item.skillRank && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/25 text-sky-300 text-[10px] font-semibold tracking-wide whitespace-nowrap">
                          USAV {item.skillRank}
                        </span>
                      )}
                      {item.isGuest && <><span>•</span><span className="text-purple-300 font-medium">Guest</span></>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                    <div className="w-[64px] flex justify-center shrink-0">
                      {item.countryCode && (
                        <span
                          title={item.countryCode}
                          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.12] text-[11px] font-medium text-slate-200 shrink-0 select-none"
                        >
                          <span className="leading-none">
                            {item.countryFlag || countryCodeToFlagEmoji(item.countryCode)}
                          </span>
                          <span>{item.countryCode}</span>
                        </span>
                      )}
                    </div>
                    <span aria-label={item.isGuest ? 'Guest' : 'Registered'} className="sm:hidden w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                    <span className={`hidden sm:inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold shrink-0 ${item.isGuest ? 'bg-purple-500/15 text-purple-300 border-purple-500/30' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'}`}>
                      {item.isGuest ? 'Guest' : 'Registered'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inline USAV Skill Level Quick-Reference Bottom Sheet (Spatial Glass) */}
      {usavSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#07090E]/80 backdrop-blur-xl p-0 sm:p-4"
          onClick={() => setUsavSheetOpen(false)}
        >
          <div
            className="w-full sm:max-w-2xl max-h-[85dvh] rounded-t-3xl sm:rounded-3xl bg-[#0B0D12]/95 border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="font-heading font-black text-base text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#F97316]" />
                  <span>USAV Skill Level Reference (C → OPEN)</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Tap a tier below to select it for your registration without losing entered details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUsavSheetOpen(false)}
                aria-label="Close USAV Skill Level Reference"
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-2.5">
              {SKILL_RANK_LIST.map((rank) => {
                const isSelected = skillRank === rank.code;
                return (
                  <button
                    key={rank.code}
                    type="button"
                    onClick={() => {
                      setSkillRank(rank.code);
                      setUsavSheetOpen(false);
                    }}
                    className={`w-full text-left rounded-2xl p-3.5 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#F97316]/15 border-[#F97316]'
                        : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.055] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-xs font-mono font-black border ${rank.badgeClass}`}
                        >
                          {rank.code}
                        </span>
                        <span className="font-bold text-sm text-white truncate">{rank.labelEn}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {isSelected ? 'Selected ✓' : 'Tap to select'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{rank.descriptionEn}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {rank.highlightsEn.map((h) => (
                        <span
                          key={h}
                          className="px-2 py-0.5 rounded-md bg-white/[0.04] text-[10px] text-slate-300"
                        >
                          • {h}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="px-5 py-3 border-t border-white/10 bg-white/[0.02] flex items-center justify-between gap-2 shrink-0 text-xs">
              <a
                href="/information/skill-levels"
                target="_blank"
                rel="noreferrer"
                className="text-orange-300 hover:text-orange-200 font-bold inline-flex items-center gap-1"
              >
                <span>View Full USAV Skill Levels Guide</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setUsavSheetOpen(false)}
                className="px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
