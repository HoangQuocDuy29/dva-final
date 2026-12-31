import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Instagram,
  Loader2,
  Lock,
  Phone,
  Plus,
  QrCode,
  Receipt,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Tournament, VolleyballPosition } from '../../types';
import { tournamentService } from '../../services/api';
import { TeamLogo } from './TeamLogoBadge';
import { useTournamentLang } from './TournamentLangContext';
import { TermsConsentCheckbox } from '../TermsConsentCheckbox';
import { CheckoutStepper, CheckoutReconcileNote } from '../CheckoutStepper';
import { ReceiptModal, type ReceiptData } from '../common/ReceiptModal';
import { withCurrentLangParam } from '../../lib/i18n';
import {
  findDuplicateJerseyNumbers,
  getNextAvailableJerseyNumber,
  suggestTeamShortName,
} from '../../shared/tournaments';

interface CaptainRegisterModalProps {
  isOpen: boolean;
  tournament: Tournament;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

interface DraftPlayerRow {
  jerseyNumber: string;
  fullName: string;
  position: VolleyballPosition;
  height: string;
  spikeTouch: string;
  birthYear: string;
  isCaptain: boolean;
}

const POSITIONS: VolleyballPosition[] = ['OH', 'OP', 'MB', 'S', 'L'];

const parseJerseyInt = (raw: string): number | null => {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isInteger(n) && n >= 0 && n <= 99 ? n : null;
};

const createInitialRoster = (): DraftPlayerRow[] =>
  Array.from({ length: 7 }, (_, i) => ({
    jerseyNumber: String(i + 1),
    fullName: '',
    position: (['S', 'OH', 'OH', 'MB', 'MB', 'OP', 'L'][i] || 'OH') as VolleyballPosition,
    height: '',
    spikeTouch: '',
    birthYear: '',
    isCaptain: i === 0,
  }));

export const CaptainRegisterModal: React.FC<CaptainRegisterModalProps> = ({
  isOpen,
  tournament,
  onClose,
  onSuccess,
}) => {
  const { t } = useTournamentLang();
  const [step, setStep] = useState<'FORM' | 'VIETQR' | 'CONFIRMED'>('FORM');
  const [teamName, setTeamName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [shortName, setShortName] = useState('');
  const [shortNameTouched, setShortNameTouched] = useState(false);
  const [captainName, setCaptainName] = useState('');
  const [captainPhone, setCaptainPhone] = useState('');
  const [captainEmail, setCaptainEmail] = useState('');
  const [regulationsAccepted, setRegulationsAccepted] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [notes, setNotes] = useState('');
  const [rosterMode, setRosterMode] = useState<'INVITE_LINK' | 'MANUAL'>('INVITE_LINK');
  const [players, setPlayers] = useState<DraftPlayerRow[]>(createInitialRoster);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [registeredTeamStatus, setRegisteredTeamStatus] = useState<string>('PENDING');
  const [registeredInviteCode, setRegisteredInviteCode] = useState<string>('');

  // VietQR Step Data
  const [registeredTeamId, setRegisteredTeamId] = useState('');
  const [paymentInfo, setPaymentInfo] = useState<{
    bankName: string;
    accountNo: string;
    accountName: string;
    amount: number;
    transferContent: string;
    qrUrl: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [confirmingPayment, setConfirmingPayment] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep('FORM');
    setErrorMsg(null);
    setTeamName('');
    setSchoolName('');
    setShortName('');
    setShortNameTouched(false);
    setCaptainName('');
    setCaptainPhone('');
    setCaptainEmail('');
    setRegulationsAccepted(false);
    setTermsAgreed(false);
    setTermsError(false);
    setNotes('');
    setRosterMode('INVITE_LINK');
    setPlayers(createInitialRoster());
    setPaymentInfo(null);
    setRegisteredTeamId('');
    setRegisteredTeamStatus('PENDING');
    setRegisteredInviteCode('');
  }, [isOpen]);

  // Poll every 8s (visibility-aware) while VietQR modal is open so webhook PAID updates transition automatically
  useEffect(() => {
    if (!isOpen || step !== 'VIETQR' || !registeredTeamId) return undefined;
    const interval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        const fresh = await tournamentService.getTournament(tournament.slug, { noCache: true });
        const paidMatch = fresh.teams.find((t) => t.id === registeredTeamId && t.paymentStatus === 'PAID');
        if (paidMatch) {
          setStep('CONFIRMED');
          void onSuccess();
        }
      } catch {
        // ignore polling transient errors
      }
    }, 8_000);
    return () => clearInterval(interval);
  }, [isOpen, step, registeredTeamId, tournament.slug, onSuccess]);

  if (!isOpen) return null;

  const handleCopy = (key: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Evaluate jersey integrity across mandatory first 6 rows + any extra row with a typed name.
  const activeRows = players
    .map((row, idx) => ({ row, idx }))
    .filter(({ row, idx }) => idx < 6 || row.fullName.trim().length > 0);
  const duplicateJerseys = findDuplicateJerseyNumbers(activeRows.map(({ row }) => row.jerseyNumber));
  const invalidJerseyIndices = new Set(
    activeRows.filter(({ row }) => parseJerseyInt(row.jerseyNumber) === null).map(({ idx }) => idx)
  );
  const duplicateJerseyIndices = new Set(
    activeRows
      .filter(({ row }) => {
        const parsed = parseJerseyInt(row.jerseyNumber);
        return parsed !== null && duplicateJerseys.has(parsed);
      })
      .map(({ idx }) => idx)
  );
  const hasJerseyErrors = invalidJerseyIndices.size > 0 || duplicateJerseys.size > 0;

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (tournament.isRosterLocked) {
      setErrorMsg(t('registration.rosterLockedNotice'));
      return;
    }

    if (!regulationsAccepted) {
      setErrorMsg(t('registration.pledgeError'));
      return;
    }

    if (!termsAgreed) {
      setTermsError(true);
      return;
    }

    const validPlayers =
      rosterMode === 'MANUAL' ? players.filter((p) => p.fullName.trim().length >= 2) : [];

    if (rosterMode === 'MANUAL') {
      if (validPlayers.length < 6) {
        setErrorMsg('Please enter at least 6 athletes with valid names (minimum 2 characters each).');
        return;
      }

      if (validPlayers.some((p) => parseJerseyInt(p.jerseyNumber) === null)) {
        setErrorMsg(t('registration.invalidJerseyError'));
        return;
      }

      const submittedDuplicates = findDuplicateJerseyNumbers(validPlayers.map((p) => p.jerseyNumber));
      if (submittedDuplicates.size > 0) {
        const numbersText = Array.from(submittedDuplicates)
          .sort((a, b) => a - b)
          .map((n) => `#${n}`)
          .join(', ');
        setErrorMsg(t('registration.duplicateJerseyError', { numbers: numbersText }));
        return;
      }

      if (tournament.requireBirthYear) {
        const badYear = validPlayers.find((p) => {
          const y = Number(p.birthYear);
          return !Number.isInteger(y) || y < 1960 || y > 2015;
        });
        if (badYear) {
          setErrorMsg(t('registration.birthYearError'));
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const res = await tournamentService.registerTeam(tournament.slug, {
        name: teamName.trim(),
        schoolName: schoolName.trim() || undefined,
        shortName: (shortName.trim().toUpperCase() || suggestTeamShortName(teamName) || '').slice(0, 4) || undefined,
        captainName: captainName.trim(),
        captainPhone: captainPhone.trim(),
        captainEmail: captainEmail.trim() || undefined,
        regulationsAccepted: true,
        notes: notes.trim() || undefined,
        players: validPlayers.map((p) => ({
          fullName: p.fullName.trim(),
          jerseyNumber: Number(p.jerseyNumber.trim()),
          position: p.position,
          height: p.height ? Number(p.height) : undefined,
          spikeTouch: p.spikeTouch ? Number(p.spikeTouch) : undefined,
          ...(tournament.requireBirthYear && p.birthYear
            ? { birthYear: Number(p.birthYear) }
            : {}),
          isCaptain: p.isCaptain,
        })),
      });

      setRegisteredTeamId(res.teamId);
      setRegisteredTeamStatus(res.teamStatus || 'PENDING');
      setRegisteredInviteCode(res.inviteCode || '');
      setPaymentInfo(res.payment);

      if (res.isWaitlisted || res.payment.amount <= 0) {
        setStep('CONFIRMED');
        await onSuccess();
      } else {
        setStep('VIETQR');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to submit team registration. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!registeredTeamId) return;
    setConfirmingPayment(true);
    setErrorMsg(null);
    try {
      await tournamentService.confirmTeamPayment(tournament.slug, registeredTeamId);
      setStep('CONFIRMED');
      await onSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to submit transfer confirmation.');
    } finally {
      setConfirmingPayment(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/80">
      <div className="w-full max-w-3xl dva-glass-modal text-white flex flex-col max-h-[90dvh] overflow-hidden">
        {/* Header */}
        <div className="bg-white/[0.03] px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#8B0000] to-[#F97316] flex items-center justify-center text-white shrink-0">
              {step === 'VIETQR' ? <QrCode className="w-5 h-5" /> : <Users className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-black text-base text-white truncate">
                {step === 'FORM'
                  ? `Register Team · ${tournament.name}`
                  : step === 'VIETQR'
                  ? `Entry Fee VietQR · ${teamName}`
                  : 'Registration Submitted'}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {Math.max(0, Number(tournament.entryFeePerTeam) || 0) > 0
                  ? `Entry Fee: ${Math.max(0, Number(tournament.entryFeePerTeam) || 0).toLocaleString('en-US')} VND / team · Official slot locks upon payment verification`
                  : 'Free Entry Tournament'}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close registration modal"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto no-scrollbar text-xs space-y-5">
          <CheckoutStepper
            step1Label="Chọn giải đấu / bảng"
            step1SubtitleEn="Select tournament"
            step3Label={Math.max(0, Number(tournament.entryFeePerTeam) || 0) > 0 ? 'Thanh toán VietQR & Xác nhận' : 'Gửi đăng ký & Xác nhận'}
            step3SubtitleEn={Math.max(0, Number(tournament.entryFeePerTeam) || 0) > 0 ? 'Payment & Confirm' : 'Submit & Confirm'}
            currentStep={step === 'FORM' ? 2 : 3}
            completed={step === 'CONFIRMED'}
          />
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-950/60 border border-red-700 text-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 'FORM' && tournament.isRosterLocked && (
            <div className="rounded-2xl bg-amber-950/30 border border-amber-600/50 p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center mx-auto text-amber-300">
                <Lock className="w-6 h-6" />
              </div>
              <h4 className="font-heading font-black text-base text-white">
                {t('registration.ctaLocked')}
              </h4>
              <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                {t('registration.rosterLockedNotice')}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          )}

          {step === 'FORM' && !tournament.isRosterLocked && (
            <form onSubmit={handleSubmitForm} className="space-y-5">
              {/* Section 1: Team & Captain Info */}
              <div className="p-4 rounded-2xl bg-[#0B0F19] border border-[#1E293B] space-y-3.5">
                <h4 className="font-bold text-sm text-white">1. Team &amp; Captain Information</h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Team Name *</label>
                    <input
                      type="text"
                      required
                      value={teamName}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setTeamName(nextName);
                        if (!shortNameTouched) setShortName(suggestTeamShortName(nextName).slice(0, 4));
                      }}
                      placeholder="e.g. BIS Lions"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#1E293B] text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">
                      Trường học / Club <span className="text-slate-400 font-normal">(Không bắt buộc)</span>
                    </label>
                    <input
                      type="text"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder="VD: BIS Hanoi / UNIS / Đội tự do (Optional)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#1E293B] text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Short Code (3–4 chars)</label>
                    <div className="flex items-center gap-2">
                      <TeamLogo
                        logoUrl={null}
                        name={teamName || 'Team'}
                        shortName={shortName || suggestTeamShortName(teamName)}
                        sizeClass="w-10 h-10"
                      />
                      <input
                        type="text"
                        maxLength={4}
                        value={shortName}
                        onChange={(e) => {
                          setShortNameTouched(true);
                          setShortName(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4));
                        }}
                        placeholder="BIS1"
                        className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#1E293B] text-white font-mono uppercase"
                      />
                    </div>
                  </div>
                </div>
                <p className="flex items-start gap-1.5 text-[11px] text-slate-400 leading-relaxed">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8] shrink-0 mt-0.5" />
                  <span>{t('registration.logoAdminNote')}</span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Captain Full Name *</label>
                    <input
                      type="text"
                      required
                      value={captainName}
                      onChange={(e) => setCaptainName(e.target.value)}
                      placeholder="Captain Name"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#111827] border border-[#1E293B]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Captain Phone / Zalo *</label>
                    <input
                      type="tel"
                      required
                      value={captainPhone}
                      onChange={(e) => setCaptainPhone(e.target.value)}
                      placeholder="0912345678"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#111827] border border-[#1E293B] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Captain Email (for Receipt)</label>
                    <input
                      type="email"
                      value={captainEmail}
                      onChange={(e) => setCaptainEmail(e.target.value)}
                      placeholder="captain@email.com"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#111827] border border-[#1E293B]"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Roster Mode (Step 1 Invite Link vs Manual Roster) */}
              <div className="p-4 rounded-2xl bg-[#0B0F19] border border-[#1E293B] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-white">2. Athlete Registration Mode</h4>
                    <p className="text-[11px] text-slate-400">
                      Reserve your team slot now and share a private invite link so athletes submit their own waiver &amp; guardian contact, or enter the roster manually.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#111827] border border-[#1E293B]">
                    <button
                      type="button"
                      onClick={() => setRosterMode('INVITE_LINK')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        rosterMode === 'INVITE_LINK'
                          ? 'bg-[#F97316] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Invite Link (Recommended)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRosterMode('MANUAL')}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        rosterMode === 'MANUAL'
                          ? 'bg-[#F97316] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Enter Roster Now
                    </button>
                  </div>
                </div>

                {rosterMode === 'INVITE_LINK' ? (
                  <div className="p-3.5 rounded-xl bg-sky-950/30 border border-sky-700/40 text-[11px] text-sky-200 leading-relaxed">
                    Once your team slot is approved by the Organizing Committee, you will receive a private <strong>Team Code &amp; Invite Link</strong> (e.g. <code className="text-white">/tournaments/{tournament.slug}/join?team=CODE</code>) to send to your players so they can fill in their jersey number, position, school, emergency guardian contact, and health waiver directly.
                  </div>
                ) : (
                <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h5 className="font-bold text-xs text-white">Team Roster (6–14 Athletes)</h5>
                    <p className="text-[11px] text-slate-400">
                      Enter jersey number, full name, and position.
                      {tournament.requireBirthYear
                        ? ' Birth year (1960–2015) is required for Organizing Committee eligibility review only (kept private).'
                        : ' Height & spike reach are optional during registration.'}
                    </p>
                  </div>
                  {players.length < 14 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPlayers((prev) => [
                          ...prev,
                          {
                            jerseyNumber: String(
                              getNextAvailableJerseyNumber(prev.map((x) => x.jerseyNumber))
                            ),
                            fullName: '',
                            position: 'OH',
                            height: '',
                            spikeTouch: '',
                            birthYear: '',
                            isCaptain: false,
                          },
                        ])
                      }
                      className="px-3 py-1.5 rounded-xl bg-[#1E293B] hover:bg-slate-700 text-[#38BDF8] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Athlete</span>
                    </button>
                  )}
                </div>

                {/* Column labels */}
                <div className="hidden sm:grid grid-cols-12 gap-2 px-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <span className="col-span-1 text-center">#</span>
                  <span className="col-span-4">Full Name *</span>
                  <span className="col-span-2">Pos</span>
                  {tournament.requireBirthYear ? (
                    <>
                      <span className="col-span-2 text-amber-300">{t('registration.birthYearLabel')}</span>
                      <span className="col-span-1">Ht</span>
                    </>
                  ) : (
                    <span className="col-span-2">Ht (cm)</span>
                  )}
                  <span className={tournament.requireBirthYear ? 'col-span-1 text-center' : 'col-span-2 text-center'}>
                    Capt.
                  </span>
                  <span className="col-span-1 text-right">Del</span>
                </div>

                <div className="space-y-2">
                  {players.map((pl, idx) => {
                    const hasRowJerseyError =
                      invalidJerseyIndices.has(idx) || duplicateJerseyIndices.has(idx);
                    return (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="number"
                        min={0}
                        max={99}
                        required={idx < 6 || pl.fullName.trim().length > 0}
                        value={pl.jerseyNumber}
                        onChange={(e) =>
                          setPlayers((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, jerseyNumber: e.target.value } : item
                            )
                          )
                        }
                        placeholder="#"
                        title="Jersey #"
                        className={`col-span-2 sm:col-span-1 px-2 py-2 rounded-lg border font-mono text-center ${
                          hasRowJerseyError
                            ? 'bg-red-950/40 border-red-500 text-red-200 focus:outline-none focus:ring-1 focus:ring-red-400'
                            : 'bg-[#111827] border-[#1E293B]'
                        }`}
                      />
                      <input
                        type="text"
                        required={idx < 6}
                        value={pl.fullName}
                        onChange={(e) =>
                          setPlayers((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, fullName: e.target.value } : item))
                          )
                        }
                        placeholder={`Athlete ${idx + 1} Full Name${idx < 6 ? ' *' : ''}`}
                        className="col-span-6 sm:col-span-4 px-2.5 py-2 rounded-lg bg-[#111827] border border-[#1E293B]"
                      />
                      <select
                        value={pl.position}
                        onChange={(e) =>
                          setPlayers((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, position: e.target.value as VolleyballPosition } : item
                            )
                          )
                        }
                        className="col-span-4 sm:col-span-2 px-2 py-2 rounded-lg bg-[#111827] border border-[#1E293B]"
                      >
                        {POSITIONS.map((pos) => (
                          <option key={pos} value={pos}>
                            {pos}
                          </option>
                        ))}
                      </select>

                      {tournament.requireBirthYear && (
                        <input
                          type="number"
                          min={1960}
                          max={2015}
                          required={idx < 6 || pl.fullName.trim().length > 0}
                          value={pl.birthYear}
                          onChange={(e) =>
                            setPlayers((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, birthYear: e.target.value } : item))
                            )
                          }
                          placeholder="2003"
                          title="Birth Year (1960–2015)"
                          className="col-span-4 sm:col-span-2 px-2 py-2 rounded-lg bg-[#111827] border border-amber-500/40 font-mono text-amber-200"
                        />
                      )}

                      <input
                        type="number"
                        value={pl.height}
                        onChange={(e) =>
                          setPlayers((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, height: e.target.value } : item))
                          )
                        }
                        placeholder="Ht"
                        className={`${
                          tournament.requireBirthYear ? 'col-span-3 sm:col-span-1' : 'col-span-4 sm:col-span-2'
                        } px-2 py-2 rounded-lg bg-[#111827] border border-[#1E293B]`}
                      />
                      <label
                        className={`${
                          tournament.requireBirthYear ? 'col-span-3 sm:col-span-1' : 'col-span-5 sm:col-span-2'
                        } flex items-center justify-center gap-1 text-[11px] cursor-pointer`}
                      >
                        <input
                          type="radio"
                          name="captain-select"
                          checked={pl.isCaptain}
                          onChange={() =>
                            setPlayers((prev) =>
                              prev.map((item, i) => ({ ...item, isCaptain: i === idx }))
                            )
                          }
                          className="accent-amber-400"
                        />
                        <span>Capt.</span>
                      </label>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        {players.length > 6 && (
                          <button
                            type="button"
                            aria-label={`Remove athlete ${idx + 1}`}
                            onClick={() => setPlayers((prev) => prev.filter((_, i) => i !== idx))}
                            className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
                {hasJerseyErrors && (
                  <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-950/60 border border-red-700/70 text-red-200 text-[11px] font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                    <div className="space-y-0.5">
                      {duplicateJerseys.size > 0 && (
                        <p>
                          {t('registration.duplicateJerseyError', {
                            numbers: Array.from(duplicateJerseys)
                              .sort((a, b) => a - b)
                              .map((n) => `#${n}`)
                              .join(', '),
                          })}
                        </p>
                      )}
                      {invalidJerseyIndices.size > 0 && (
                        <p>{t('registration.invalidJerseyError')}</p>
                      )}
                    </div>
                  </div>
                )}
                </>
                )}
              </div>

              {/* Section 3: Mandatory Captain Eligibility Pledge */}
              <label className="flex items-start gap-3 p-4 rounded-2xl bg-amber-950/20 border border-amber-500/40 cursor-pointer hover:border-amber-400 transition-colors">
                <input
                  type="checkbox"
                  required
                  checked={regulationsAccepted}
                  onChange={(e) => setRegulationsAccepted(e.target.checked)}
                  className="accent-[#F97316] w-4 h-4 mt-0.5 shrink-0"
                />
                <div className="space-y-0.5">
                  <span className="font-bold text-amber-200 flex items-center gap-1.5 text-xs">
                    <ShieldCheck className="w-4 h-4 text-[#FACC15] shrink-0" />
                    <span>Eligibility &amp; Tournament Rules Compliance *</span>
                  </span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {t('registration.pledgeLabel')}
                  </p>
                </div>
              </label>

              {/* Terms & Policy Consent (online.gov.vn compliance) */}
              <TermsConsentCheckbox
                checked={termsAgreed}
                onChange={(v) => { setTermsAgreed(v); if (v) setTermsError(false); }}
                error={termsError}
              />

              {/* Footer CTA */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#1E293B]">
                <div>
                  <span className="text-slate-400 block text-[11px]">Tournament Entry Fee</span>
                  <span className="font-mono font-black text-lg text-[#FACC15]">
                    {tournament.entryFeePerTeam > 0
                      ? `${tournament.entryFeePerTeam.toLocaleString('en-US')} VND`
                      : 'Free Entry'}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={submitting || !regulationsAccepted || !termsAgreed || (rosterMode === 'MANUAL' && hasJerseyErrors)}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {tournament.entryFeePerTeam > 0
                      ? 'Submit & Proceed to VietQR'
                      : 'Submit Registration'}
                  </span>
                </button>
              </div>
              {tournament.entryFeePerTeam > 0 && <CheckoutReconcileNote />}
            </form>
          )}

          {step === 'VIETQR' && paymentInfo && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                <div className="flex flex-col items-center justify-center bg-white p-4 rounded-2xl border border-slate-700 shadow-xl">
                  <img
                    src={paymentInfo.qrUrl}
                    alt="VietQR MB Bank"
                    className="w-48 h-48 object-contain"
                    referrerPolicy="no-referrer"
                  />
                  <span className="mt-2 text-[10px] font-bold text-slate-700 uppercase">
                    Scan with Any Banking App
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="p-2.5 bg-[#0B0F19] rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Bank:</span>
                    <span className="font-bold text-white">{paymentInfo.bankName}</span>
                  </div>

                  <div className="p-2.5 bg-[#0B0F19] rounded-xl border border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Account No:</span>
                      <span className="font-mono font-black text-sm text-orange-400">{paymentInfo.accountNo}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('acct', paymentInfo.accountNo)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'acct' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'acct' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="p-2.5 bg-[#0B0F19] rounded-xl border border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Amount Due:</span>
                      <span className="font-mono font-black text-sm text-[#FACC15]">
                        {paymentInfo.amount.toLocaleString('en-US')} VND
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('amt', String(paymentInfo.amount))}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'amt' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'amt' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="p-2.5 bg-red-950/30 rounded-xl border border-red-800/80 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-red-300 uppercase font-bold block">Transfer Memo (Required):</span>
                      <span className="font-mono font-black text-xs text-white">{paymentInfo.transferContent}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('memo', paymentInfo.transferContent)}
                      className="px-2.5 py-1 rounded-lg bg-red-900/60 border border-red-700 text-red-200 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'memo' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'memo' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={confirmingPayment}
                onClick={handleConfirmTransfer}
                className="w-full py-3.5 px-6 rounded-2xl font-black text-sm text-white bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-110 shadow-xl flex items-center justify-center gap-2 cursor-pointer"
              >
                {confirmingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                <span>I Have Completed Payment Transfer</span>
              </button>
              <CheckoutReconcileNote />
            </div>
          )}

          {step === 'CONFIRMED' && (
            <div className="rounded-3xl bg-[#0F1420] border border-emerald-500/35 overflow-hidden text-white">
              <div className="px-6 py-5 bg-emerald-950/35 border-b border-emerald-500/20 text-center space-y-2">
                <div
                  className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto ${
                    registeredTeamStatus === 'WAITLIST'
                      ? 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                      : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                  }`}
                >
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="font-heading font-black text-lg sm:text-xl text-white">
                  {registeredTeamStatus === 'WAITLIST'
                    ? 'Đã Ghi Nhận Vào Danh Sách Chờ · Added to Waitlist'
                    : 'Đăng Ký Đội Thành Công · Team Registration Submitted'}
                </h4>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                {/* Safe Public Team Summary */}
                <div className="rounded-2xl bg-[#090D16] border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left text-xs">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider font-bold text-slate-400">
                      Tên đội · Team
                    </span>
                    <span className="mt-0.5 block font-heading font-black text-sm text-orange-300">
                      {teamName}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider font-bold text-slate-400">
                      Giải đấu · Tournament
                    </span>
                    <span className="mt-0.5 block font-bold text-sm text-white">
                      {tournament.name}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider font-bold text-slate-400">
                      Trạng thái · Status
                    </span>
                    <span
                      className={`mt-1 inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                        registeredTeamStatus === 'WAITLIST'
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                          : registeredTeamStatus === 'APPROVED'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                          : 'bg-sky-500/15 border-sky-500/40 text-sky-200'
                      }`}
                    >
                      {registeredTeamStatus === 'WAITLIST'
                        ? 'Danh sách chờ (Waitlist)'
                        : registeredTeamStatus === 'APPROVED'
                        ? 'Đã duyệt (Approved)'
                        : 'Chờ xác nhận (Pending verification)'}
                    </span>
                  </div>
                </div>

                {/* Bilingual 24h Nathan Response Alert */}
                <div className="rounded-2xl bg-sky-950/35 border border-sky-500/35 p-4 text-left space-y-2.5 text-xs leading-relaxed">
                  <p className="text-slate-100">
                    <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[10px] font-bold">
                      VI
                    </span>
                    Đăng ký đội thành công! <strong className="text-white">Nathan</strong> sẽ kiểm tra và phản hồi lại bạn qua email/Zalo trong vòng <strong className="text-amber-300">24 giờ</strong>.
                  </p>
                  <p className="text-slate-300 border-t border-white/10 pt-2">
                    <span className="inline-block px-1.5 py-0.5 mr-1.5 rounded bg-white/10 text-slate-300 font-mono text-[10px] font-bold">
                      EN
                    </span>
                    Team registration submitted! <strong className="text-white">Nathan</strong> will review your entry and get back to you within <strong className="text-amber-300">24 hours</strong>.
                  </p>
                </div>

                {registeredInviteCode && (
                  <div className="p-3.5 rounded-2xl bg-emerald-950/30 border border-emerald-700/50 space-y-2 text-left">
                    <div className="text-[10px] font-bold uppercase text-emerald-300">
                      Private Athlete Join Link · Team Code: <span className="font-mono text-white">{registeredInviteCode}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-[11px] text-slate-200 bg-[#0B0F19] px-2.5 py-1.5 rounded-lg border border-white/10 truncate">
                        {withCurrentLangParam(`${window.location.origin}/tournaments/${tournament.slug}/join?team=${registeredInviteCode}`)}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            'invite',
                            withCurrentLangParam(`${window.location.origin}/tournaments/${tournament.slug}/join?team=${registeredInviteCode}`)
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedKey === 'invite' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'invite' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-slate-300 space-y-1.5 text-left">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>
                        Zalo :{' '}
                        <a
                          href="https://zalo.me/0768299329"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono font-bold text-white hover:text-amber-300 transition-colors"
                        >
                          0768299329
                        </a>{' '}
                        <span className="text-slate-200 font-medium">(Quốc Duy)</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Instagram className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                      <span>
                        Instagram :{' '}
                        <a
                          href="https://instagram.com/_nathan.hq_"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono font-bold text-white hover:text-pink-300 transition-colors"
                        >
                          _nathan.hq_
                        </a>
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    {paymentInfo && paymentInfo.amount > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowReceipt(true)}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
                      >
                        <Receipt className="w-3.5 h-3.5 text-amber-300" />
                        <span>Xem biên nhận</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-2xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-bold cursor-pointer transition-all shrink-0"
                    >
                      Đóng / Quay lại trang giải đấu
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <ReceiptModal
        receipt={
          showReceipt && paymentInfo
            ? ({
                code: paymentInfo.transferContent,
                paidAt: new Date().toLocaleString('vi-VN'),
                payerName: `${teamName}${captainName ? ` (${captainName})` : ''}`,
                payerPhone: captainPhone,
                items: [{ name: `Lệ phí giải ${tournament.name}`, quantity: 1, unitPrice: paymentInfo.amount }],
                totalAmount: paymentInfo.amount,
                method: 'VietQR / Chuyển khoản',
                status: 'PAID',
                verifyUrl: `https://dva-volleyball-hanoi.com/tournaments/${tournament.slug}`,
              } satisfies ReceiptData)
            : null
        }
        onClose={() => setShowReceipt(false)}
      />
    </div>,
    document.body
  );
};
