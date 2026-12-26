import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { VolleyballPosition } from '../../types';
import { tournamentService } from '../../services/api';
import { CountrySelect } from '../common/CountrySelect';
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

  // Athlete Form State (no photo upload required)
  const [fullName, setFullName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [countryCode, setCountryCode] = useState('VN');
  const [position, setPosition] = useState<VolleyballPosition>('OH');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [waiverAccepted, setWaiverAccepted] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    teamName: string;
    tournamentName: string;
    jerseyNumber: number;
    position: string;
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

    const parsedYear = Number(birthYear);
    if (!Number.isInteger(parsedYear) || parsedYear < 1960 || parsedYear > 2018) {
      setSubmitError('Please enter a valid 4-digit birth year.');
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
        birthYear: parsedYear,
        schoolName: schoolName.trim(),
        countryCode,
        position,
        jerseyNumber: parsedJersey,
        phone: phone.trim(),
        email: email.trim().toLowerCase(),
        guardianName: guardianName.trim() || undefined,
        guardianPhone: guardianPhone.trim(),
        waiverAccepted: true,
        marketingOptIn,
      });
      setSubmittedResult({
        teamName: res.teamName,
        tournamentName: res.tournamentName,
        jerseyNumber: res.player.jerseyNumber,
        position: res.player.position,
      });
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
      <div className="max-w-xl mx-auto rounded-3xl bg-white/[0.04] backdrop-blur-md border border-emerald-500/40 p-7 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center mx-auto text-emerald-300">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h2 className="font-heading font-black text-2xl text-white">Registration Received!</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          Thank you, <strong>{fullName}</strong>! Your registration for{' '}
          <strong className="text-orange-300">{submittedResult.teamName}</strong> (Jersey{' '}
          <strong className="font-mono text-white">#{submittedResult.jerseyNumber}</strong> ·{' '}
          <strong>{submittedResult.position}</strong>) in <strong>{submittedResult.tournamentName}</strong> has been
          recorded and is awaiting Organizing Committee approval.
        </p>
        <div className="rounded-2xl bg-amber-950/30 border border-amber-600/40 p-3.5 text-left text-[11px] text-amber-200 space-y-1">
          <p className="font-bold flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Match-Day Check-In Reminder</span>
          </p>
          <p className="text-slate-300">
            Please bring your <strong>Student ID Card</strong> for age verification at the morning check-in desk (30 minutes before kickoff). Your phone number, email, guardian contact, and birth year are kept strictly private and are never shown publicly.
          </p>
        </div>
        <div className="pt-2">
          <Link
            to={`/tournaments/${tournamentSlug}`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white font-bold text-xs"
          >
            Back to Tournament Hub
          </Link>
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
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-700/60 text-emerald-300 font-mono text-[10px] font-bold">
                  TEAM CODE: {joinInfo.team.inviteCode}
                </span>
                {joinInfo.tournament.minBirthYear && (
                  <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/60 text-amber-300 text-[10px] font-bold">
                    Born {joinInfo.tournament.minBirthYear}+ Only
                  </span>
                )}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Athlete Full Name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Birth Year * {joinInfo.tournament.minBirthYear ? `(${joinInfo.tournament.minBirthYear}+)` : ''}
                  </label>
                  <input
                    type="number"
                    required
                    min={joinInfo.tournament.minBirthYear || 1960}
                    max={2018}
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    placeholder="e.g. 2009"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white font-mono"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Kept private — never displayed publicly.</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">School Name *</label>
                  <input
                    type="text"
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="e.g. BIS Hanoi / UNIS"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Nationality</label>
                  <CountrySelect value={countryCode} onChange={(c) => setCountryCode(c.code)} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Primary Position *</label>
                  <select
                    value={position}
                    onChange={(e) => setPosition(e.target.value as VolleyballPosition)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
                  >
                    {POSITIONS.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Jersey Number (0–99) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={99}
                    value={jerseyNumber}
                    onChange={(e) => setJerseyNumber(e.target.value)}
                    placeholder="e.g. 7"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-white/15 text-white font-mono"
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
                  <span>Private Contact &amp; Emergency Guardian (Hidden from Public)</span>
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
                      className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-white/15 text-white font-mono"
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
                      className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Parent / Guardian Name</label>
                    <input
                      type="text"
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      placeholder="Parent or Legal Guardian Name"
                      className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-white/15 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Emergency Guardian Phone *</label>
                    <input
                      type="tel"
                      required
                      value={guardianPhone}
                      onChange={(e) => setGuardianPhone(e.target.value)}
                      placeholder="Emergency Parent Phone"
                      className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-white/15 text-white font-mono"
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
