import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Instagram,
  Loader2,
  Lock,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { Player, PlayerGender, PlayerLevel, TournamentPlayerLevel, VolleyballPosition, playerInSquad } from '../../types';
import { getRequiredFemalesPerTeam } from '../../shared/tournaments';
import { playerService, tournamentService } from '../../services/api';
import { optimizeCloudinaryLogoUrl } from '../../utils/cloudinary';
import { matchAndScorePlayer, normalizeSearchText } from '../../utils/vietnameseSearch';
import { CountrySelect } from '../common/CountrySelect';
import { CustomDropdown } from '../common/CustomDropdown';
import { GenderIcon } from '../common/GenderIcon';
import { getCountryByCode } from '../../data/countries';
import { TermsConsentCheckbox } from '../TermsConsentCheckbox';
import { useTournamentLang } from './TournamentLangContext';

interface TournamentPlayerJoinViewProps {
  tournamentSlug: string;
}

const JOIN_LABEL_CLS = 'block text-slate-200 text-xs font-medium mb-1';
const JOIN_FIELD_CLS =
  'bg-white/[0.06] border border-white/15 rounded-xl text-white placeholder:text-slate-400 hover:bg-white/[0.08] hover:border-white/25 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-colors';

const POSITIONS: Array<{ code: VolleyballPosition; name: string; label: string }> = [
  { code: 'OH', name: 'Outside Hitter', label: 'OH — Outside Hitter' },
  { code: 'MB', name: 'Middle Blocker', label: 'MB — Middle Blocker' },
  { code: 'OP', name: 'Opposite Hitter', label: 'OP — Opposite Hitter' },
  { code: 'S', name: 'Setter', label: 'S — Setter' },
  { code: 'L', name: 'Libero', label: 'L — Libero' },
];

const USAV_LEVEL_OPTIONS: ReadonlyArray<{ value: TournamentPlayerLevel | ''; label: string }> = [
  { value: '', label: '— Optional —' },
  { value: 'C', label: 'C — Recreational / Beginner (Cơ bản / Mới chơi)' },
  { value: 'B', label: 'B — Intermediate (Trung bình / Phong trào)' },
  { value: 'BB', label: 'BB — Upper Intermediate (Khá / Phong trào cứng)' },
  { value: 'A', label: 'A — Competitive / Advanced (Nâng cao / Bán chuyên)' },
  { value: 'AA / OPEN', label: 'AA / Open — Elite / Varsity (Đỉnh cao / Chuyên nghiệp)' },
];

const mapSquadRankToUsavLevel = (raw?: string | null): TournamentPlayerLevel | '' => {
  const r = (raw || '').trim().toUpperCase();
  if (r === 'C' || r === 'BEGINNER') return 'C';
  if (r === 'B' || r === 'INTERMEDIATE') return 'B';
  if (r === 'BB') return 'BB';
  if (r === 'A' || r === 'ADVANCED') return 'A';
  if (r === 'AA' || r === 'OPEN' || r === 'AA / OPEN' || r === 'VARSITY') return 'AA / OPEN';
  return '';
};

export const TournamentPlayerJoinView: React.FC<TournamentPlayerJoinViewProps> = ({
  tournamentSlug,
}) => {
  const { tr, withLang } = useTournamentLang();
  const [searchParams] = useSearchParams();
  const initialTeamCode = (searchParams.get('team') || '').trim().toUpperCase();

  const [teamCode, setTeamCode] = useState(initialTeamCode);
  const [loading, setLoading] = useState(Boolean(initialTeamCode));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [joinInfo, setJoinInfo] = useState<Awaited<
    ReturnType<typeof tournamentService.getTeamJoinInfo>
  > | null>(null);
  const [logoImgError, setLogoImgError] = useState(false);

  // DVA Squad quick-fill state (only active for DVA teams)
  const [squadPlayers, setSquadPlayers] = useState<Player[]>([]);
  const [squadLoading, setSquadLoading] = useState(false);
  const [squadQuery, setSquadQuery] = useState('');
  const [squadOpen, setSquadOpen] = useState(false);
  const [selectedSquadPlayer, setSelectedSquadPlayer] = useState<Player | null>(null);
  const squadPickerRef = useRef<HTMLDivElement | null>(null);
  const positionPickerRef = useRef<HTMLDivElement | null>(null);
  const jerseyInputRef = useRef<HTMLInputElement | null>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const [positionOpen, setPositionOpen] = useState(false);

  const isDvaTeam = Boolean(
    joinInfo &&
      (/\bdva\b/i.test(joinInfo.team.name) ||
        /\bdva\b/i.test(joinInfo.team.schoolName || '') ||
        /^D(?:VA|J|S|Y)\d*$/i.test((joinInfo.team.shortName || '').trim()) ||
        /^D(?:VA|J|S|Y)\d*$/i.test((joinInfo.team.inviteCode || '').trim()))
  );

  const preferredSquad = useMemo<PlayerLevel | null>(() => {
    const label = `${joinInfo?.team.name || ''} ${joinInfo?.team.shortName || ''} ${joinInfo?.team.inviteCode || ''}`.toLowerCase();
    if (/\bsenior\b|\bds\d*\b/.test(label)) return 'SENIOR';
    if (/\byouth\b|\bkid\b|\bdy\d*\b/.test(label)) return 'YOUTH';
    if (/\bjunior\b|\bdj\d*\b/.test(label)) return 'JUNIOR';
    return null;
  }, [joinInfo?.team.name, joinInfo?.team.shortName, joinInfo?.team.inviteCode]);

  useEffect(() => {
    if (!isDvaTeam) {
      setSquadPlayers([]);
      setSelectedSquadPlayer(null);
      setSquadQuery('');
      setSquadOpen(false);
      setAvatarUrl('');
      return;
    }
    let cancelled = false;
    const cached = playerService.getCachedPlayers();
    if (cached?.data?.length) {
      setSquadPlayers(cached.data.filter((p) => p.isActive !== false));
    }
    if (!cached || cached.isStale) {
      setSquadLoading(!cached);
      void playerService
        .getPlayers({ forceRefresh: Boolean(cached?.isStale) })
        .then((rows) => {
          if (!cancelled && Array.isArray(rows)) {
            setSquadPlayers(rows.filter((p) => p.isActive !== false));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setSquadLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [isDvaTeam]);

  useEffect(() => {
    if (!positionOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (positionPickerRef.current && !positionPickerRef.current.contains(e.target as Node)) {
        setPositionOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPositionOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [positionOpen]);

  useEffect(() => {
    if (!squadOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (squadPickerRef.current && !squadPickerRef.current.contains(e.target as Node)) {
        setSquadOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSquadOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [squadOpen]);

  const filteredSquadPlayers = useMemo(() => {
    const q = normalizeSearchText(squadQuery);
    const matches = q
      ? squadPlayers.filter(
          (p) =>
            matchAndScorePlayer(squadQuery, p.fullName) > 0 ||
            normalizeSearchText(`${p.jerseyNumber} ${p.position} ${p.level}`).includes(q)
        )
      : squadPlayers;
    return [...matches].sort((a, b) => {
      if (q) {
        const scoreDiff = matchAndScorePlayer(squadQuery, b.fullName) - matchAndScorePlayer(squadQuery, a.fullName);
        if (scoreDiff !== 0) return scoreDiff;
      }
      if (preferredSquad) {
        const squadDiff = Number(playerInSquad(b, preferredSquad)) - Number(playerInSquad(a, preferredSquad));
        if (squadDiff !== 0) return squadDiff;
      }
      return a.jerseyNumber - b.jerseyNumber || a.fullName.localeCompare(b.fullName);
    });
  }, [squadPlayers, squadQuery, preferredSquad]);

  useEffect(() => {
    setLogoImgError(false);
  }, [joinInfo?.team?.logoUrl]);

  // Athlete Required Form State (no photo upload required)
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<PlayerGender | ''>('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [countryCode, setCountryCode] = useState('VN');
  const [position, setPosition] = useState<VolleyballPosition>('OH');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [jerseyCheckState, setJerseyCheckState] = useState<'idle' | 'checking' | 'taken' | 'available'>('idle');
  const [jerseyCheckedNum, setJerseyCheckedNum] = useState<number | null>(null);
  const [jerseyToast, setJerseyToast] = useState<string | null>(null);
  const jerseyCheckSeqRef = useRef(0);
  const jerseyToastTimerRef = useRef<number | null>(null);

  const sortedTakenJerseys = useMemo(
    () => [...(joinInfo?.team.takenJerseyNumbers || [])].sort((a, b) => a - b),
    [joinInfo?.team.takenJerseyNumbers]
  );

  const takenJerseySet = useMemo(() => new Set(sortedTakenJerseys), [sortedTakenJerseys]);

  const parsedJerseyNum = jerseyNumber.trim() !== '' ? Number(jerseyNumber.trim()) : NaN;
  const isJerseyTakenImmediate =
    Number.isInteger(parsedJerseyNum) &&
    parsedJerseyNum >= 0 &&
    parsedJerseyNum <= 99 &&
    takenJerseySet.has(parsedJerseyNum);
  const isJerseyTaken = jerseyCheckState === 'taken';

  const triggerJerseyAlert = useCallback(
    (num: number) => {
      const msg = tr(
        `Số áo #${num} đã có người chọn trong đội này. Vui lòng đổi sang số khác!`,
        `Jersey #${num} is already taken in this team. Please choose another number!`
      );
      setJerseyCheckState('taken');
      setJerseyCheckedNum(num);
      setJerseyToast(msg);
      if (jerseyToastTimerRef.current) {
        window.clearTimeout(jerseyToastTimerRef.current);
      }
      jerseyToastTimerRef.current = window.setTimeout(() => {
        setJerseyToast(null);
        jerseyToastTimerRef.current = null;
      }, 5000);
    },
    [tr]
  );

  const verifyJerseyNumber = useCallback(
    async (rawVal: string) => {
      const trimmed = rawVal.trim();
      if (!trimmed || !joinInfo) {
        setJerseyCheckState('idle');
        setJerseyCheckedNum(null);
        setJerseyToast(null);
        return;
      }
      const num = Number(trimmed);
      if (!Number.isInteger(num) || num < 0 || num > 99) {
        setJerseyCheckState('idle');
        setJerseyCheckedNum(null);
        setJerseyToast(null);
        return;
      }

      const seq = ++jerseyCheckSeqRef.current;

      // 1. Immediate check against loaded roster list
      if (takenJerseySet.has(num)) {
        triggerJerseyAlert(num);
        return;
      }

      // 2. Double-check latest roster from API to catch concurrent registrations
      setJerseyCheckState('checking');
      try {
        const latest = await tournamentService.getTeamJoinInfo(tournamentSlug, joinInfo.team.inviteCode);
        if (seq !== jerseyCheckSeqRef.current) return;
        const latestTaken = latest?.team?.takenJerseyNumbers || [];
        if (Array.isArray(latestTaken)) {
          setJoinInfo((prev) =>
            prev
              ? {
                  ...prev,
                  team: {
                    ...prev.team,
                    takenJerseyNumbers: latestTaken,
                  },
                }
              : prev
          );
          if (latestTaken.includes(num)) {
            triggerJerseyAlert(num);
            return;
          }
        }
      } catch {
        // Fallback to local roster check if network hiccups
        if (seq !== jerseyCheckSeqRef.current) return;
      }

      setJerseyCheckState('available');
      setJerseyCheckedNum(num);
      setJerseyToast(null);
    },
    [joinInfo, takenJerseySet, tournamentSlug, triggerJerseyAlert]
  );

  // Debounced auto-check (1.1s after user stops typing)
  useEffect(() => {
    if (!joinInfo) return;
    const trimmed = jerseyNumber.trim();
    if (!trimmed) {
      jerseyCheckSeqRef.current += 1;
      setJerseyCheckState('idle');
      setJerseyCheckedNum(null);
      setJerseyToast(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void verifyJerseyNumber(trimmed);
    }, 1100);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jerseyNumber, joinInfo?.team.inviteCode]);

  useEffect(() => {
    return () => {
      if (jerseyToastTimerRef.current) {
        window.clearTimeout(jerseyToastTimerRef.current);
      }
    };
  }, []);

  const selectedPositionMeta = useMemo(
    () => POSITIONS.find((p) => p.code === position) || POSITIONS[0],
    [position]
  );
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');

  // Optional Physical & Social Info (never blocks submit)
  const [level, setLevel] = useState<TournamentPlayerLevel | ''>('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [spikeReachCm, setSpikeReachCm] = useState('');
  const [blockReachCm, setBlockReachCm] = useState('');
  const [instagram, setInstagram] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  const [waiverAccepted, setWaiverAccepted] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    fullName: string;
    teamName: string;
    teamShortName?: string;
    teamLogoUrl?: string | null;
    tournamentName: string;
    jerseyNumber: number;
    position: string;
    schoolName: string;
    countryCode: string;
    countryFlag: string;
    countryName: string;
  } | null>(null);

  const loadInvite = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setLoadError(null);
    try {
      const info = await tournamentService.getTeamJoinInfo(tournamentSlug, clean);
      setJoinInfo(info);
      setTeamCode(info.team.inviteCode);
      if (info.team.schoolName && !schoolName) {
        setSchoolName(info.team.schoolName);
      }
      // Suggest first free jersey number
      const taken = new Set(info.team.takenJerseyNumbers);
      for (let n = 1; n <= 99; n++) {
        if (!taken.has(n)) {
          setJerseyNumber(String(n));
          break;
        }
      }
    } catch (err: any) {
      setJoinInfo(null);
      setLoadError(err?.message || 'Invalid team invite code. Please check with your team captain.');
    } finally {
      setLoading(false);
    }
  };

  const applySquadPlayer = (p: Player) => {
    setSelectedSquadPlayer(p);
    setSquadQuery(p.fullName);
    setSquadOpen(false);
    setSubmitError(null);

    if (p.fullName) setFullName(p.fullName);
    if (p.gender === 'MALE' || p.gender === 'FEMALE') setGender(p.gender);
    const rawDob = (p as Player & { dateOfBirth?: string }).dateOfBirth;
    if (typeof rawDob === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDob.trim())) {
      setDateOfBirth(rawDob.trim());
    }
    setSchoolName('DVA');
    const resolvedCountry = (p.countryCode || 'VN').trim().toUpperCase();
    setCountryCode(getCountryByCode(resolvedCountry) ? resolvedCountry : 'VN');
    if (POSITIONS.some((pos) => pos.code === p.position)) {
      setPosition(p.position);
    }
    if (Number.isInteger(p.jerseyNumber) && p.jerseyNumber >= 0 && p.jerseyNumber <= 99) {
      setJerseyNumber(String(p.jerseyNumber));
    }
    if (Number.isFinite(p.height) && p.height >= 100 && p.height <= 250) {
      setHeightCm(String(p.height));
    }
    if (Number.isFinite(p.weight) && p.weight >= 25 && p.weight <= 200) {
      setWeightKg(String(p.weight));
    }
    if (Number.isFinite(p.spikeTouch) && p.spikeTouch >= 150 && p.spikeTouch <= 420) {
      setSpikeReachCm(String(p.spikeTouch));
    }
    if (Number.isFinite(p.blockTouch) && p.blockTouch >= 140 && p.blockTouch <= 400) {
      setBlockReachCm(String(p.blockTouch));
    }
    const mappedLevel = mapSquadRankToUsavLevel(p.skillRank);
    if (mappedLevel) setLevel(mappedLevel);
    setAvatarUrl((p.avatarUrl || '').trim());
  };

  useEffect(() => {
    if (initialTeamCode) {
      void loadInvite(initialTeamCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournamentSlug, initialTeamCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinInfo) return;
    setSubmitError(null);

    if (gender !== 'MALE' && gender !== 'FEMALE') {
      setSubmitError('Please select your gender (Male or Female).');
      return;
    }
    const cleanDob = dateOfBirth.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDob)) {
      setSubmitError('Please enter a valid Date of Birth.');
      return;
    }
    const parsedYear = Number(cleanDob.slice(0, 4));
    if (!Number.isInteger(parsedYear) || parsedYear < 1960 || parsedYear > 2018) {
      setSubmitError('Please enter a valid Date of Birth (year 1960–2018).');
      return;
    }
    if (joinInfo.tournament.minBirthYear && parsedYear < joinInfo.tournament.minBirthYear) {
      setSubmitError(
        `Eligibility requirement: Athletes must be born in ${joinInfo.tournament.minBirthYear} or later.`
      );
      return;
    }
    const parsedJersey = Number(jerseyNumber);
    if (!Number.isInteger(parsedJersey) || parsedJersey < 0 || parsedJersey > 99) {
      setSubmitError('Jersey number must be between 0 and 99.');
      return;
    }
    if (takenJerseySet.has(parsedJersey) || jerseyCheckState === 'taken') {
      triggerJerseyAlert(parsedJersey);
      setSubmitError(
        tr(
          `Số áo #${parsedJersey} đã có người chọn trong đội này. Vui lòng đổi sang số khác!`,
          `Jersey #${parsedJersey} is already taken in this team. Please choose another number!`
        )
      );
      jerseyInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      jerseyInputRef.current?.focus();
      return;
    }
    const parseOptNum = (raw: string, min: number, max: number, label: string): number | undefined | null => {
      const t = raw.trim();
      if (!t) return undefined;
      const n = Number(t);
      if (!Number.isFinite(n) || n < min || n > max) {
        setSubmitError(`${label} must be between ${min} and ${max} (or leave blank).`);
        return null;
      }
      return n;
    };
    const optHeight = parseOptNum(heightCm, 100, 250, 'Height (cm)');
    if (optHeight === null) return;
    const optWeight = parseOptNum(weightKg, 25, 200, 'Weight (kg)');
    if (optWeight === null) return;
    const optSpike = parseOptNum(spikeReachCm, 150, 420, 'Spike Reach (cm)');
    if (optSpike === null) return;
    const optBlock = parseOptNum(blockReachCm, 140, 400, 'Block Reach (cm)');
    if (optBlock === null) return;

    if (!waiverAccepted) {
      setSubmitError('Please confirm the Health Declaration & Liability Waiver to continue.');
      return;
    }
    if (!termsAgreed) {
      setTermsError(true);
      return;
    }

    setSubmitting(true);
    try {
      const res = await tournamentService.submitPlayerJoin(tournamentSlug, {
        teamCode: joinInfo.team.inviteCode,
        fullName: fullName.trim(),
        gender,
        dateOfBirth: cleanDob,
        birthYear: parsedYear,
        ...(schoolName.trim() ? { schoolName: schoolName.trim() } : {}),
        countryCode,
        nationality: countryCode,
        position,
        jerseyNumber: parsedJersey,
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        guardianName: guardianName.trim() || undefined,
        ...(emergencyContactPhone.trim()
          ? {
              guardianPhone: emergencyContactPhone.trim(),
              emergencyContactPhone: emergencyContactPhone.trim(),
            }
          : {}),
        ...(level ? { level } : {}),
        ...(optHeight !== undefined ? { heightCm: optHeight } : {}),
        ...(optWeight !== undefined ? { weightKg: optWeight } : {}),
        ...(optSpike !== undefined ? { spikeReachCm: optSpike } : {}),
        ...(optBlock !== undefined ? { blockReachCm: optBlock } : {}),
        ...(instagram.trim() ? { instagram: instagram.trim() } : {}),
        ...(selectedSquadPlayer?.id ? { linkedPlayerId: selectedSquadPlayer.id } : {}),
        ...(avatarUrl ? { avatarUrl } : {}),
        waiverAccepted: true,
        marketingOptIn,
      });
      const resolvedCode = (res.player.countryCode || countryCode || 'VN').toUpperCase();
      const countryMeta = getCountryByCode(resolvedCode);
      setSubmittedResult({
        fullName: res.player.fullName || fullName.trim(),
        teamName: res.teamName,
        teamShortName: joinInfo.team.shortName,
        teamLogoUrl: joinInfo.team.logoUrl ?? null,
        tournamentName: res.tournamentName,
        jerseyNumber: res.player.jerseyNumber,
        position: res.player.position,
        schoolName: res.player.schoolName || schoolName.trim(),
        countryCode: resolvedCode,
        countryFlag: res.player.countryFlag || countryMeta?.flag || '🌐',
        countryName: countryMeta?.name || resolvedCode,
      });
      // Clear sensitive fields from client memory immediately after submission
      setPhone('');
      setEmail('');
      setDateOfBirth('');
      setEmergencyContactPhone('');
      setGuardianName('');
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to complete registration. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!submittedResult) return;
    requestAnimationFrame(() => {
      if (successRef.current) {
        successRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }, [submittedResult]);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#F97316] mx-auto" />
        <p className="text-xs text-slate-400">{tr('Đang kiểm tra mã mời của đội...', 'Verifying team invite link...')}</p>
      </div>
    );
  }

  if (submittedResult) {
    const submittedLogo = submittedResult.teamLogoUrl
      ? optimizeCloudinaryLogoUrl(submittedResult.teamLogoUrl, 128)
      : '';
    return (
      <div
        ref={successRef}
        className="scroll-mt-24 max-w-xl mx-auto rounded-2xl sm:rounded-3xl bg-[#0F1420] border border-emerald-500/35 shadow-2xl overflow-hidden text-white"
      >
        <div className="px-4 py-5 sm:px-6 sm:py-6 bg-emerald-950/35 border-b border-emerald-500/20 text-center space-y-2.5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-center mx-auto text-emerald-300">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-bold uppercase tracking-wider text-orange-300">
            {submittedResult.tournamentName}
          </div>
          <h2 className="font-heading font-black text-lg sm:text-2xl text-white">
            Đăng Ký Thành Công · Registration Submitted
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Public-only athlete summary card */}
          <div className="rounded-2xl bg-[#090D16] border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-left text-xs">
            <div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Họ và tên · Full Name
              </div>
              <div className="mt-0.5 font-heading font-black text-sm text-white break-words">
                {submittedResult.fullName}
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Tên đội · Team
              </div>
              <div className="mt-1 flex items-center gap-2 font-bold text-sm text-orange-300">
                {submittedLogo && (
                  <img
                    src={submittedLogo}
                    alt={submittedResult.teamName}
                    className="w-6 h-6 rounded-lg object-cover border border-white/15 bg-white/[0.05] shrink-0"
                  />
                )}
                <span className="truncate">{submittedResult.teamName}</span>
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Vị trí • Số áo · Position • Jersey
              </div>
              <div className="mt-1 flex items-center gap-2 font-bold text-white">
                <span className="px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-400/35 text-orange-200 text-[11px]">
                  {submittedResult.position}
                </span>
                <span className="text-slate-500">•</span>
                <span className="font-mono font-black text-amber-300 text-sm">
                  #{submittedResult.jerseyNumber}
                </span>
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Trường học • Quốc tịch · School • Nationality
              </div>
              <div className="mt-0.5 font-semibold text-slate-200 flex flex-wrap items-center gap-1.5">
                <span>{submittedResult.schoolName || '—'}</span>
                <span className="text-slate-500">•</span>
                <span className="inline-flex items-center gap-1 font-mono text-sky-300">
                  <span>{submittedResult.countryFlag}</span>
                  <span>{submittedResult.countryName} ({submittedResult.countryCode})</span>
                </span>
              </div>
            </div>
          </div>

          {/* Bilingual VI / EN Next-Step Notice */}
          <div className="rounded-2xl bg-sky-950/30 border border-sky-500/30 p-4 text-left space-y-2.5 text-xs leading-relaxed">
            <p className="text-slate-100">
              <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[10px] font-bold">
                VI
              </span>
              Đăng ký thành công! <strong className="text-white">Nathan</strong> sẽ xem xét và gửi email thông báo kết quả duyệt tham gia giải tới hộp thư của bạn.
            </p>
            <p className="text-slate-300 border-t border-white/10 pt-2">
              <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-white/10 text-slate-300 font-mono text-[10px] font-bold">
                EN
              </span>
              Registration submitted! <strong className="text-white">Nathan</strong> will review your entry and send the approval result to your email soon.
            </p>
          </div>

          <div className="rounded-2xl bg-amber-950/25 border border-amber-500/30 p-3.5 text-left text-[11px] text-amber-200/90 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-slate-300">
              Vui lòng mang theo <strong className="text-amber-200">Thẻ Học Sinh / Sinh Viên (Student ID Card)</strong> khi check-in trước giờ khai mạc 30 phút. Thông tin liên hệ và ngày sinh của bạn được bảo mật tuyệt đối.
            </p>
          </div>

          <div className="pt-1 text-center">
            <Link
              to={withLang(`/tournaments/${tournamentSlug}`)}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-bold text-xs transition-all"
            >
              {tr('Quay lại Trang Giải Đấu', 'Back to Tournament Hub')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const teamInitials = joinInfo
    ? (joinInfo.team.shortName || '').replace(/\s+/g, '').slice(0, 4).toUpperCase() ||
      (joinInfo.team.name || 'DVA')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w[0])
        .join('')
        .slice(0, 3)
        .toUpperCase() ||
      'TM'
    : 'TM';
  const resolvedTeamLogoUrl =
    joinInfo?.team?.logoUrl && !logoImgError
      ? optimizeCloudinaryLogoUrl(joinInfo.team.logoUrl, 192)
      : '';

  return (
    <div className="max-w-2xl mx-auto space-y-4 sm:space-y-5 w-full min-w-0">
      {/* Code Entry Fallback when ?team= is missing or invalid */}
      {!joinInfo && (
        <div className="rounded-2xl sm:rounded-3xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] p-4 sm:p-6 space-y-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-orange-500/15 border border-orange-400/35 flex items-center justify-center text-orange-300 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-heading font-black text-base sm:text-lg text-white">
                {tr('Đăng Ký VĐV Vào Đội', 'Athlete Team Registration')}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                {tr(
                  'Nhập Mã Đội (Team Code) do Đội trưởng cung cấp để mở biểu mẫu đăng ký thành viên.',
                  'Enter the private Team Code provided by your Team Captain to unlock your team form.'
                )}
              </p>
            </div>
          </div>

          {loadError && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-700 text-red-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={teamCode}
              onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
              placeholder={tr('Nhập Mã Đội (VD: DJ1)', 'Enter Team Code (e.g. BIS1)')}
              className={`flex-1 min-w-0 min-h-[44px] px-4 py-2.5 font-mono uppercase text-[16px] sm:text-sm ${JOIN_FIELD_CLS}`}
            />
            <button
              type="button"
              onClick={() => void loadInvite(teamCode)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white font-bold text-xs cursor-pointer shrink-0"
            >
              {tr('Xác thực Mã', 'Verify Code')}
            </button>
          </div>
        </div>
      )}

      {/* Floating Toast Alert for Duplicate Jersey Number */}
      {jerseyToast && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-[calc(4.75rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[70] w-[calc(100vw-1.5rem)] max-w-md rounded-2xl bg-[#1A0D10]/95 backdrop-blur-xl border border-red-500/60 shadow-[0_18px_48px_rgba(0,0,0,0.75)] px-4 py-3 text-red-100 flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 duration-200"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <p className="text-xs font-semibold leading-snug flex-1">{jerseyToast}</p>
          <button
            type="button"
            onClick={() => setJerseyToast(null)}
            aria-label="Close alert"
            className="text-red-300/80 hover:text-white p-0.5 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Pre-Selected Team Athlete Form */}
      {joinInfo && (
        <div className="rounded-2xl sm:rounded-3xl bg-white/[0.03] backdrop-blur-md border border-white/[0.08] overflow-hidden">
          <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-white/10 bg-white/[0.02] flex items-center gap-3.5 sm:gap-4">
            {resolvedTeamLogoUrl ? (
              <img
                src={resolvedTeamLogoUrl}
                alt={`${joinInfo.team.name} logo`}
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setLogoImgError(true)}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-white/15 bg-white/[0.05] shadow-lg shrink-0"
              />
            ) : (
              <div
                title={joinInfo.team.name}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border border-orange-400/35 bg-gradient-to-br from-[#8B0000]/80 via-[#7C2D12]/70 to-[#0B0F19] shadow-lg shrink-0 flex flex-col items-center justify-center gap-0.5 select-none"
              >
                <Shield className="w-3.5 h-3.5 text-orange-300/80" />
                <span className="font-athletic font-black text-xs sm:text-sm text-white tracking-tight leading-none">
                  {teamInitials}
                </span>
              </div>
            )}

            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-700/60 text-emerald-300 font-mono text-[10px] font-bold">
                  TEAM CODE: {joinInfo.team.inviteCode}
                </span>
                {joinInfo.tournament.minBirthYear && (
                  <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/60 text-amber-300 text-[10px] font-bold">
                    Born {joinInfo.tournament.minBirthYear}+ Only
                  </span>
                )}
                {getRequiredFemalesPerTeam(joinInfo.tournament) > 0 && (() => {
                  const reqF = getRequiredFemalesPerTeam(joinInfo.tournament);
                  const curF = joinInfo.team.femalePlayersCount ?? 0;
                  const met = curF >= reqF;
                  return (
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${met ? 'bg-emerald-950/80 border-emerald-700/60 text-emerald-300' : 'bg-amber-950/80 border-amber-500/50 text-amber-300'}`}>
                      {met ? `Đủ ĐK Nữ (${curF} Nữ)` : `Thiếu ${reqF - curF} Nữ / Needs ${reqF - curF} Female`}
                    </span>
                  );
                })()}
              </div>
              <h2 className="font-heading font-black text-lg sm:text-xl text-white leading-snug break-words">
                {tr('Tham Gia Đội:', 'Join Team:')} <span className="text-orange-400">{joinInfo.team.name}</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400">
                {joinInfo.tournament.name} · {joinInfo.team.currentPlayersCount}/{joinInfo.tournament.maxSquadSize}{' '}
                {tr('VĐV đã đăng ký', 'athletes registered')}
              </p>
            </div>
          </div>

          {joinInfo.tournament.isRosterLocked || !joinInfo.tournament.isRegistrationOpen ? (
            <div className="p-6 sm:p-8 text-center space-y-3">
              <Lock className="w-10 h-10 text-amber-400 mx-auto" />
              <h3 className="font-heading font-black text-base text-white">Roster Registration Closed</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Official rosters are currently locked or registration has closed for this tournament. Please contact your team captain or the Organizing Committee.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs">
              {submitError && (
                <div className="p-3 rounded-xl bg-red-950/60 border border-red-700 text-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

                {/* Locked Team Display */}
              <div className="p-3.5 rounded-2xl bg-[#0B0F19] border border-emerald-500/30 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    {tr('Đội Đăng Ký (Đã Khóa)', 'Assigned Team (Locked)')}
                  </span>
                  <span className="font-bold text-sm text-white block truncate">
                    {joinInfo.team.name} {joinInfo.team.shortName ? `(${joinInfo.team.shortName})` : ''}
                  </span>
                </div>
                <ClipboardCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              </div>

              {/* Quick Fill from DVA Squad (DVA teams only) */}
              {isDvaTeam && (
                <div
                  ref={squadPickerRef}
                  className="relative bg-white/[0.04] border border-white/10 rounded-xl p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="dva-squad-quick-pick"
                      className="text-[11px] font-bold text-orange-300 flex items-center gap-1.5"
                    >
                      <Users className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                      <span>{tr('Chọn nhanh từ DVA Squad', 'Quick Fill from DVA Squad')}</span>
                    </label>
                    {selectedSquadPlayer ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>{tr('Đã điền tự động · Có thể sửa tay', 'Auto-filled · Editable')}</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        {tr('Tùy chọn · Tự điền hồ sơ có sẵn', 'Optional · Autofill profile')}
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="dva-squad-quick-pick"
                      type="text"
                      autoComplete="off"
                      value={squadQuery}
                      onFocus={() => setSquadOpen(true)}
                      onChange={(e) => {
                        setSquadQuery(e.target.value);
                        setSquadOpen(true);
                        if (selectedSquadPlayer && e.target.value !== selectedSquadPlayer.fullName) {
                          setSelectedSquadPlayer(null);
                          setAvatarUrl('');
                        }
                      }}
                      placeholder={
                        squadLoading
                          ? tr('Đang tải danh sách DVA Squad...', 'Loading DVA Squad...')
                          : tr('Tìm tên hoặc số áo thành viên DVA...', 'Search DVA member name or jersey #...')
                      }
                      className={`w-full min-w-0 min-h-[42px] sm:min-h-[38px] pl-9 pr-14 py-2 text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                      {squadQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setSquadQuery('');
                            setSelectedSquadPlayer(null);
                            setAvatarUrl('');
                            setSquadOpen(true);
                          }}
                          aria-label={tr('Xóa tìm kiếm', 'Clear search')}
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSquadOpen((prev) => !prev)}
                        aria-label={tr('Mở danh sách DVA Squad', 'Toggle DVA Squad list')}
                        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        {squadLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-400" />
                        ) : (
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${squadOpen ? 'rotate-180 text-orange-400' : ''}`}
                          />
                        )}
                      </button>
                    </div>
                  </div>

                  {squadOpen && (
                    <div
                      role="listbox"
                      aria-label={tr('Danh sách DVA Squad', 'DVA Squad Roster')}
                      className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-60 overflow-y-auto rounded-xl bg-[#0B0F19]/98 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-1.5 space-y-0.5"
                    >
                      {squadLoading && filteredSquadPlayers.length === 0 ? (
                        <div className="py-4 text-center text-[11px] text-slate-400 flex items-center justify-center gap-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-400" />
                          <span>{tr('Đang tải DVA Squad...', 'Loading DVA Squad...')}</span>
                        </div>
                      ) : filteredSquadPlayers.length === 0 ? (
                        <div className="py-4 text-center text-[11px] text-slate-400">
                          {tr('Không tìm thấy thành viên phù hợp — bạn có thể nhập tay bên dưới.', 'No matching member — you can fill in manually below.')}
                        </div>
                      ) : (
                        filteredSquadPlayers.map((p) => {
                          const isSelected = selectedSquadPlayer?.id === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => applySquadPlayer(p)}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-orange-500/20 border border-orange-400/40 text-white'
                                  : 'hover:bg-white/[0.07] text-slate-200 border border-transparent'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/10 font-mono font-black text-[11px] text-amber-300 flex items-center justify-center shrink-0">
                                  #{p.jerseyNumber}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-bold text-xs text-white truncate flex items-center gap-1.5">
                                    <span className="truncate">{p.fullName}</span>
                                    {p.gender === 'MALE' && <GenderIcon gender="MALE" className="w-3.5 h-3.5 text-sky-400" />}
                                    {p.gender === 'FEMALE' && <GenderIcon gender="FEMALE" className="w-3.5 h-3.5 text-pink-400" />}
                                  </div>
                                  <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                                    <span>{p.level}</span>
                                    {p.height ? <span>· {p.height}cm</span> : null}
                                  </div>
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-400/30 text-orange-200 font-mono font-bold text-[10px] shrink-0">
                                {p.position}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Section 1: Required Information */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/10">
                  <span className="font-heading font-black text-xs uppercase tracking-wider text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-orange-500 text-white text-[10px] inline-flex items-center justify-center font-black shrink-0">1</span>
                    <span>{tr('Thông Tin Bắt Buộc', 'Required Information')}</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2 min-w-0">
                    <label className={JOIN_LABEL_CLS}>
                      {tr('Họ và tên VĐV *', 'Full Name *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={tr('Nhập họ và tên đầy đủ', 'Athlete Full Name')}
                      className={`w-full min-w-0 min-h-[44px] sm:min-h-[40px] px-3.5 py-2.5 text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={JOIN_LABEL_CLS}>
                      {tr('Giới tính *', 'Gender *')}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {([
                        { value: 'MALE' as const, label: tr('Nam', 'Male') },
                        { value: 'FEMALE' as const, label: tr('Nữ', 'Female') },
                      ]).map((opt) => {
                        const isActive = gender === opt.value;
                        const isFemale = opt.value === 'FEMALE';
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => { setGender(opt.value); if (submitError) setSubmitError(null); }}
                            className={`min-h-[44px] px-2.5 sm:px-3 py-2.5 rounded-xl border font-bold text-xs inline-flex items-center justify-center gap-1.5 leading-none whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 ${
                              isActive
                                ? isFemale
                                  ? 'bg-pink-500/15 border-pink-400/40 text-pink-400'
                                  : 'bg-sky-500/15 border-sky-400/40 text-sky-400'
                                : isFemale
                                  ? 'bg-white/[0.06] border-white/15 text-pink-400 hover:bg-pink-500/10 hover:border-pink-400/35'
                                  : 'bg-white/[0.06] border-white/15 text-sky-400 hover:bg-sky-500/10 hover:border-sky-400/35'
                            }`}
                          >
                            <GenderIcon gender={opt.value} className="w-4 h-4" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <label className={JOIN_LABEL_CLS}>
                      {tr('Ngày sinh *', 'Date of Birth *')}{' '}
                      {joinInfo.tournament.minBirthYear ? `(${joinInfo.tournament.minBirthYear}+)` : ''}
                    </label>
                    <div className="relative w-full rounded-xl bg-[#14171f]/90 border border-white/12 hover:bg-white/[0.08] hover:border-white/25 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20 transition-colors">
                      {!dateOfBirth && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-3.5 right-10 flex items-center font-mono text-sm sm:text-xs text-slate-400 select-none"
                        >
                          DD / MM / YYYY
                        </span>
                      )}
                      <input
                        type="date"
                        required
                        min={joinInfo.tournament.minBirthYear ? `${joinInfo.tournament.minBirthYear}-01-01` : '1960-01-01'}
                        max="2018-12-31"
                        value={dateOfBirth}
                        onChange={(e) => {
                          setDateOfBirth(e.target.value);
                          if (submitError) setSubmitError(null);
                        }}
                        className={`block w-full min-w-0 max-w-full min-h-[44px] sm:min-h-[40px] pl-3.5 pr-10 py-2.5 bg-transparent rounded-xl font-mono text-[16px] sm:text-xs text-left [color-scheme:dark] appearance-none focus:outline-none cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:cursor-pointer ${
                          dateOfBirth
                            ? 'text-white'
                            : 'text-transparent [&::-webkit-datetime-edit]:opacity-0'
                        }`}
                      />
                      <Calendar
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 shrink-0"
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      {tr('Bảo mật tuyệt đối — chỉ BTC đối soát.', 'Kept strictly private — SUPERADMIN audit only.')}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="min-w-0">
                    <label className={JOIN_LABEL_CLS}>
                      {tr('Trường học / CLB', 'School / Club')}{' '}
                      <span className="text-slate-400 font-normal">({tr('Không bắt buộc', 'Optional')})</span>
                    </label>
                    <input
                      type="text"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder={tr('VD: BIS Hanoi / UNIS / Đội tự do', 'e.g. BIS Hanoi / UNIS / Open Club')}
                      className={`w-full min-w-0 min-h-[44px] sm:min-h-[40px] px-3.5 py-2.5 text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={JOIN_LABEL_CLS}>
                      {tr('Quốc tịch *', 'Nationality *')}
                    </label>
                    <CountrySelect
                      value={countryCode}
                      onChange={(c) => setCountryCode(c.code)}
                      triggerClassName="min-h-[44px] sm:min-h-[40px] bg-white/[0.06] border-white/15 hover:bg-white/[0.08] hover:border-white/25 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div ref={positionPickerRef} className="relative min-w-0">
                    <label className={JOIN_LABEL_CLS}>
                      {tr('Vị trí thi đấu *', 'Primary Position *')}
                    </label>
                    <button
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={positionOpen}
                      aria-label={tr('Vị trí thi đấu', 'Primary Position')}
                      onClick={() => setPositionOpen((prev) => !prev)}
                      className="w-full min-w-0 min-h-[44px] sm:min-h-[40px] px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/15 hover:bg-white/[0.08] hover:border-white/25 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-md bg-orange-500/15 border border-orange-400/30 text-orange-300 font-mono font-bold text-[11px] shrink-0 leading-none">
                          {selectedPositionMeta.code}
                        </span>
                        <span className="text-sm sm:text-xs font-medium text-white truncate">
                          {selectedPositionMeta.name}
                        </span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                          positionOpen ? 'rotate-180 text-orange-400' : ''
                        }`}
                      />
                    </button>

                    {positionOpen && (
                      <div
                        role="listbox"
                        aria-label={tr('Chọn vị trí thi đấu', 'Select primary position')}
                        className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-[#12161f]/95 backdrop-blur-xl border border-white/12 shadow-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150"
                      >
                        {POSITIONS.map((pos) => {
                          const isSelected = pos.code === position;
                          return (
                            <button
                              key={pos.code}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                setPosition(pos.code);
                                setPositionOpen(false);
                              }}
                              className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-orange-500/15 border border-orange-400/35 text-white'
                                  : 'border border-transparent text-slate-200 hover:bg-white/[0.07] hover:text-white'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={`px-2 py-0.5 rounded-md font-mono font-bold text-[11px] shrink-0 leading-none border ${
                                    isSelected
                                      ? 'bg-orange-500/25 border-orange-400/45 text-orange-200'
                                      : 'bg-white/[0.06] border-white/12 text-slate-300'
                                  }`}
                                >
                                  {pos.code}
                                </span>
                                <span className="text-xs font-semibold truncate">{pos.name}</span>
                              </span>
                              {isSelected && <Check className="w-4 h-4 text-orange-400 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <label className={JOIN_LABEL_CLS}>
                      {tr('Số áo thi đấu (0–99) *', 'Jersey Number (0–99) *')}
                    </label>
                    <div className="relative">
                      <input
                        ref={jerseyInputRef}
                        type="number"
                        inputMode="numeric"
                        required
                        min={0}
                        max={99}
                        aria-invalid={isJerseyTaken}
                        value={jerseyNumber}
                        onChange={(e) => {
                          setJerseyNumber(e.target.value);
                          jerseyCheckSeqRef.current += 1;
                          setJerseyCheckState('idle');
                          setJerseyToast(null);
                          if (submitError) setSubmitError(null);
                        }}
                        onBlur={(e) => {
                          if (e.target.value.trim()) {
                            void verifyJerseyNumber(e.target.value);
                          }
                        }}
                        placeholder="e.g. 7"
                        className={`w-full min-w-0 min-h-[44px] sm:min-h-[40px] pl-3.5 pr-9 py-2.5 font-mono text-[16px] sm:text-xs rounded-xl bg-white/[0.06] border text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                          isJerseyTaken
                            ? 'border-red-500/70 focus:border-red-500 focus:ring-red-500/40'
                            : jerseyCheckState === 'available'
                              ? 'border-emerald-500/45 focus:border-emerald-400 focus:ring-emerald-500/20'
                              : 'border-white/15 hover:bg-white/[0.08] hover:border-white/25 focus:border-orange-500 focus:ring-orange-500/20'
                        }`}
                      />
                      {jerseyCheckState === 'checking' && (
                        <Loader2
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 animate-spin"
                        />
                      )}
                      {jerseyCheckState === 'available' && (
                        <CheckCircle2
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400"
                        />
                      )}
                      {isJerseyTaken && (
                        <AlertCircle
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-red-400"
                        />
                      )}
                    </div>
                    {isJerseyTaken && (
                      <div
                        role="alert"
                        className="mt-1.5 flex items-start gap-1.5 text-[11px] font-medium text-red-400 leading-snug"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          {tr(
                            `Số áo #${jerseyCheckedNum ?? parsedJerseyNum} đã có người chọn trong đội này. Vui lòng đổi sang số khác!`,
                            `Jersey #${jerseyCheckedNum ?? parsedJerseyNum} is already taken in this team. Please choose another number!`
                          )}
                        </span>
                      </div>
                    )}
                    {sortedTakenJerseys.length > 0 && (
                      <span className="text-[10px] text-slate-500 mt-1 block break-words">
                        {tr('Đã sử dụng', 'Taken')}: {sortedTakenJerseys.map((n) => `#${n}`).join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Private Contact & Emergency Guardian */}
                <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-start sm:items-center gap-1.5 text-[11px] font-bold text-sky-300 leading-snug">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
                    <span>Private Contact &amp; Emergency Guardian (Hidden from Public, ADMIN &amp; REF)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="min-w-0">
                      <label className={JOIN_LABEL_CLS}>Athlete Phone / Zalo *</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912345678"
                        className={`w-full min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <label className={JOIN_LABEL_CLS}>Athlete Email *</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="athlete@school.edu.vn"
                        className={`w-full min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <label className={JOIN_LABEL_CLS}>Emergency Guardian Phone <span className="text-slate-400 font-normal">(Optional)</span></label>
                      <input
                        type="tel"
                        value={emergencyContactPhone}
                        onChange={(e) => setEmergencyContactPhone(e.target.value)}
                        placeholder="Emergency Parent / Guardian Phone"
                        className={`w-full min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <label className={JOIN_LABEL_CLS}>Parent / Guardian Name <span className="text-slate-400 font-normal">(Optional)</span></label>
                      <input
                        type="text"
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder="Parent or Legal Guardian Name"
                        className={`w-full min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Optional Physical & Social Info (Never Blocks Submit) */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.025] border border-white/[0.08] space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-heading font-bold text-xs text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>Thông tin thể hình &amp; MXH (Không bắt buộc / Optional)</span>
                  </span>
                  <span className="text-[10px] text-slate-400">Có thể bỏ trống</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="col-span-2 sm:col-span-1 min-w-0">
                    <label className={JOIN_LABEL_CLS}>Level (Trình độ)</label>
                    <CustomDropdown
                      value={level}
                      options={USAV_LEVEL_OPTIONS}
                      onChange={(val) => setLevel(val as TournamentPlayerLevel | '')}
                      placeholder="— Optional —"
                      ariaLabel="Level (Trình độ)"
                      className="min-h-[44px] sm:min-h-[38px] !bg-white/[0.06] border-white/15 hover:!bg-white/[0.08] hover:border-white/25 focus-visible:border-orange-500"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={JOIN_LABEL_CLS}>Height (cm)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      placeholder="e.g. 178"
                      className={`w-full min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={JOIN_LABEL_CLS}>Weight (kg)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      placeholder="e.g. 68"
                      className={`w-full min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={JOIN_LABEL_CLS}>Spike Reach (cm)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={spikeReachCm}
                      onChange={(e) => setSpikeReachCm(e.target.value)}
                      placeholder="e.g. 315"
                      className={`w-full min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={JOIN_LABEL_CLS}>Block Reach (cm)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={blockReachCm}
                      onChange={(e) => setBlockReachCm(e.target.value)}
                      placeholder="e.g. 300"
                      className={`w-full min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 min-w-0">
                    <label className="text-slate-200 text-xs font-medium mb-1 flex items-center gap-1">
                      <Instagram className="w-3 h-3 text-pink-400 shrink-0" />
                      <span>Instagram</span>
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="@username (tag highlight)"
                      className={`w-full min-w-0 min-h-[44px] sm:min-h-[38px] px-3 py-2 text-[16px] sm:text-xs ${JOIN_FIELD_CLS}`}
                    />
                  </div>
                </div>
              </div>

              {/* Health & Liability Waiver */}
              <label className="flex items-start gap-3 p-3.5 sm:p-4 rounded-2xl bg-amber-950/20 border border-amber-500/40 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={waiverAccepted}
                  onChange={(e) => setWaiverAccepted(e.target.checked)}
                  className="accent-[#F97316] w-4 h-4 mt-0.5 shrink-0"
                />
                <div className="space-y-0.5 min-w-0">
                  <span className="font-bold text-amber-200 block">
                    Health Declaration, Liability Waiver &amp; Student ID Pledge *
                  </span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    I confirm that I am physically fit to compete, have parental/guardian consent (if under 18), accept the tournament liability waiver, and will present my Student ID Card at morning check-in. No photo upload is required here.
                  </p>
                </div>
              </label>

              {/* Separate Voluntary Marketing Opt-In (Decree 91/2020 Compliant) */}
              <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.02] border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="accent-sky-400 w-4 h-4 mt-0.5 shrink-0"
                />
                <span className="text-[11px] text-slate-400 leading-relaxed">
                  (Optional) Subscribe to DVA Volleyball Club updates for new jersey/gear drops and open training invitations. You can unsubscribe at any time.
                </span>
              </label>

              {/* Terms & Policy Consent (online.gov.vn compliance) */}
              <TermsConsentCheckbox
                checked={termsAgreed}
                onChange={(v) => { setTermsAgreed(v); if (v) setTermsError(false); }}
                error={termsError}
              />

              <button
                type="submit"
                disabled={submitting || !waiverAccepted || !termsAgreed || isJerseyTaken || isJerseyTakenImmediate}
                className="w-full min-h-[48px] py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-center leading-tight"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                <span>{tr('Gửi Đăng Ký Vận Động Viên', 'Submit Athlete Registration')}</span>
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
