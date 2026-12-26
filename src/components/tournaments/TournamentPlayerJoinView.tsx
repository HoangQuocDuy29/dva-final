import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Instagram,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { PlayerGender, TournamentPlayerLevel, VolleyballPosition } from '../../types';
import { getRequiredFemalesPerTeam } from '../../shared/tournaments';
import { tournamentService } from '../../services/api';
import { CountrySelect } from '../common/CountrySelect';
import { getCountryByCode } from '../../data/countries';
import { TermsConsentCheckbox } from '../TermsConsentCheckbox';

interface TournamentPlayerJoinViewProps {
  tournamentSlug: string;
}

const POSITIONS: Array<{ code: VolleyballPosition; label: string }> = [
  { code: 'OH', label: 'OH — Outside Hitter' },
  { code: 'MB', label: 'MB — Middle Blocker' },
  { code: 'OP', label: 'OP — Opposite Hitter' },
  { code: 'S', label: 'S — Setter' },
  { code: 'L', label: 'L — Libero' },
];

const LEVELS: Array<{ value: TournamentPlayerLevel; label: string }> = [
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
  { value: 'VARSITY', label: 'Varsity' },
];

export const TournamentPlayerJoinView: React.FC<TournamentPlayerJoinViewProps> = ({
  tournamentSlug,
}) => {
  const [searchParams] = useSearchParams();
  const initialTeamCode = (searchParams.get('team') || '').trim().toUpperCase();

  const [teamCode, setTeamCode] = useState(initialTeamCode);
  const [loading, setLoading] = useState(Boolean(initialTeamCode));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [joinInfo, setJoinInfo] = useState<Awaited<
    ReturnType<typeof tournamentService.getTeamJoinInfo>
  > | null>(null);

  // Athlete Required Form State (no photo upload required)
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<PlayerGender | ''>('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [countryCode, setCountryCode] = useState('VN');
  const [position, setPosition] = useState<VolleyballPosition>('OH');
  const [jerseyNumber, setJerseyNumber] = useState('');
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

  const [waiverAccepted, setWaiverAccepted] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    fullName: string;
    teamName: string;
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
        guardianPhone: emergencyContactPhone.trim(),
        emergencyContactPhone: emergencyContactPhone.trim(),
        ...(level ? { level } : {}),
        ...(optHeight !== undefined ? { heightCm: optHeight } : {}),
        ...(optWeight !== undefined ? { weightKg: optWeight } : {}),
        ...(optSpike !== undefined ? { spikeReachCm: optSpike } : {}),
        ...(optBlock !== undefined ? { blockReachCm: optBlock } : {}),
        ...(instagram.trim() ? { instagram: instagram.trim() } : {}),
        waiverAccepted: true,
        marketingOptIn,
      });
      const resolvedCode = (res.player.countryCode || countryCode || 'VN').toUpperCase();
      const countryMeta = getCountryByCode(resolvedCode);
      setSubmittedResult({
        fullName: res.player.fullName || fullName.trim(),
        teamName: res.teamName,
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

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#F97316] mx-auto" />
        <p className="text-xs text-slate-400">Verifying team invite link...</p>
      </div>
    );
  }

  if (submittedResult) {
    return (
      <div className="max-w-xl mx-auto rounded-3xl bg-[#0F1420] border border-emerald-500/35 shadow-2xl overflow-hidden text-white">
        <div className="px-6 py-6 bg-emerald-950/35 border-b border-emerald-500/20 text-center space-y-2.5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-center mx-auto text-emerald-300">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-bold uppercase tracking-wider text-orange-300">
            {submittedResult.tournamentName}
          </div>
          <h2 className="font-heading font-black text-xl sm:text-2xl text-white">
            Đăng Ký Thành Công · Registration Submitted
          </h2>
        </div>

        <div className="p-6 space-y-5">
          {/* Public-only athlete summary card */}
          <div className="rounded-2xl bg-[#090D16] border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-left text-xs">
            <div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Họ và tên · Full Name
              </div>
              <div className="mt-0.5 font-heading font-black text-sm text-white">
                {submittedResult.fullName}
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                Tên đội · Team
              </div>
              <div className="mt-0.5 font-bold text-sm text-orange-300">
                {submittedResult.teamName}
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
              to={`/tournaments/${tournamentSlug}`}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-bold text-xs transition-all"
            >
              Back to Tournament Hub
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Code Entry Fallback when ?team= is missing or invalid */}
      {!joinInfo && (
        <div className="rounded-3xl bg-white/[0.04] backdrop-blur-md border border-white/10 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-orange-500/15 border border-orange-400/35 flex items-center justify-center text-orange-300">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-black text-lg text-white">Athlete Team Registration</h2>
              <p className="text-xs text-slate-400">
                Enter the private Team Code provided by your Team Captain to unlock your team form.
              </p>
            </div>
          </div>

          {loadError && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-700 text-red-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={teamCode}
              onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
              placeholder="Enter Team Code (e.g. BIS1)"
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white font-mono uppercase text-sm"
            />
            <button
              type="button"
              onClick={() => void loadInvite(teamCode)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white font-bold text-xs cursor-pointer"
            >
              Verify Code
            </button>
          </div>
        </div>
      )}

      {/* Main Pre-Selected Team Athlete Form */}
      {joinInfo && (
        <div className="rounded-3xl bg-white/[0.04] backdrop-blur-md border border-white/10 overflow-hidden">
          <div className="px-6 py-5 border-b border-white/10 bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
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
              <h2 className="font-heading font-black text-xl text-white">
                Join Team: <span className="text-orange-400">{joinInfo.team.name}</span>
              </h2>
              <p className="text-xs text-slate-400">
                {joinInfo.tournament.name} · {joinInfo.team.currentPlayersCount}/{joinInfo.tournament.maxSquadSize} athletes registered
              </p>
            </div>
          </div>

          {joinInfo.tournament.isRosterLocked || !joinInfo.tournament.isRegistrationOpen ? (
            <div className="p-8 text-center space-y-3">
              <Lock className="w-10 h-10 text-amber-400 mx-auto" />
              <h3 className="font-heading font-black text-base text-white">Roster Registration Closed</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Official rosters are currently locked or registration has closed for this tournament. Please contact your team captain or the Organizing Committee.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              {submitError && (
                <div className="p-3 rounded-xl bg-red-950/60 border border-red-700 text-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Locked Team Display */}
              <div className="p-3.5 rounded-2xl bg-[#0B0F19] border border-emerald-500/30 flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Assigned Team (Locked)</span>
                  <span className="font-bold text-sm text-white">
                    {joinInfo.team.name} {joinInfo.team.shortName ? `(${joinInfo.team.shortName})` : ''}
                  </span>
                </div>
                <ClipboardCheck className="w-5 h-5 text-emerald-400" />
              </div>

              {/* Section 1: Required Information */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/10">
                  <span className="font-heading font-black text-xs uppercase tracking-wider text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-orange-500 text-white text-[10px] inline-flex items-center justify-center font-black">1</span>
                    <span>Required Information (Bắt buộc)</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-slate-300 font-semibold mb-1">Full Name (Họ và tên) *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Athlete Full Name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white text-[16px] sm:text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Gender / Giới tính *</label>
                    <div className="grid grid-cols-2 gap-2">
                      {([
                        { value: 'MALE' as const, label: '♂ Male (Nam)' },
                        { value: 'FEMALE' as const, label: '♀ Female (Nữ)' },
                      ]).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => { setGender(opt.value); if (submitError) setSubmitError(null); }}
                          className={`px-3 py-2.5 rounded-xl border font-bold text-xs transition-colors cursor-pointer ${
                            gender === opt.value
                              ? opt.value === 'FEMALE'
                                ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                                : 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-[#0B0F19] border-white/15 text-slate-300 hover:border-white/30'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">
                      Date of Birth (Ngày sinh) * {joinInfo.tournament.minBirthYear ? `(${joinInfo.tournament.minBirthYear}+)` : ''}
                    </label>
                    <input
                      type="date"
                      required
                      min={joinInfo.tournament.minBirthYear ? `${joinInfo.tournament.minBirthYear}-01-01` : '1960-01-01'}
                      max="2018-12-31"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white font-mono text-[16px] sm:text-xs [color-scheme:dark]"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Kept strictly private — SUPERADMIN audit only.</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">
                      Trường học / Club <span className="text-slate-400 font-normal">(Không bắt buộc · Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder="VD: BIS Hanoi / UNIS / Đội tự do (có thể bỏ trống)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white text-[16px] sm:text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Nationality (Quốc tịch) *</label>
                    <CountrySelect value={countryCode} onChange={(c) => setCountryCode(c.code)} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Primary Position (Vị trí) *</label>
                    <select
                      value={position}
                      onChange={(e) => setPosition(e.target.value as VolleyballPosition)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white text-[16px] sm:text-xs"
                    >
                      {POSITIONS.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Jersey Number (Số áo 0–99) *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      max={99}
                      value={jerseyNumber}
                      onChange={(e) => setJerseyNumber(e.target.value)}
                      placeholder="e.g. 7"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white font-mono text-[16px] sm:text-xs"
                    />
                    {joinInfo.team.takenJerseyNumbers.length > 0 && (
                      <span className="text-[10px] text-slate-500 mt-0.5 block">
                        Taken: {joinInfo.team.takenJerseyNumbers.sort((a, b) => a - b).map((n) => `#${n}`).join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Private Contact & Emergency Guardian */}
                <div className="p-4 rounded-2xl bg-[#0B0F19] border border-white/10 space-y-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Private Contact &amp; Emergency Guardian (Hidden from Public, ADMIN &amp; REF)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">Athlete Phone / Zalo *</label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912345678"
                        className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-white/15 text-white font-mono text-[16px] sm:text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">Athlete Email *</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="athlete@school.edu.vn"
                        className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-white/15 text-white text-[16px] sm:text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">Emergency Guardian Phone *</label>
                      <input
                        type="tel"
                        required
                        value={emergencyContactPhone}
                        onChange={(e) => setEmergencyContactPhone(e.target.value)}
                        placeholder="Emergency Parent / Guardian Phone"
                        className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-white/15 text-white font-mono text-[16px] sm:text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">Parent / Guardian Name <span className="text-slate-500 font-normal">(Optional)</span></label>
                      <input
                        type="text"
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder="Parent or Legal Guardian Name"
                        className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-white/15 text-white text-[16px] sm:text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Optional Physical & Social Info (Never Blocks Submit) */}
              <div className="p-4 rounded-2xl bg-white/[0.025] border border-white/10 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-heading font-bold text-xs text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>Thông tin thể hình &amp; MXH (Không bắt buộc / Optional)</span>
                  </span>
                  <span className="text-[10px] text-slate-400">Có thể bỏ trống</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-slate-300 font-semibold mb-1">Level (Trình độ)</label>
                    <select
                      value={level}
                      onChange={(e) => setLevel(e.target.value as TournamentPlayerLevel | '')}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white text-[16px] sm:text-xs"
                    >
                      <option value="">— Optional —</option>
                      {LEVELS.map((lv) => (
                        <option key={lv.value} value={lv.value}>{lv.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Height (cm)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      placeholder="e.g. 178"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white font-mono text-[16px] sm:text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Weight (kg)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      placeholder="e.g. 68"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white font-mono text-[16px] sm:text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Spike Reach (cm)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={spikeReachCm}
                      onChange={(e) => setSpikeReachCm(e.target.value)}
                      placeholder="e.g. 315"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white font-mono text-[16px] sm:text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Block Reach (cm)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={blockReachCm}
                      onChange={(e) => setBlockReachCm(e.target.value)}
                      placeholder="e.g. 300"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white font-mono text-[16px] sm:text-xs"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-slate-300 font-semibold mb-1 flex items-center gap-1">
                      <Instagram className="w-3 h-3 text-pink-400" />
                      <span>Instagram</span>
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="@username (tag highlight)"
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white text-[16px] sm:text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Health & Liability Waiver */}
              <label className="flex items-start gap-3 p-4 rounded-2xl bg-amber-950/20 border border-amber-500/40 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={waiverAccepted}
                  onChange={(e) => setWaiverAccepted(e.target.checked)}
                  className="accent-[#F97316] w-4 h-4 mt-0.5 shrink-0"
                />
                <div className="space-y-0.5">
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
                disabled={submitting || !waiverAccepted || !termsAgreed}
                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Submit Athlete Registration</span>
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
