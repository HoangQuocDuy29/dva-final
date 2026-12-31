import React, { useState, useEffect } from 'react';
import { X, Upload, Loader2, Plus, Trash2, Trophy, Award, Banknote, Medal, Clock, AlertTriangle, Image as ImageIcon, FileText, ExternalLink } from 'lucide-react';
import {
  PositionQuotas,
  Tournament,
  TournamentGenderRestriction,
  TournamentKnockoutFormat,
  TournamentMode,
  TournamentPrizeMode,
  TournamentPrizeTier,
  TournamentRulesExtraConfig,
  TournamentSetFormat,
  TournamentStatus,
  TournamentTrackingMode,
} from '../../../../types';
import { buildCloudinaryFolder, optimizeCloudinaryUrl, uploadPdfToCloudinary, uploadToCloudinary } from '../../../../utils/cloudinary';
import {
  DEFAULT_POSITION_QUOTAS,
  POSITION_QUOTA_ORDER,
  calculatePerPlayerFee,
  computeTotalCashPrize,
  getTodayLocalYmd,
  isPresetTournamentSetFormat,
  resolveTournamentPrizeMode,
} from '../../../../shared/tournaments';

export interface TournamentFormModalProps {
  isOpen: boolean;
  editing: Tournament | null;
  onClose: () => void;
  onSave: (payload: Partial<Tournament>, existingId?: string) => Promise<void>;
  notify: (msg: string, durationMs?: number) => void;
}

const DEFAULT_PRIZES: TournamentPrizeTier[] = [
  { rank: '1ST', label: 'Champion', cashAmount: 5000000, nonCashReward: 'Championship Trophy + Gold Medals + Banner' },
  { rank: '2ND', label: 'Runner-Up', cashAmount: 2500000, nonCashReward: 'Silver Medals + Banner' },
  { rank: '3RD', label: '3rd Place', cashAmount: 1000000, nonCashReward: 'Bronze Medals + Banner' },
  { rank: 'INDIVIDUAL', label: 'Individual Awards', cashAmount: 0, nonCashReward: 'MVP, Best Setter, Best Spiker, Best Libero Trophies' },
];

export const TournamentFormModal: React.FC<TournamentFormModalProps> = ({
  isOpen,
  editing,
  onClose,
  onSave,
  notify,
}) => {
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [slug, setSlug] = useState('');
  const [mode, setMode] = useState<TournamentMode>('HOSTED');
  const [trackingMode, setTrackingMode] = useState<TournamentTrackingMode>('FULL_BRACKET');
  const [status, setStatus] = useState<TournamentStatus>('UPCOMING');
  const [isActive, setIsActive] = useState(true);
  const [isRegistrationOpen, setIsRegistrationOpen] = useState(true);
  const [isRosterLocked, setIsRosterLocked] = useState(false);
  const [requireBirthYear, setRequireBirthYear] = useState(false);
  const [genderRestriction, setGenderRestriction] = useState<TournamentGenderRestriction>('ALL');
  const [minFemalePerTeam, setMinFemalePerTeam] = useState(0);
  const [maxTeams, setMaxTeams] = useState(8);
  const [maxSquadSize, setMaxSquadSize] = useState(14);
  const [registrationDeadline, setRegistrationDeadline] = useState('');
  const [registrationDeadlineTime, setRegistrationDeadlineTime] = useState('23:59');
  const [enableCheckIn, setEnableCheckIn] = useState(false);
  const [positionQuotas, setPositionQuotas] = useState<PositionQuotas>(DEFAULT_POSITION_QUOTAS);
  const [feePerPlayer, setFeePerPlayer] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startTime, setStartTime] = useState('07:30');
  const [endTime, setEndTime] = useState('18:30');
  const [location, setLocation] = useState('155 Truong Chinh, Thanh Xuan, Hanoi (DVA Court - BTL Thong Tin)');
  const [mapsUrl, setMapsUrl] = useState('https://maps.app.goo.gl/hkqofjzojcUoE39M7');
  const [bannerUrl, setBannerUrl] = useState('');
  const [rulesPosterUrl, setRulesPosterUrl] = useState('');
  const [timelinePosterUrl, setTimelinePosterUrl] = useState('');
  const [rulesPdfViUrl, setRulesPdfViUrl] = useState('');
  const [rulesPdfViName, setRulesPdfViName] = useState('');
  const [rulesPdfEnUrl, setRulesPdfEnUrl] = useState('');
  const [rulesPdfEnName, setRulesPdfEnName] = useState('');
  const [groupSetFormat, setGroupSetFormat] = useState<TournamentSetFormat>('BO3');
  const [groupCustomFormat, setGroupCustomFormat] = useState('');
  const [knockoutSetFormat, setKnockoutSetFormat] = useState<TournamentSetFormat>('BO3');
  const [knockoutCustomFormat, setKnockoutCustomFormat] = useState('');
  const [netHeight, setNetHeight] = useState('');
  const [entryFeePerTeam, setEntryFeePerTeam] = useState(1000000);
  const [internalExpenseNote, setInternalExpenseNote] = useState('');
  const [dvaResultSummary, setDvaResultSummary] = useState('');
  const [rulesContent, setRulesContent] = useState('');
  const [rulesExtra, setRulesExtra] = useState({
    knockoutFormat: 'TOP8_QF' as TournamentKnockoutFormat,
    showFivbBlock: true,
    customFivbRules: '',
    showEligibilityBlock: true,
    eligibilityTitle: '',
    customEligibilityRules: '',
    eligibilityNote: '',
    showSpectatorBlock: true,
    spectatorFeeValue: '',
    spectatorFeeNote: '',
    spectatorFreePolicy: '',
    showOperationsBlock: true,
  });
  const [prizeMode, setPrizeMode] = useState<TournamentPrizeMode>('CASH_AND_TROPHIES');
  const [prizeConfig, setPrizeConfig] = useState<TournamentPrizeTier[]>(DEFAULT_PRIZES);

  // DVA_FOCUS optional podium overrides
  const [firstName, setFirstName] = useState('');
  const [secondName, setSecondName] = useState('');
  const [thirdName, setThirdName] = useState('');

  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingRulesPoster, setUploadingRulesPoster] = useState(false);
  const [uploadingTimelinePoster, setUploadingTimelinePoster] = useState(false);
  const [uploadingPdfVi, setUploadingPdfVi] = useState(false);
  const [uploadingPdfEn, setUploadingPdfEn] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setName(editing.name);
      setSubtitle(editing.subtitle || '');
      setSlug(editing.slug || '');
      setMode(editing.mode);
      setTrackingMode(editing.trackingMode || 'FULL_BRACKET');
      setStatus(editing.status);
      setIsActive(editing.isActive !== false);
      setIsRegistrationOpen(Boolean(editing.isRegistrationOpen));
      setIsRosterLocked(Boolean(editing.isRosterLocked));
      setRequireBirthYear(Boolean(editing.requireBirthYear));
      setGenderRestriction(editing.genderRestriction || 'ALL');
      setMinFemalePerTeam(Math.max(0, Number(editing.minFemalePerTeam) || (editing.genderRestriction === 'MIXED' ? 1 : 0)));
      setMaxTeams(editing.maxTeams || 8);
      setMaxSquadSize(editing.maxSquadSize || 14);
      setRegistrationDeadline(editing.registrationDeadline || '');
      setRegistrationDeadlineTime(editing.registrationDeadlineTime || '23:59');
      setEnableCheckIn(editing.mode === 'PARTICIPATING' && Boolean(editing.positionQuotas));
      setPositionQuotas(editing.positionQuotas ? { ...editing.positionQuotas } : { ...DEFAULT_POSITION_QUOTAS });
      setFeePerPlayer(editing.feePerPlayer || 0);
      setStartDate(editing.startDate || '');
      setEndDate(editing.endDate || editing.startDate || '');
      setStartTime(editing.startTime || '07:30');
      setEndTime(editing.endTime || '');
      setLocation(editing.location || '155 Truong Chinh, Thanh Xuan, Hanoi (DVA Court - BTL Thong Tin)');
      setMapsUrl(editing.mapsUrl || '');
      setBannerUrl(editing.bannerUrl || '');
      setRulesPosterUrl(editing.rulesPosterUrl || '');
      setTimelinePosterUrl(editing.timelinePosterUrl || '');
      setRulesPdfViUrl(editing.rulesPdfViUrl || '');
      setRulesPdfViName(editing.rulesPdfViName || '');
      setRulesPdfEnUrl(editing.rulesPdfEnUrl || '');
      setRulesPdfEnName(editing.rulesPdfEnName || '');
      const savedGroup = editing.groupSetFormat || 'BO3';
      if (isPresetTournamentSetFormat(savedGroup)) {
        setGroupSetFormat(savedGroup.toUpperCase());
        setGroupCustomFormat('');
      } else {
        setGroupSetFormat('CUSTOM');
        setGroupCustomFormat(savedGroup);
      }
      const savedKo = editing.knockoutSetFormat || 'BO3';
      if (isPresetTournamentSetFormat(savedKo)) {
        setKnockoutSetFormat(savedKo.toUpperCase());
        setKnockoutCustomFormat('');
      } else {
        setKnockoutSetFormat('CUSTOM');
        setKnockoutCustomFormat(savedKo);
      }
      setNetHeight(editing.netHeight || '');
      setEntryFeePerTeam(editing.entryFeePerTeam || 0);
      setInternalExpenseNote(editing.internalExpenseNote || '');
      setDvaResultSummary(editing.dvaResultSummary || '');
      setRulesContent(editing.rulesContent || '');
      const rx = editing.rulesExtraConfig || {};
      setRulesExtra({
        knockoutFormat: rx.knockoutFormat === 'TOP4_SF' ? 'TOP4_SF' : 'TOP8_QF',
        showFivbBlock: rx.showFivbBlock !== false,
        customFivbRules: rx.customFivbRules || '',
        showEligibilityBlock: rx.showEligibilityBlock !== false,
        eligibilityTitle: rx.eligibilityTitle || '',
        customEligibilityRules: rx.customEligibilityRules || '',
        eligibilityNote: rx.eligibilityNote || '',
        showSpectatorBlock: rx.showSpectatorBlock !== false,
        spectatorFeeValue: rx.spectatorFeeValue || '',
        spectatorFeeNote: rx.spectatorFeeNote || '',
        spectatorFreePolicy: rx.spectatorFreePolicy || '',
        showOperationsBlock: rx.showOperationsBlock !== false,
      });
      const loadedPrizes = editing.prizeConfig?.length ? editing.prizeConfig : DEFAULT_PRIZES;
      setPrizeConfig(loadedPrizes);
      setPrizeMode(editing.prizeConfig?.length ? resolveTournamentPrizeMode(editing.prizeConfig) : 'HONOR_ONLY');
      setFirstName(editing.podiumOverride?.firstName || '');
      setSecondName(editing.podiumOverride?.secondName || '');
      setThirdName(editing.podiumOverride?.thirdName || '');
    } else {
      const today = getTodayLocalYmd();
      setName('');
      setSubtitle('1-Day 8-Team Championship · 2 Parallel Courts');
      setSlug('');
      setMode('HOSTED');
      setTrackingMode('FULL_BRACKET');
      setStatus('UPCOMING');
      setIsActive(true);
      setIsRegistrationOpen(true);
      setIsRosterLocked(false);
      setRequireBirthYear(false);
      setGenderRestriction('ALL');
      setMinFemalePerTeam(0);
      setMaxTeams(8);
      setMaxSquadSize(14);
      setRegistrationDeadline('');
      setRegistrationDeadlineTime('23:59');
      setEnableCheckIn(false);
      setPositionQuotas({ ...DEFAULT_POSITION_QUOTAS });
      setFeePerPlayer(0);
      setStartDate(today);
      setEndDate(today);
      setStartTime('07:30');
      setEndTime('18:30');
      setLocation('155 Truong Chinh, Thanh Xuan, Hanoi (DVA Court - BTL Thong Tin)');
      setMapsUrl('https://maps.app.goo.gl/hkqofjzojcUoE39M7');
      setBannerUrl('');
      setRulesPosterUrl('');
      setTimelinePosterUrl('');
      setRulesPdfViUrl('');
      setRulesPdfViName('');
      setRulesPdfEnUrl('');
      setRulesPdfEnName('');
      setGroupSetFormat('BO3');
      setGroupCustomFormat('');
      setKnockoutSetFormat('BO3');
      setKnockoutCustomFormat('');
      setNetHeight('');
      setEntryFeePerTeam(1000000);
      setInternalExpenseNote('');
      setDvaResultSummary('');
      setRulesContent(
        `1. COMPETITION FORMAT\n- 8 teams divided into 2 pools (Pool A & Pool B).\n- Group Stage: Single round-robin (must win each set by a 2-point margin).\n- Knockout Stage: Cross-pool Quarterfinals (1A vs 4B, 3A vs 2B, 2A vs 3B, 4A vs 1B), BO3 (Sets 1-2 to 25 pts, Deciding Set 3 to 15 pts — must lead by 2 points to win).\n\n2. STANDINGS & TIE-BREAKERS\n- Ranking Order: Match Wins (W) -> Set Diff (Set ±) -> Point Diff (Pt ±) -> Head-to-Head (H2H).\n\n3. CHECK-IN & UNIFORM\n- Captains must check in 30 minutes before kick-off. All players must wear numbered jerseys.`
      );
      setRulesExtra({
        knockoutFormat: 'TOP8_QF',
        showFivbBlock: true,
        customFivbRules: '',
        showEligibilityBlock: true,
        eligibilityTitle: '',
        customEligibilityRules: '',
        eligibilityNote: '',
        showSpectatorBlock: true,
        spectatorFeeValue: '',
        spectatorFeeNote: '',
        spectatorFreePolicy: '',
        showOperationsBlock: true,
      });
      setPrizeMode('CASH_AND_TROPHIES');
      setPrizeConfig(DEFAULT_PRIZES);
      setFirstName('');
      setSecondName('');
      setThirdName('');
    }
  }, [isOpen, editing]);

  if (!isOpen) return null;

  const handleBannerUpload = async (file?: File) => {
    if (!file) return;
    setUploadingBanner(true);
    try {
      const res = await uploadToCloudinary(file, buildCloudinaryFolder('tournaments', 'banners'));
      setBannerUrl(res.secure_url || res.url);
      notify(`Banner uploaded (${res.folder}).`);
    } catch {
      notify('Banner upload failed.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handlePosterUpload = async (kind: 'rules' | 'timeline', file?: File) => {
    if (!file) return;
    const setBusy = kind === 'rules' ? setUploadingRulesPoster : setUploadingTimelinePoster;
    const setUrl = kind === 'rules' ? setRulesPosterUrl : setTimelinePosterUrl;
    setBusy(true);
    try {
      const res = await uploadToCloudinary(file, buildCloudinaryFolder('tournaments', 'posters'));
      setUrl(res.secure_url || res.url);
      notify(`${kind === 'rules' ? 'Poster Điều Lệ' : 'Bảng Timeline'} đã tải lên thành công.`);
    } catch {
      notify('Tải ảnh tài liệu giải thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleRulesPdfUpload = async (lang: 'vi' | 'en', file?: File) => {
    if (!file) return;
    const setBusy = lang === 'vi' ? setUploadingPdfVi : setUploadingPdfEn;
    const setUrl = lang === 'vi' ? setRulesPdfViUrl : setRulesPdfEnUrl;
    const setName = lang === 'vi' ? setRulesPdfViName : setRulesPdfEnName;
    setBusy(true);
    try {
      const res = await uploadPdfToCloudinary(file, buildCloudinaryFolder('tournaments', 'rules'));
      setUrl(res.secure_url || res.url);
      setName(res.originalFilename || file.name);
      notify(`Đã tải lên Điều Lệ ${lang === 'vi' ? 'Tiếng Việt' : 'Tiếng Anh'} (${file.name}).`);
    } catch (err: any) {
      notify(err?.message || 'Tải file PDF điều lệ thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !startDate) {
      notify('Tournament name and start date are required.');
      return;
    }
    setSaving(true);
    try {
      const hasPodiumOverride =
        trackingMode === 'DVA_FOCUS' && (firstName.trim() || secondName.trim() || thirdName.trim());
      const existingOverride = editing?.podiumOverride || null;
      const preservedDreamTeam = existingOverride?.dreamTeam ?? undefined;
      const preservedAwards = existingOverride?.awards ?? undefined;

      const nextPodiumOverride = hasPodiumOverride
        ? {
            ...(existingOverride || {}),
            firstName: firstName.trim() || undefined,
            secondName: secondName.trim() || undefined,
            thirdName: thirdName.trim() || undefined,
          }
        : preservedDreamTeam || preservedAwards?.length
        ? {
            ...(existingOverride || {}),
            firstName: undefined,
            secondName: undefined,
            thirdName: undefined,
          }
        : null;

      const resolvedGroupFormat =
        groupSetFormat === 'CUSTOM' ? groupCustomFormat.trim() || 'BO3' : groupSetFormat;
      const resolvedKnockoutFormat =
        knockoutSetFormat === 'CUSTOM' ? knockoutCustomFormat.trim() || 'BO3' : knockoutSetFormat;

      await onSave(
        {
          name: name.trim(),
          subtitle: subtitle.trim() || undefined,
          slug: slug.trim() || undefined,
          mode,
          trackingMode: mode === 'HOSTED' ? 'FULL_BRACKET' : trackingMode,
          status,
          isActive,
          isRegistrationOpen:
            mode === 'HOSTED' ? isRegistrationOpen : enableCheckIn ? isRegistrationOpen : false,
          isRosterLocked,
          requireBirthYear,
          genderRestriction,
          minFemalePerTeam:
            genderRestriction === 'MIXED'
              ? Math.max(1, Math.min(14, Number(minFemalePerTeam) || 1))
              : Math.max(0, Math.min(14, Number(minFemalePerTeam) || 0)),
          maxTeams: Math.max(4, Math.min(32, Number(maxTeams) || 8)),
          maxSquadSize: Math.max(6, Math.min(30, Number(maxSquadSize) || 14)),
          registrationDeadline: registrationDeadline || (editing ? '' : undefined),
          registrationDeadlineTime:
            registrationDeadline
              ? registrationDeadlineTime.trim() || '23:59'
              : editing
                ? ''
                : undefined,
          positionQuotas: mode === 'PARTICIPATING' ? (enableCheckIn ? positionQuotas : null) : null,
          feePerPlayer:
            mode === 'PARTICIPATING' && enableCheckIn
              ? Math.max(0, Math.round(Number(feePerPlayer) || 0))
              : 0,
          startDate,
          endDate: endDate || startDate,
          startTime: startTime.trim() || '07:30',
          endTime: endTime.trim() || '',
          location: location.trim(),
          mapsUrl: mapsUrl.trim() || undefined,
          bannerUrl: bannerUrl.trim() || undefined,
          rulesPosterUrl: rulesPosterUrl.trim() || (editing ? '' : undefined),
          timelinePosterUrl: timelinePosterUrl.trim() || (editing ? '' : undefined),
          rulesPdfViUrl: rulesPdfViUrl.trim() || (editing ? '' : undefined),
          rulesPdfViName: rulesPdfViUrl.trim()
            ? (rulesPdfViName.trim() || 'Dieu-Le-Tieng-Viet.pdf')
            : (editing ? '' : undefined),
          rulesPdfEnUrl: rulesPdfEnUrl.trim() || (editing ? '' : undefined),
          rulesPdfEnName: rulesPdfEnUrl.trim()
            ? (rulesPdfEnName.trim() || 'Official-Rules-EN.pdf')
            : (editing ? '' : undefined),
          groupSetFormat: resolvedGroupFormat,
          knockoutSetFormat: resolvedKnockoutFormat,
          netHeight: netHeight.trim() || (editing ? '' : undefined),
          entryFeePerTeam: Math.max(0, Math.round(Number(entryFeePerTeam) || 0)),
          internalExpenseNote: mode === 'PARTICIPATING' ? internalExpenseNote.trim() : undefined,
          dvaResultSummary: dvaResultSummary.trim() || undefined,
          rulesContent: rulesContent.trim() || undefined,
          rulesExtraConfig: (() => {
            const out: TournamentRulesExtraConfig = {};
            if (rulesExtra.knockoutFormat === 'TOP4_SF') out.knockoutFormat = 'TOP4_SF';
            if (!rulesExtra.showFivbBlock) out.showFivbBlock = false;
            if (rulesExtra.customFivbRules.trim()) out.customFivbRules = rulesExtra.customFivbRules.trim();
            if (!rulesExtra.showEligibilityBlock) out.showEligibilityBlock = false;
            if (rulesExtra.eligibilityTitle.trim()) out.eligibilityTitle = rulesExtra.eligibilityTitle.trim();
            if (rulesExtra.customEligibilityRules.trim()) out.customEligibilityRules = rulesExtra.customEligibilityRules.trim();
            if (rulesExtra.eligibilityNote.trim()) out.eligibilityNote = rulesExtra.eligibilityNote.trim();
            if (!rulesExtra.showSpectatorBlock) out.showSpectatorBlock = false;
            if (rulesExtra.spectatorFeeValue.trim()) out.spectatorFeeValue = rulesExtra.spectatorFeeValue.trim();
            if (rulesExtra.spectatorFeeNote.trim()) out.spectatorFeeNote = rulesExtra.spectatorFeeNote.trim();
            if (rulesExtra.spectatorFreePolicy.trim()) out.spectatorFreePolicy = rulesExtra.spectatorFreePolicy.trim();
            if (!rulesExtra.showOperationsBlock) out.showOperationsBlock = false;
            return Object.keys(out).length > 0 ? out : null;
          })(),
          prizeConfig: prizeConfig
            .filter((p) => p.label.trim())
            .map((p) => ({
              rank: p.rank.trim() || 'BONUS',
              label: p.label.trim(),
              cashAmount: prizeMode === 'HONOR_ONLY' ? 0 : Math.max(0, Number(p.cashAmount) || 0),
              nonCashReward: (p.nonCashReward || '').trim(),
              prizeMode,
            })),
          podiumOverride: nextPodiumOverride,
        },
        editing?.id
      );
      onClose();
    } catch (err: any) {
      notify(err?.message || 'Unable to save tournament.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-full sm:max-w-3xl bg-[#0D0F14]/95 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] text-white max-h-[90dvh] overflow-y-auto no-scrollbar">
        <div className="sticky top-0 z-10 bg-[#111827]/95 backdrop-blur px-6 py-4 border-b border-[#1E293B] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#F97316]" />
            <div>
              <h3 className="font-heading font-black text-base text-white">
                {editing ? `Edit Tournament: ${editing.name}` : 'Create New Tournament'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Configure Hosting vs. Participating mode, entry fee, format, prizes, and rules.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs">
          {/* Mode & Status Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Role / Mode *</label>
              <select
                value={mode}
                onChange={(e) => {
                  const next = e.target.value as TournamentMode;
                  setMode(next);
                  if (next === 'HOSTED') {
                    setTrackingMode('FULL_BRACKET');
                    if (!location) {
                      setLocation('155 Truong Chinh, Thanh Xuan, Hanoi (DVA Court - BTL Thong Tin)');
                    }
                  } else {
                    if (!editing && entryFeePerTeam === 1000000) setEntryFeePerTeam(0);
                    setEnableCheckIn(true);
                    setIsRegistrationOpen(true);
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white font-semibold"
              >
                <option value="HOSTED">DVA Hosted (Revenue Enabled)</option>
                <option value="PARTICIPATING">DVA Participating / Away (No Revenue)</option>
              </select>
            </div>

            {mode === 'PARTICIPATING' ? (
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Tracking Scope</label>
                <select
                  value={trackingMode}
                  onChange={(e) => setTrackingMode(e.target.value as TournamentTrackingMode)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white font-semibold"
                >
                  <option value="FULL_BRACKET">Full Bracket Mode (Multi-Team)</option>
                  <option value="DVA_FOCUS">DVA Focus Mode (Quick Entry)</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Entry Fee / Team (VND)</label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={entryFeePerTeam}
                  onChange={(e) => setEntryFeePerTeam(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-[#FACC15] font-mono font-bold"
                />
              </div>
            )}

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Tournament Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TournamentStatus)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white font-semibold"
              >
                <option value="UPCOMING">UPCOMING (Registration / Pre-event)</option>
                <option value="ONGOING">ONGOING (Live Matchday)</option>
                <option value="COMPLETED">COMPLETED (Archive & Podium)</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>
          </div>

          {/* Core Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Tournament Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. DVA Open Cup 2026"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white font-semibold"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">URL Slug (auto if blank)</label>
              <input
                type="text"
                placeholder="e.g. dva-open-cup-2026"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-slate-300 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Subtitle / Tagline</label>
            <input
              type="text"
              placeholder="e.g. 1-Day 8-Team Invitational Championship · 2 Parallel Courts"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white"
            />
          </div>

          {/* Schedule & Timing */}
          <div className="p-4 rounded-2xl bg-[#0B0F19] border border-[#1E293B] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-200 font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#F97316]" />
                <span>Schedule &amp; Timing</span>
              </span>
              <span className="text-[11px] text-slate-400">
                Single-day syncs End Date automatically; change End Date for multi-day events.
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Start Date *</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (!endDate || endDate === startDate || (next && endDate < next)) {
                      setEndDate(next);
                    }
                    setStartDate(next);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#1E293B] text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">End Date</label>
                <input
                  type="date"
                  min={startDate || undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#1E293B] text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Start Time</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#1E293B] text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">End Time</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl bg-[#111827] border text-white ${
                    startDate &&
                    (endDate || startDate) === startDate &&
                    startTime &&
                    endTime &&
                    endTime < startTime
                      ? 'border-amber-500'
                      : 'border-[#1E293B]'
                  }`}
                />
              </div>
            </div>

            {startDate && endDate && endDate < startDate && (
              <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>End Date ({endDate}) is earlier than Start Date ({startDate}). Please double-check.</span>
              </p>
            )}

            {startDate &&
              (endDate || startDate) === startDate &&
              startTime &&
              endTime &&
              endTime < startTime && (
                <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    End Time ({endTime}) is earlier than Start Time ({startTime}) on the same day. Please check closing time.
                  </span>
                </p>
              )}
          </div>

          {/* Match Format, Max Teams & Max Squad Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <label className="block text-slate-300 font-semibold">Group Format</label>
              <select
                value={groupSetFormat}
                onChange={(e) => setGroupSetFormat(e.target.value as TournamentSetFormat)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white"
              >
                <option value="BO3">BO3 (Best of 3: 25-25-15)</option>
                <option value="BO2">BO2 (2 Sets: 25-25)</option>
                <option value="BO1_25">1 Set (25 pts, win by 2) — 1 set 25 điểm</option>
                <option value="BO1_31">1 Set (31 pts, win by 2) — 1 set 31 điểm</option>
                <option value="CUSTOM">Thể thức khác (Nhập tự do...)</option>
              </select>
              {groupSetFormat === 'CUSTOM' && (
                <input
                  type="text"
                  maxLength={60}
                  value={groupCustomFormat}
                  onChange={(e) => setGroupCustomFormat(e.target.value)}
                  placeholder="VD: 1 Set 21 điểm, Set 3 chạm 15..."
                  className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#F97316]/50 text-white text-xs"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-slate-300 font-semibold">Knockout Format</label>
              <select
                value={knockoutSetFormat}
                onChange={(e) => setKnockoutSetFormat(e.target.value as TournamentSetFormat)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white"
              >
                <option value="BO3">BO3 (Best of 3: 25-25-15)</option>
                <option value="BO2">BO2 (2 Sets: 25-25)</option>
                <option value="BO1_25">1 Set (25 pts, win by 2) — 1 set 25 điểm</option>
                <option value="BO1_31">1 Set (31 pts, win by 2) — 1 set 31 điểm</option>
                <option value="CUSTOM">Thể thức khác (Nhập tự do...)</option>
              </select>
              {knockoutSetFormat === 'CUSTOM' && (
                <input
                  type="text"
                  maxLength={60}
                  value={knockoutCustomFormat}
                  onChange={(e) => setKnockoutCustomFormat(e.target.value)}
                  placeholder="VD: BO3 (Set 3 chạm 15)..."
                  className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#F97316]/50 text-white text-xs"
                />
              )}
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1.5">
                Max Teams <span className="text-[10px] text-slate-500 font-normal">(4–32 đội)</span>
              </label>
              <input
                type="number"
                min={4}
                max={32}
                value={maxTeams}
                onChange={(e) => setMaxTeams(Number(e.target.value) || 8)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1.5">
                Max Squad Size <span className="text-[10px] text-slate-500 font-normal">(VĐV/đội)</span>
              </label>
              <input
                type="number"
                min={6}
                max={30}
                value={maxSquadSize}
                onChange={(e) => setMaxSquadSize(Number(e.target.value) || 14)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-sky-300 font-mono font-bold tabular-nums"
              />
            </div>
          </div>

          {/* Venue Location, Optional Net Height & Athlete Gender Restriction */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className={genderRestriction === 'MIXED' || minFemalePerTeam > 0 ? 'lg:col-span-4' : 'lg:col-span-5'}>
              <label className="block text-slate-300 font-semibold mb-1">Venue Location *</label>
              <input type="text" required value={location} onChange={(e) => setLocation(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white" />
            </div>
            <div className="lg:col-span-4">
              <label className="block text-amber-300 font-semibold mb-1">
                Độ cao lưới / Net Height <span className="text-[10px] text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                maxLength={160}
                value={netHeight}
                onChange={(e) => setNetHeight(e.target.value)}
                placeholder="VD: Nam: 2m43 | Nữ: 2m24 hoặc Mixed 6v6: 2m35"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-amber-200 font-semibold placeholder:font-normal placeholder:text-slate-500"
              />
            </div>
            <div className={genderRestriction === 'MIXED' || minFemalePerTeam > 0 ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <label className="block text-slate-300 font-semibold mb-1">Đối tượng / Giới tính VĐV</label>
              <select
                value={genderRestriction}
                onChange={(e) => {
                  const next = e.target.value as TournamentGenderRestriction;
                  setGenderRestriction(next);
                  setMinFemalePerTeam(next === 'MIXED' ? Math.max(1, minFemalePerTeam) : 0);
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white"
              >
                <option value="ALL">Tất cả (ALL)</option>
                <option value="MIXED">Mixed Gender (Bắt buộc có Nữ)</option>
                <option value="FEMALE">Chỉ Nữ (FEMALE Only)</option>
                <option value="MALE">Chỉ Nam (MALE Only)</option>
              </select>
            </div>
            {(genderRestriction === 'MIXED' || minFemalePerTeam > 0) && (
              <div className="lg:col-span-2">
                <label className="block text-pink-300 font-semibold mb-1">Tối thiểu Nữ / Đội</label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={minFemalePerTeam}
                  onChange={(e) => setMinFemalePerTeam(Math.max(0, Math.min(6, Number(e.target.value) || 0)))}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F19] border border-pink-500/40 text-pink-200 font-mono font-bold tabular-nums"
                />
              </div>
            )}
          </div>

          {/* Visibility, Registration & Eligibility Toggles */}
          <div className="space-y-3 p-3.5 rounded-2xl bg-[#0B0F19] border border-[#1E293B]">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-[#F97316] w-4 h-4"
                />
                <span className="font-bold text-white">Published on Public /tournaments</span>
              </label>
              {mode === 'HOSTED' && (
                <>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRegistrationOpen}
                      onChange={(e) => setIsRegistrationOpen(e.target.checked)}
                      className="accent-emerald-500 w-4 h-4"
                    />
                    <span className="font-bold text-emerald-300">Open Public Captain Registration</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2 ml-auto">
                    <span className="text-slate-400">Reg. Deadline:</span>
                    <input
                      type="date"
                      value={registrationDeadline}
                      onChange={(e) => setRegistrationDeadline(e.target.value)}
                      className="px-2.5 py-1 rounded-lg bg-[#111827] border border-[#1E293B] text-white"
                    />
                    <input
                      type="time"
                      value={registrationDeadlineTime}
                      onChange={(e) => setRegistrationDeadlineTime(e.target.value)}
                      aria-label="Registration Deadline Time"
                      className="px-2.5 py-1 rounded-lg bg-[#111827] border border-[#1E293B] text-white font-mono"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2.5 border-t border-[#1E293B]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireBirthYear}
                  onChange={(e) => setRequireBirthYear(e.target.checked)}
                  className="accent-[#38BDF8] w-4 h-4"
                />
                <span className="font-bold text-sky-300">
                  Require Athlete Birth Year on Registration (Private Admin Audit Only)
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer ml-auto">
                <input
                  type="checkbox"
                  checked={isRosterLocked}
                  onChange={(e) => setIsRosterLocked(e.target.checked)}
                  className="accent-red-500 w-4 h-4"
                />
                <span className="font-bold text-amber-300">Lock Official Rosters</span>
              </label>
            </div>
          </div>

          {/* Banner Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-slate-300 font-semibold mb-1">Tournament Banner URL</label>
              <input
                type="text"
                placeholder="https://res.cloudinary.com/..."
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-slate-300"
              />
            </div>
            <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold flex items-center justify-center gap-2 cursor-pointer">
              {uploadingBanner ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-[#38BDF8]" />}
              <span>{uploadingBanner ? 'Uploading...' : 'Upload Banner'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleBannerUpload(e.target.files?.[0])}
              />
            </label>
          </div>

          {/* Official BTC Posters Upload (Poster Điều Lệ & Bảng Timeline Lịch Đấu — tối đa 2 ảnh) */}
          <div className="p-4 rounded-2xl bg-[#0B0F19] border border-[#1E293B] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-200 font-bold flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#F97316]" />
                <span>Ảnh Tài Liệu Gốc BTC (Poster Điều Lệ &amp; Bảng Timeline Lịch Đấu)</span>
              </span>
              <span className="text-[11px] text-slate-400">
                Tối đa 2 ảnh — hiển thị kèm phóng to trên trang giải &amp; trang tuyển quân
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Slot 1: Poster Điều Lệ */}
              <div className="p-3 rounded-xl bg-[#111827] border border-[#1E293B] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-orange-300 text-[11px]">1. Poster Điều Lệ Giải</span>
                  {rulesPosterUrl && (
                    <button
                      type="button"
                      onClick={() => setRulesPosterUrl('')}
                      className="text-[10px] text-red-400 hover:underline cursor-pointer"
                    >
                      Xóa ảnh
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="https://res.cloudinary.com/..."
                    value={rulesPosterUrl}
                    onChange={(e) => setRulesPosterUrl(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0B0F19] border border-[#1E293B] text-[11px] text-slate-300"
                  />
                  <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0">
                    {uploadingRulesPoster ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-[#F97316]" />
                    )}
                    <span>Tải ảnh</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePosterUpload('rules', e.target.files?.[0])}
                    />
                  </label>
                </div>
                {rulesPosterUrl && (
                  <img
                    src={optimizeCloudinaryUrl(rulesPosterUrl, 'card')}
                    alt="Preview Poster Điều Lệ"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-28 object-contain rounded-lg bg-[#080B12] border border-white/10"
                  />
                )}
              </div>

              {/* Slot 2: Bảng Timeline Lịch Đấu */}
              <div className="p-3 rounded-xl bg-[#111827] border border-[#1E293B] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-300 text-[11px]">2. Bảng Timeline Lịch Đấu</span>
                  {timelinePosterUrl && (
                    <button
                      type="button"
                      onClick={() => setTimelinePosterUrl('')}
                      className="text-[10px] text-red-400 hover:underline cursor-pointer"
                    >
                      Xóa ảnh
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="https://res.cloudinary.com/..."
                    value={timelinePosterUrl}
                    onChange={(e) => setTimelinePosterUrl(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0B0F19] border border-[#1E293B] text-[11px] text-slate-300"
                  />
                  <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0">
                    {uploadingTimelinePoster ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
                    )}
                    <span>Tải ảnh</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePosterUpload('timeline', e.target.files?.[0])}
                    />
                  </label>
                </div>
                {timelinePosterUrl && (
                  <img
                    src={optimizeCloudinaryUrl(timelinePosterUrl, 'card')}
                    alt="Preview Bảng Timeline"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-28 object-contain rounded-lg bg-[#080B12] border border-white/10"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Official Rules PDF Upload (Tiếng Việt & Tiếng Anh — tối đa 10MB/file) */}
          <div className="p-4 rounded-2xl bg-[#0B0F19] border border-[#1E293B] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-200 font-bold flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-rose-400" />
                <span>File Điều Lệ Chính Thức (PDF)</span>
              </span>
              <span className="text-[11px] text-slate-400">
                Chỉ chấp nhận .pdf (tối đa 10MB) — hiển thị &amp; xem trực tiếp trên trang Overview &amp; Rules
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([
                {
                  lang: 'vi' as const,
                  title: '1. Điều Lệ Tiếng Việt (PDF)',
                  badge: 'VI',
                  fallbackName: 'Dieu-Le-Tieng-Viet.pdf',
                  url: rulesPdfViUrl,
                  name: rulesPdfViName,
                  busy: uploadingPdfVi,
                  clear: () => { setRulesPdfViUrl(''); setRulesPdfViName(''); },
                  titleCls: 'text-orange-300',
                  badgeCls: 'bg-orange-500/15 border-orange-500/30 text-orange-200',
                  hoverCls: 'hover:text-orange-300',
                  borderHoverCls: 'hover:border-[#F97316]/60',
                  accentCls: 'text-[#F97316]',
                },
                {
                  lang: 'en' as const,
                  title: '2. Điều Lệ Tiếng Anh (PDF)',
                  badge: 'EN',
                  fallbackName: 'Official-Rules-EN.pdf',
                  url: rulesPdfEnUrl,
                  name: rulesPdfEnName,
                  busy: uploadingPdfEn,
                  clear: () => { setRulesPdfEnUrl(''); setRulesPdfEnName(''); },
                  titleCls: 'text-sky-300',
                  badgeCls: 'bg-sky-500/15 border-sky-500/30 text-sky-200',
                  hoverCls: 'hover:text-sky-300',
                  borderHoverCls: 'hover:border-[#38BDF8]/60',
                  accentCls: 'text-[#38BDF8]',
                },
              ]).map((slot) => (
                <div key={slot.lang} className="p-3 rounded-xl bg-[#111827] border border-[#1E293B] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-bold text-[11px] flex items-center gap-1.5 ${slot.titleCls}`}>
                      <span>{slot.title}</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[9px] font-mono ${slot.badgeCls}`}>
                        {slot.badge}
                      </span>
                    </span>
                    {slot.url && (
                      <button
                        type="button"
                        onClick={slot.clear}
                        className="text-[10px] font-bold text-red-400 hover:text-red-300 hover:underline cursor-pointer"
                      >
                        Xoá
                      </button>
                    )}
                  </div>

                  {slot.url ? (
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0B0F19] border border-white/10">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
                          <FileText className="w-3.5 h-3.5" />
                        </span>
                        <a
                          href={slot.url}
                          target="_blank"
                          rel="noreferrer"
                          title={slot.name || slot.fallbackName}
                          className={`text-[11px] font-semibold text-slate-100 ${slot.hoverCls} truncate inline-flex items-center gap-1`}
                        >
                          <span className="truncate">{slot.name || slot.fallbackName}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                        </a>
                      </div>
                      <label className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0">
                        {slot.busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className={`w-3 h-3 ${slot.accentCls}`} />}
                        <span>Thay PDF</span>
                        <input
                          type="file"
                          accept="application/pdf,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            handleRulesPdfUpload(slot.lang, file);
                          }}
                        />
                      </label>
                    </div>
                  ) : (
                    <label className={`w-full px-3 py-2.5 rounded-lg bg-[#0B0F19] hover:bg-slate-800/80 border border-dashed border-slate-700 ${slot.borderHoverCls} text-slate-300 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors`}>
                      {slot.busy ? <Loader2 className={`w-3.5 h-3.5 animate-spin ${slot.accentCls}`} /> : <Upload className={`w-3.5 h-3.5 ${slot.accentCls}`} />}
                      <span>{slot.busy ? 'Đang tải PDF...' : 'Tải PDF'}</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          handleRulesPdfUpload(slot.lang, file);
                        }}
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* PARTICIPATING Mode Summary & Expense Note */}
          {mode === 'PARTICIPATING' && (
            <div className="p-4 rounded-2xl bg-sky-950/20 border border-sky-800/40 space-y-3">
              <p className="text-[11px] font-bold text-sky-300 uppercase tracking-wider">
                DVA Participating Mode (Zero Club Revenue Impact)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">DVA Final Result Summary</label>
                  <input
                    type="text"
                    placeholder="e.g. 3rd Place — FCB Open Cup 2025"
                    value={dvaResultSummary}
                    onChange={(e) => setDvaResultSummary(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Internal Expense / Fund Note (Admin Only)</label>
                  <input
                    type="text"
                    placeholder="e.g. Entry fund 1.2M + travel (not counted in revenue)"
                    value={internalExpenseNote}
                    onChange={(e) => setInternalExpenseNote(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-slate-300"
                  />
                </div>
              </div>
              {/* Invitational Squad Check-In & Position Quota Configuration */}
              <div className="p-3.5 rounded-2xl bg-[#0B0F19] border border-sky-700/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableCheckIn}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setEnableCheckIn(checked);
                        if (checked) setIsRegistrationOpen(true);
                      }}
                      className="accent-[#F97316] w-4 h-4"
                    />
                    <span className="font-bold text-white">
                      Bật Cổng Đăng Ký Ứng Tuyển Giải Mời (Chọn Đội Hình &amp; Gửi Mail)
                    </span>
                  </label>
                  {enableCheckIn && (
                    <button
                      type="button"
                      onClick={() => setPositionQuotas({ ...DEFAULT_POSITION_QUOTAS })}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-bold text-sky-300 cursor-pointer"
                    >
                      Mặc định (3-2-2-1-1)
                    </button>
                  )}
                </div>

                {enableCheckIn && (
                  <div className="space-y-3 pt-2 border-t border-white/10">
                    {/* Position Quota Grid */}
                    <div>
                      <span className="block text-[11px] font-bold text-slate-300 mb-1.5">
                        Chỉ tiêu dự kiến theo từng vị trí (OH · MB · OP · S · L — mở đăng ký tự do, Superadmin duyệt chọn)
                      </span>
                      <div className="grid grid-cols-5 gap-2">
                        {POSITION_QUOTA_ORDER.map((pos) => (
                          <div key={pos} className="space-y-1">
                            <label className="block text-center text-[10px] font-mono font-black text-sky-300">
                              {pos}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={positionQuotas[pos]}
                              onChange={(e) =>
                                setPositionQuotas((prev) => ({
                                  ...prev,
                                  [pos]: Math.max(0, Math.min(20, Number(e.target.value) || 0)),
                                }))
                              }
                              className="w-full px-2 py-2 rounded-xl bg-[#111827] border border-[#1E293B] text-center text-white font-mono font-bold tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Total Team Entry Fee (Auto-Split Per Player) + Live Preview */}
                    <div className="p-3 rounded-xl bg-[#111827] border border-amber-500/25 space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-amber-200 font-bold mb-1">
                            Tổng lệ phí tham dự của đội (VNĐ)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={50000}
                            value={entryFeePerTeam}
                            onChange={(e) => setEntryFeePerTeam(Math.max(0, Number(e.target.value) || 0))}
                            placeholder="VD: 2000000 (để 0 nếu chờ BTC thông báo)"
                            className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-[#FACC15] font-mono font-bold tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-400 font-semibold mb-1">
                            Hoặc mức cố định / VĐV (tùy chọn khi Tổng = 0)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={10000}
                            value={feePerPlayer}
                            onChange={(e) => setFeePerPlayer(Math.max(0, Number(e.target.value) || 0))}
                            placeholder="0"
                            className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-slate-200 font-mono tabular-nums"
                          />
                        </div>
                      </div>
                      {(() => {
                        const targetTotal = POSITION_QUOTA_ORDER.reduce(
                          (sum, pos) => sum + (Number(positionQuotas[pos]) || 0),
                          0
                        );
                        const preview = calculatePerPlayerFee({
                          totalTeamFee: entryFeePerTeam,
                          selectedCount: 0,
                          registeredCount: 0,
                          targetCount: targetTotal || maxSquadSize || 14,
                          fallbackPerPlayerFee: feePerPlayer,
                        });
                        if (preview.isFree) {
                          return (
                            <p className="text-[11px] text-slate-400">
                              Chưa nhập lệ phí (= 0) → Trang tuyển quân sẽ hiển thị{' '}
                              <strong className="text-slate-200">Lệ phí: Đang cập nhật (chia đều VĐV)</strong>{' '}
                              để tránh hiểu lầm là miễn phí.
                            </p>
                          );
                        }
                        if (preview.legacyFixedFee) {
                          return (
                            <p className="text-[11px] text-amber-200 font-mono tabular-nums">
                              Đang dùng mức cố định: <strong>{preview.perPlayerFee.toLocaleString('vi-VN')} đ / người</strong>.
                            </p>
                          );
                        }
                        return (
                          <p className="text-[11px] text-amber-200 leading-relaxed tabular-nums">
                            Tạm tính theo chỉ tiêu <strong className="font-mono">{preview.divisor} VĐV</strong>:{' '}
                            <strong className="text-[#FACC15] font-mono">
                              ~{preview.perPlayerFee.toLocaleString('vi-VN')} đ / người
                            </strong>{' '}
                            <span className="text-slate-400">
                              (làm tròn lên hàng nghìn; sẽ tự động chia lại chính xác theo số VĐV được chọn SELECTED).
                            </span>
                          </p>
                        );
                      })()}
                    </div>

                    {/* Deadline Date + Time */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">
                          Hạn chót đăng ký (Ngày)
                        </label>
                        <input
                          type="date"
                          value={registrationDeadline}
                          onChange={(e) => setRegistrationDeadline(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#1E293B] text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">
                          Giờ chốt (+07:00)
                        </label>
                        <input
                          type="time"
                          value={registrationDeadlineTime}
                          onChange={(e) => setRegistrationDeadlineTime(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#1E293B] text-white font-mono"
                        />
                      </div>
                    </div>

                    {/* Open Registration Toggle */}
                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isRegistrationOpen}
                          onChange={(e) => setIsRegistrationOpen(e.target.checked)}
                          className="accent-emerald-500 w-4 h-4"
                        />
                        <span className="font-bold text-emerald-300">Đang mở nhận đơn đăng ký</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {trackingMode === 'DVA_FOCUS' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="1st Place Team (Optional)"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white"
                  />
                  <input
                    type="text"
                    placeholder="2nd Place Team (Optional)"
                    value={secondName}
                    onChange={(e) => setSecondName(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white"
                  />
                  <input
                    type="text"
                    placeholder="3rd Place Team (Optional)"
                    value={thirdName}
                    onChange={(e) => setThirdName(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* Flexible Prize Structure */}
          <div className="p-4 rounded-2xl bg-[#0B0F19] border border-[#1E293B] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="text-slate-200 font-bold flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#FACC15]" />
                  <span>Flexible Prize Structure ({mode === 'HOSTED' ? 'Hosted' : 'Participating'})</span>
                </label>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Configure awards for both HOSTED &amp; PARTICIPATING modes (display only — never affects Club Verified Cashflow).
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPrizeConfig((prev) => [
                    ...prev,
                    {
                      rank: 'BONUS',
                      label: 'Special Award',
                      cashAmount: 0,
                      nonCashReward: 'Commemorative Banner & Medal',
                      prizeMode,
                    },
                  ])
                }
                className="px-2.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-slate-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Tier
              </button>
            </div>

            {/* Prize Format Toggle: HONOR_ONLY vs CASH_AND_TROPHIES */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPrizeMode('HONOR_ONLY')}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                  prizeMode === 'HONOR_ONLY'
                    ? 'bg-amber-500/10 border-amber-400 text-white shadow'
                    : 'bg-[#111827] border-[#1E293B] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Medal
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    prizeMode === 'HONOR_ONLY' ? 'text-[#FACC15]' : 'text-slate-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="font-bold text-xs flex items-center gap-1.5">
                    <span>Trophies, Medals &amp; Banners Only</span>
                    <span className="px-1.5 py-0.5 rounded bg-black/30 font-mono text-[9px] uppercase text-amber-300">
                      HONOR_ONLY
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    No cash payouts. Hide VND inputs &amp; highlight trophies, medals &amp; banners on public cards.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPrizeMode('CASH_AND_TROPHIES')}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                  prizeMode === 'CASH_AND_TROPHIES'
                    ? 'bg-emerald-500/10 border-emerald-500 text-white shadow'
                    : 'bg-[#111827] border-[#1E293B] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Banknote
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    prizeMode === 'CASH_AND_TROPHIES' ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="font-bold text-xs flex items-center gap-1.5">
                    <span>Cash Prize + Trophies/Medals</span>
                    <span className="px-1.5 py-0.5 rounded bg-black/30 font-mono text-[9px] uppercase text-emerald-300">
                      CASH_AND_TROPHIES
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {prizeMode === 'CASH_AND_TROPHIES'
                      ? `Pool preview: ${computeTotalCashPrize(prizeConfig).toLocaleString('vi-VN')} đ + honors.`
                      : 'Enable VND cash inputs per tier alongside trophies & medals.'}
                  </p>
                </div>
              </button>
            </div>

            {/* Column Headers */}
            {prizeConfig.length > 0 && (
              <div className="grid grid-cols-12 gap-2 px-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="col-span-2">Rank</span>
                <span className="col-span-3">Title / Tier</span>
                {prizeMode === 'CASH_AND_TROPHIES' && (
                  <span className="col-span-3 text-emerald-400">Cash Prize (VND)</span>
                )}
                <span className={prizeMode === 'CASH_AND_TROPHIES' ? 'col-span-3' : 'col-span-6'}>
                  Trophies, Medals &amp; Banners
                </span>
                <span className="col-span-1 text-center">Del</span>
              </div>
            )}

            <div className="space-y-2">
              {prizeConfig.map((tier, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={tier.rank}
                    onChange={(e) =>
                      setPrizeConfig((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, rank: e.target.value } : p))
                      )
                    }
                    placeholder="1ST"
                    className="col-span-2 px-2.5 py-2 rounded-lg bg-[#111827] border border-[#1E293B] font-mono text-amber-300"
                  />
                  <input
                    type="text"
                    value={tier.label}
                    onChange={(e) =>
                      setPrizeConfig((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, label: e.target.value } : p))
                      )
                    }
                    placeholder="Champion"
                    className="col-span-3 px-2.5 py-2 rounded-lg bg-[#111827] border border-[#1E293B]"
                  />
                  {prizeMode === 'CASH_AND_TROPHIES' && (
                    <input
                      type="number"
                      min={0}
                      step={100000}
                      value={tier.cashAmount ?? 0}
                      onChange={(e) =>
                        setPrizeConfig((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, cashAmount: Number(e.target.value) || 0 } : p))
                        )
                      }
                      placeholder="Cash VND (0 = none)"
                      className="col-span-3 px-2.5 py-2 rounded-lg bg-[#111827] border border-[#1E293B] font-mono text-emerald-400"
                    />
                  )}
                  <input
                    type="text"
                    value={tier.nonCashReward || ''}
                    onChange={(e) =>
                      setPrizeConfig((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, nonCashReward: e.target.value } : p))
                      )
                    }
                    placeholder="e.g. Championship Trophy + Gold Medals + Banner"
                    className={`${
                      prizeMode === 'CASH_AND_TROPHIES' ? 'col-span-3' : 'col-span-6'
                    } px-2.5 py-2 rounded-lg bg-[#111827] border border-[#1E293B]`}
                  />
                  <button
                    type="button"
                    onClick={() => setPrizeConfig((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 p-2 rounded-lg bg-slate-800 hover:bg-red-950 text-slate-400 hover:text-red-300 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Rules & Regulations */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              Rules &amp; Regulations (Direct link: /tournaments/&lt;slug&gt;/rules)
            </label>
            <textarea
              rows={5}
              value={rulesContent}
              onChange={(e) => setRulesContent(e.target.value)}
              placeholder="Write tournament rules, eligibility, tie-breaker criteria, and check-in times..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F19] border border-[#1E293B] text-slate-200 leading-relaxed"
            />
          </div>

          {/* Rules Page Extra Blocks Customization (Fallback to Default when blank) */}
          <div className="rounded-2xl bg-[#0B0F19] border border-[#1E293B] p-4 space-y-3.5">
            {trackingMode === 'FULL_BRACKET' && (
              <div className="pb-3 border-b border-[#1E293B] space-y-2">
                <div>
                  <div className="font-bold text-slate-200">
                    Thể thức Vòng Knockout (Sau Vòng bảng)
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Chọn 8 đội đánh Tứ kết (mặc định) hoặc bỏ qua Tứ kết để Top 2 mỗi bảng vào thẳng Bán kết.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {([
                    ['TOP8_QF', '8 đội vào Tứ kết (QF1–QF4 → SF → Final)'],
                    ['TOP4_SF', 'Top 2 mỗi bảng vào thẳng Bán kết (1A–2B, 1B–2A)'],
                  ] as const).map(([val, label]) => (
                    <label
                      key={val}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                        rulesExtra.knockoutFormat === val
                          ? 'bg-orange-500/15 border-orange-500/50 text-white'
                          : 'bg-[#111827] border-[#1E293B] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <input
                        type="radio"
                        name="knockout-format"
                        checked={rulesExtra.knockoutFormat === val}
                        onChange={() => setRulesExtra((p) => ({ ...p, knockoutFormat: val }))}
                        className="accent-[#F97316]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="font-bold text-slate-200">
                Tùy biến các khối điều lệ phụ trên trang /rules
              </div>
              <p className="text-[11px] text-slate-400">
                Tắt toggle để ẩn khối tương ứng. Để trống các ô nội dung để dùng bản chuẩn mặc định.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {([
                ['showFivbBlock', 'FIVB Rules'],
                ['showEligibilityBlock', 'Eligibility Rules'],
                ['showSpectatorBlock', 'Spectator Ticket'],
                ['showOperationsBlock', 'Mục IX–XII (Kỷ luật)'],
              ] as const).map(([key, label]) => (
                <label
                  key={key}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                    rulesExtra[key]
                      ? 'bg-orange-500/15 border-orange-500/45 text-white'
                      : 'bg-[#111827] border-[#1E293B] text-slate-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={rulesExtra[key]}
                    onChange={(e) => setRulesExtra((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="accent-[#F97316]"
                  />
                  <span className="truncate">{label}</span>
                </label>
              ))}
            </div>

            {rulesExtra.showFivbBlock && (
              <div>
                <label className="block text-[11px] text-sky-300 font-bold mb-1">
                  FIVB Rules — Nội dung riêng (tùy chọn, mỗi dòng 1 ý)
                </label>
                <textarea
                  rows={2}
                  value={rulesExtra.customFivbRules}
                  onChange={(e) => setRulesExtra((p) => ({ ...p, customFivbRules: e.target.value }))}
                  placeholder="Để trống = hiển thị 3 mục FIVB chuẩn mặc định..."
                  className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#1E293B] text-slate-200 text-xs"
                />
              </div>
            )}

            {rulesExtra.showEligibilityBlock && (
              <div className="space-y-2 pt-2 border-t border-[#1E293B]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-red-300 font-bold mb-1">
                      Eligibility — Tiêu đề riêng (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={rulesExtra.eligibilityTitle}
                      onChange={(e) => setRulesExtra((p) => ({ ...p, eligibilityTitle: e.target.value }))}
                      placeholder="Mặc định: Amateur Eligibility Rules (Local Rules)"
                      className="w-full px-3 py-1.5 rounded-xl bg-[#111827] border border-[#1E293B] text-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-red-300 font-bold mb-1">
                      Eligibility — Ghi chú chân thẻ (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={rulesExtra.eligibilityNote}
                      onChange={(e) => setRulesExtra((p) => ({ ...p, eligibilityNote: e.target.value }))}
                      placeholder="Mặc định: The Team Captain bears full responsibility..."
                      className="w-full px-3 py-1.5 rounded-xl bg-[#111827] border border-[#1E293B] text-slate-200 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-red-300 font-bold mb-1">
                    Eligibility — Quy định đối tượng tham dự (tùy chọn, mỗi dòng 1 ý)
                  </label>
                  <textarea
                    rows={2}
                    value={rulesExtra.customEligibilityRules}
                    onChange={(e) => setRulesExtra((p) => ({ ...p, customEligibilityRules: e.target.value }))}
                    placeholder="Để trống = bản Amateur chuẩn. VD: Học sinh/sinh viên sinh từ năm 2005 trở lên..."
                    className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#1E293B] text-slate-200 text-xs"
                  />
                </div>
              </div>
            )}

            {rulesExtra.showSpectatorBlock && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#1E293B]">
                <div>
                  <label className="block text-[11px] text-[#FACC15] font-bold mb-1">
                    Vé khán giả (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={rulesExtra.spectatorFeeValue}
                    onChange={(e) => setRulesExtra((p) => ({ ...p, spectatorFeeValue: e.target.value }))}
                    placeholder="VD: Free Entry / 30,000 VND"
                    className="w-full px-3 py-1.5 rounded-xl bg-[#111827] border border-[#1E293B] text-[#FACC15] font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#FACC15] font-bold mb-1">
                    Ghi chú thu vé (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={rulesExtra.spectatorFeeNote}
                    onChange={(e) => setRulesExtra((p) => ({ ...p, spectatorFeeNote: e.target.value }))}
                    placeholder="Mặc định: (collected at gate)."
                    className="w-full px-3 py-1.5 rounded-xl bg-[#111827] border border-[#1E293B] text-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-emerald-300 font-bold mb-1">
                    Miễn phí vào cửa (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={rulesExtra.spectatorFreePolicy}
                    onChange={(e) => setRulesExtra((p) => ({ ...p, spectatorFreePolicy: e.target.value }))}
                    placeholder="Mặc định: 100% Free for Athletes & Coaches"
                    className="w-full px-3 py-1.5 rounded-xl bg-[#111827] border border-[#1E293B] text-slate-200 text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#1E293B] flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] hover:brightness-110 text-white font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{editing ? 'Save Changes' : 'Create Tournament'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
