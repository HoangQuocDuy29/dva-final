import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, BookOpen, ClipboardCopy, FileText, History, Loader2, Shuffle, Users, Wallet } from 'lucide-react';
import type {
  PracticeAttendee, PracticeDrillTemplate, PracticeDrillTemplatePayload, PracticeFocusArea,
  PracticeMemberWallet, PracticePosition, PracticeSession, PracticeSessionPayload,
  PracticeSessionStatus, PracticeWalletCreatePayload, PracticeWalletTransaction,
} from '../../../../types';
import { practiceService } from '../../../../services/api';
import { buildPracticeMemberKey, estimatePracticeCourtCost, normalizePracticeName } from '../../../../shared/practiceKey';
import { PRACTICE_FOCUS_LABEL, PRACTICE_POSITION_SHORT, PRACTICE_STATUS_LABEL, formatPracticeDateVi, formatVnd } from './practiceExport';
import { GlassSelect } from './GlassSelect';
import { Field, INP, ModalFooter, ModalShell, formatDateTimeVi } from './practiceUi';

const DEFAULT_COURTS = ['Nhà thi đấu Thông Tin - 155 Trường Chinh', 'Sân Thể Công - 274 Nguyễn Lân', 'Cung Điền Kinh Mỹ Đình'];
const FOCUS_OPTIONS = (Object.keys(PRACTICE_FOCUS_LABEL) as PracticeFocusArea[]).map((k) => ({ value: k, label: PRACTICE_FOCUS_LABEL[k] }));
const getTodayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ============================================================================
// 1. SESSION FORM MODAL
// ============================================================================

const makeSessionForm = (editing: PracticeSession | null, tpl: PracticeDrillTemplate | null | undefined, defaultFee: number) =>
  editing
    ? {
        title: editing.title, date: editing.date, timeSlot: editing.timeSlot || '17:30 - 19:00',
        courtName: editing.courtName, coachName: editing.coachName || '', feePerPerson: editing.feePerPerson ?? 70000,
        minPlayers: editing.minPlayers ?? 10, maxPlayers: editing.maxPlayers ?? 14,
        courtCost: editing.courtCost ?? estimatePracticeCourtCost(editing.timeSlot), status: editing.status,
        templateId: editing.templateId || '', lessonPlanContent: editing.lessonPlanContent || '',
        equipmentList: editing.equipmentList || '', notes: editing.notes || '',
      }
    : {
        title: tpl ? `Basic Practice — ${tpl.title}` : '', date: getTodayIso(), timeSlot: '17:30 - 19:00',
        courtName: DEFAULT_COURTS[0], coachName: '', feePerPerson: defaultFee, minPlayers: 10, maxPlayers: 14,
        courtCost: 600000, status: 'OPEN' as PracticeSessionStatus, templateId: tpl?.id || '',
        lessonPlanContent: tpl?.content || '', equipmentList: tpl?.equipmentList || '', notes: '',
      };

export const SessionFormModal: React.FC<{
  open: boolean; editing: PracticeSession | null; initialTemplate?: PracticeDrillTemplate | null;
  templates: PracticeDrillTemplate[]; courtSuggestions?: string[]; defaultPracticeFee: number;
  isSuperAdmin: boolean; saving: boolean; onClose: () => void; onSubmit: (p: PracticeSessionPayload) => Promise<void>;
}> = ({ open, editing, initialTemplate, templates, courtSuggestions = [], defaultPracticeFee, isSuperAdmin, saving, onClose, onSubmit }) => {
  const [form, setForm] = useState(() => makeSessionForm(null, null, defaultPracticeFee));
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => { if (open) setForm(makeSessionForm(editing, initialTemplate, defaultPracticeFee)); }, [open, editing, initialTemplate, defaultPracticeFee]);

  const allCourts = useMemo(() => Array.from(new Set([...DEFAULT_COURTS, ...courtSuggestions.filter(Boolean)])), [courtSuggestions]);
  const templateOptions = useMemo(() => [{ value: '', label: '— Tự nhập tay / Không chọn giáo án mẫu —' }, ...templates.map((t) => ({ value: t.id, label: `${t.title} (${t.durationMinutes}p · ${PRACTICE_FOCUS_LABEL[t.focusArea]})` }))], [templates]);
  const statusOptions = useMemo(() => (isSuperAdmin ? (['OPEN', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const) : (['OPEN', 'CONFIRMED'] as const)).map((st) => ({ value: st, label: PRACTICE_STATUS_LABEL[st] })), [isSuperAdmin]);

  const handleApplyTemplate = (nextId: string) => {
    const tpl = templates.find((t) => t.id === nextId);
    set({
      templateId: nextId,
      ...(tpl ? { lessonPlanContent: tpl.content, equipmentList: tpl.equipmentList || '', ...(!form.title.trim() ? { title: `Basic Practice — ${tpl.title}` } : {}) } : {}),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date.trim() || !form.courtName.trim()) return;
    const min = Math.max(1, Number(form.minPlayers) || 10);
    await onSubmit({
      title: form.title.trim(), date: form.date.trim(), timeSlot: form.timeSlot.trim() || '17:30 - 19:00',
      courtName: form.courtName.trim(), coachName: form.coachName.trim(),
      feePerPerson: Math.max(0, Number(form.feePerPerson) || 0), minPlayers: min,
      maxPlayers: Math.max(min, Number(form.maxPlayers) || 14),
      ...(isSuperAdmin ? { courtCost: Math.max(0, Number(form.courtCost) || 0) } : {}),
      status: form.status, templateId: form.templateId || null,
      lessonPlanContent: form.lessonPlanContent.trim() || null, equipmentList: form.equipmentList.trim() || null, notes: form.notes.trim() || null,
    });
  };

  return (
    <ModalShell open={open} maxWidthClass="max-w-2xl" ariaLabel={editing ? 'Chỉnh sửa buổi tập Practice' : 'Tạo buổi tập Practice mới'} title={editing ? 'Chỉnh sửa buổi tập Practice' : 'Tạo buổi Basic Practice mới'} subtitle={`Mặc định 17:30 – 19:00 · Phí chuẩn ${formatVnd(defaultPracticeFee)}/người · Tối thiểu 10 học viên để mở lớp.`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3.5 rounded-2xl bg-orange-500/[0.06] border border-orange-500/20 space-y-2">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-orange-300"><BookOpen className="w-3.5 h-3.5" /> Nạp nhanh giáo án mẫu 90 phút (không làm đổi mẫu gốc khi sửa bên dưới)</label>
          <GlassSelect variant="input" ariaLabel="Chọn giáo án mẫu" value={form.templateId} options={templateOptions} onChange={handleApplyTemplate} triggerClassName="rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Tiêu đề buổi tập *" className="sm:col-span-2"><input type="text" required value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="VD: Basic Practice Tuần 1 — Đệm bóng bước 1 & Di chuyển" className={INP} /></Field>
          <Field label="Ngày tập *"><input type="date" required value={form.date} onChange={(e) => set({ date: e.target.value })} className={INP} /></Field>
          <Field label="Khung giờ"><input type="text" value={form.timeSlot} onChange={(e) => set({ timeSlot: e.target.value, ...(!editing ? { courtCost: estimatePracticeCourtCost(e.target.value) } : {}) })} placeholder="17:30 - 19:00" className={INP} /></Field>
          <Field label="Sân tập *" className="sm:col-span-2">
            <input type="text" required list="practice-court-presets" value={form.courtName} onChange={(e) => set({ courtName: e.target.value })} placeholder="Nhà thi đấu Thông Tin - 155 Trường Chinh" className={INP} />
            <datalist id="practice-court-presets">{allCourts.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
          <Field label="Support phụ trách"><input type="text" value={form.coachName} onChange={(e) => set({ coachName: e.target.value })} placeholder="VD: Quốc Duy / Thế Phong" className={INP} /></Field>
          <Field label="Trạng thái"><GlassSelect variant="input" ariaLabel="Trạng thái buổi tập" value={form.status} options={statusOptions} onChange={(status) => set({ status })} triggerClassName="rounded-2xl" /></Field>
          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Field label="Phí / người (VNĐ)"><input type="number" min={0} step={5000} disabled={!isSuperAdmin} value={form.feePerPerson} onChange={(e) => set({ feePerPerson: Number(e.target.value) })} className={`${INP} disabled:opacity-65 disabled:cursor-not-allowed`} /></Field>
            <Field label="Sĩ số tối thiểu (Min Players)"><input type="number" min={1} max={60} value={form.minPlayers} onChange={(e) => set({ minPlayers: Number(e.target.value) })} className={INP} /></Field>
            <Field label="Sĩ số tối đa (Max Players)"><input type="number" min={Math.max(1, form.minPlayers)} max={60} disabled={!isSuperAdmin} value={form.maxPlayers} onChange={(e) => set({ maxPlayers: Number(e.target.value) })} className={`${INP} disabled:opacity-65 disabled:cursor-not-allowed`} /></Field>
          </div>
          {isSuperAdmin && (
            <Field label="Chi phí thuê sân nội bộ (VNĐ — chuẩn 400k/giờ · Chỉ SUPERADMIN thấy)" labelClassName="text-amber-300" className="sm:col-span-2">
              <div className="flex items-center gap-2">
                <input type="number" min={0} step={50000} value={form.courtCost} onChange={(e) => set({ courtCost: Number(e.target.value) })} className={`${INP} flex-1`} />
                <button type="button" onClick={() => set({ courtCost: estimatePracticeCourtCost(form.timeSlot) })} className="px-3 min-h-[38px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
                  Tự tính ({formatVnd(estimatePracticeCourtCost(form.timeSlot))})
                </button>
              </div>
            </Field>
          )}
          <Field label="Dụng cụ cần chuẩn bị" className="sm:col-span-2"><input type="text" value={form.equipmentList} onChange={(e) => set({ equipmentList: e.target.value })} placeholder="VD: 12 bóng Mikasa V200W, 12 cọc tiêu, 2 rổ bóng" className={INP} /></Field>
          <Field label="Nội dung giáo án buổi này" className="sm:col-span-2"><textarea rows={4} value={form.lessonPlanContent} onChange={(e) => set({ lessonPlanContent: e.target.value })} placeholder="Nhập lộ trình 90 phút cho buổi tập..." className={`${INP} resize-y`} /></Field>
          <Field label="Ghi chú nội bộ" className="sm:col-span-2"><input type="text" value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="VD: Nhắc học viên đến sớm 10p khởi động, thuê thêm 1 sân nếu > 16 người" className={INP} /></Field>
        </div>
        <ModalFooter onClose={onClose} saving={saving} submitLabel={editing ? 'Lưu thay đổi' : 'Tạo buổi tập'} />
      </form>
    </ModalShell>
  );
};

// ============================================================================
// 2. TEMPLATE FORM MODAL
// ============================================================================

export const TemplateFormModal: React.FC<{
  open: boolean; editing: PracticeDrillTemplate | null; saving: boolean; onClose: () => void; onSubmit: (p: PracticeDrillTemplatePayload) => Promise<void>;
}> = ({ open, editing, saving, onClose, onSubmit }) => {
  const [form, setForm] = useState({ title: '', focusArea: 'PASSING' as PracticeFocusArea, durationMinutes: 90, equipmentList: '', content: '' });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!open) return;
    setForm({
      title: editing?.title || '', focusArea: editing?.focusArea || 'PASSING', durationMinutes: editing?.durationMinutes || 90,
      equipmentList: editing ? editing.equipmentList || '' : '12 bóng Mikasa V200W, 12 cọc tiêu, 2 rổ bóng', content: editing?.content || '',
    });
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) return;
    await onSubmit({ title: form.title.trim(), focusArea: form.focusArea, durationMinutes: Math.max(15, Number(form.durationMinutes) || 90), equipmentList: form.equipmentList.trim() || null, content: form.content.trim() });
  };

  return (
    <ModalShell open={open} ariaLabel={editing ? 'Sửa giáo án mẫu' : 'Tạo giáo án mẫu mới'} title={editing ? 'Chỉnh sửa giáo án mẫu' : 'Thêm giáo án mẫu 90 phút'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <Field label="Tên giáo án *"><input type="text" required value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="VD: Đệm bóng bước 1 & Di chuyển" className={INP} /></Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Chủ đề kỹ thuật"><GlassSelect variant="input" ariaLabel="Chủ đề kỹ thuật" value={form.focusArea} options={FOCUS_OPTIONS} onChange={(focusArea) => set({ focusArea })} triggerClassName="rounded-2xl" /></Field>
          <Field label="Thời lượng (phút)"><input type="number" min={15} max={300} value={form.durationMinutes} onChange={(e) => set({ durationMinutes: Number(e.target.value) })} className={INP} /></Field>
        </div>
        <Field label="Dụng cụ chuẩn bị"><input type="text" value={form.equipmentList} onChange={(e) => set({ equipmentList: e.target.value })} placeholder="12 bóng Mikasa V200W, cọc tiêu..." className={INP} /></Field>
        <Field label="Chi tiết bài tập theo chặng *"><textarea rows={6} required value={form.content} onChange={(e) => set({ content: e.target.value })} placeholder="00-15p: Khởi động...\n15-45p: Bài tập chính..." className={`${INP} resize-y`} /></Field>
        <ModalFooter onClose={onClose} saving={saving} submitLabel={editing ? 'Lưu giáo án' : 'Tạo giáo án'} />
      </form>
    </ModalShell>
  );
};

// ============================================================================
// 3 & 4. WALLET CREATE & TOPUP MODALS
// ============================================================================

const AmountPresets: React.FC<{ value: number; presets: ReadonlyArray<{ label: string; val: number }>; onSelect: (v: number) => void }> = ({ value, presets, onSelect }) => (
  <div className="flex flex-wrap gap-1.5 mb-2">
    {presets.map((p) => (
      <button key={p.val} type="button" onClick={() => onSelect(p.val)} className={`px-3 min-h-[36px] rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${value === p.val ? (p.val < 0 ? 'bg-rose-500/20 text-rose-200 border-rose-400/50' : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50') : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.08]'}`}>
        {p.label}
      </button>
    ))}
  </div>
);

export const WalletCreateModal: React.FC<{
  open: boolean; prefill?: { fullName?: string; phone?: string | null } | null; saving: boolean; onClose: () => void; onSubmit: (p: PracticeWalletCreatePayload) => Promise<void>;
}> = ({ open, prefill, saving, onClose, onSubmit }) => {
  const [form, setForm] = useState({ fullName: '', phone: '', initialDeposit: 350000, notes: '' });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  useEffect(() => { if (open) setForm({ fullName: prefill?.fullName || '', phone: prefill?.phone || '', initialDeposit: 350000, notes: '' }); }, [open, prefill]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return;
    await onSubmit({ fullName: form.fullName.trim(), phone: form.phone.trim() || null, initialDeposit: Math.max(0, Number(form.initialDeposit) || 0), notes: form.notes.trim() || null });
  };

  return (
    <ModalShell open={open} maxWidthClass="max-w-md" ariaLabel="Tạo ví tháng học viên" title={<><Wallet className="w-4 h-4 text-emerald-400" /> Tạo Ví Tiền Ảo (Đóng Tháng)</>} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <Field label="Họ tên học viên *"><input type="text" required value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} placeholder="VD: Nguyễn Văn A" className={INP} /></Field>
        <Field label="Số điện thoại / Zalo (khuyến nghị để khớp tự động)"><input type="text" value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="09xxxxxxxx" className={INP} /></Field>
        <Field label="Số tiền nạp ban đầu (VNĐ)">
          <AmountPresets value={form.initialDeposit} onSelect={(initialDeposit) => set({ initialDeposit })} presets={[{ label: '350k (5 buổi)', val: 350000 }, { label: '700k (10 buổi)', val: 700000 }, { label: '280k (4 buổi)', val: 280000 }, { label: '0đ', val: 0 }]} />
          <input type="number" min={0} step={10000} value={form.initialDeposit} onChange={(e) => set({ initialDeposit: Number(e.target.value) })} className={INP} />
        </Field>
        <Field label="Ghi chú"><input type="text" value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="VD: Đã CK gói 5 buổi tháng 12" className={INP} /></Field>
        <ModalFooter onClose={onClose} saving={saving} submitLabel={`Tạo ví & Nạp ${formatVnd(form.initialDeposit)}`} submitClassName="bg-emerald-600 hover:bg-emerald-500" />
      </form>
    </ModalShell>
  );
};

export const WalletTopupModal: React.FC<{
  wallet: PracticeMemberWallet | null; saving: boolean; onClose: () => void; onSubmit: (id: string, amount: number, notes?: string | null) => Promise<void>;
}> = ({ wallet, saving, onClose, onSubmit }) => {
  const [amount, setAmount] = useState(350000);
  const [notes, setNotes] = useState('');
  useEffect(() => { if (wallet) { setAmount(350000); setNotes(wallet.notes || ''); } }, [wallet]);

  const preview = (wallet?.balance ?? 0) + (Number(amount) || 0);
  const invalid = !Number.isFinite(amount) || amount === 0 || preview < 0;

  return (
    <ModalShell open={Boolean(wallet)} maxWidthClass="max-w-md" ariaLabel="Nạp tiền ví tháng" title="Nạp / Điều chỉnh Ví tháng" subtitle={wallet ? `${wallet.fullName}${wallet.phone ? ` · ${wallet.phone}` : ''}` : ''} onClose={onClose}>
      {wallet && (
        <>
          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-white/[0.03] border border-white/10 text-xs">
            <div><div className="text-[11px] text-slate-400">Số dư hiện tại</div><div className="font-bold text-white mt-0.5">{formatVnd(wallet.balance)}</div></div>
            <div><div className="text-[11px] text-slate-400">Sau khi cập nhật</div><div className={`font-bold mt-0.5 ${preview < 0 ? 'text-rose-400' : 'text-emerald-300'}`}>{formatVnd(preview)}</div></div>
          </div>
          <form onSubmit={async (e) => { e.preventDefault(); if (!invalid) await onSubmit(wallet.id, Math.round(amount), notes.trim() || null); }} className="space-y-3.5">
            <Field label="Mức nạp nhanh / Điều chỉnh (VNĐ)">
              <AmountPresets value={amount} onSelect={setAmount} presets={[{ label: '+350k (5 buổi)', val: 350000 }, { label: '+700k (10 buổi)', val: 700000 }, { label: '+140k (2 buổi)', val: 140000 }, { label: '-70k (Giảm)', val: -70000 }]} />
              <input type="number" step={10000} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className={INP} />
            </Field>
            <Field label="Ghi chú ví"><input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="VD: Đã CK gói 5 buổi ngày 05/12" className={INP} /></Field>
            <ModalFooter onClose={onClose} saving={saving} disabled={invalid} submitLabel={`Xác nhận ${amount > 0 ? `+${formatVnd(amount)}` : formatVnd(amount)}`} submitClassName="bg-emerald-600 hover:bg-emerald-500" />
          </form>
        </>
      )}
    </ModalShell>
  );
};

// ============================================================================
// 5. BALANCED TEAM SPLITTER MODAL
// ============================================================================

const POSITION_PRIORITY: PracticePosition[] = ['S', 'L', 'OH', 'OP', 'MB', 'ALL_ROUND'];
function buildBalancedTeams(attendees: PracticeAttendee[], randomize = false): [PracticeAttendee[], PracticeAttendee[]] {
  const shuffle = <T,>(arr: T[]) => { const o = [...arr]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const ordered: PracticeAttendee[] = [];
  for (const pos of POSITION_PRIORITY) { const g = attendees.filter((a) => a.desiredPosition === pos); ordered.push(...(randomize ? shuffle(g) : g)); }
  const seen = new Set(ordered.map((a) => a.id));
  for (const a of attendees) if (!seen.has(a.id)) ordered.push(a);
  const a: PracticeAttendee[] = [], b: PracticeAttendee[] = [];
  ordered.forEach((p, i) => ((Math.floor(i / 2) % 2 === 0 ? i % 2 === 0 : i % 2 !== 0) ? a : b).push(p));
  return [a, b];
}

export const TeamSplitterModal: React.FC<{ open: boolean; session: PracticeSession | null; onClose: () => void; onNotify: (m: string, ms?: number) => void }> = ({ open, session, onClose, onNotify }) => {
  const official = useMemo(() => (session?.attendees || []).filter((a) => a.attendanceStatus === 'REGISTERED' || a.attendanceStatus === 'ATTENDED'), [session]);
  const [teams, setTeams] = useState<[PracticeAttendee[], PracticeAttendee[]]>([[], []]);
  const [selected, setSelected] = useState<{ side: 0 | 1; id: string } | null>(null);

  useEffect(() => { if (open) { setTeams(buildBalancedTeams(official, false)); setSelected(null); } }, [open, official]);

  const handlePick = (side: 0 | 1, id: string) => {
    if (selected && selected.side !== side) {
      const idA = side === 0 ? id : selected.id, idB = side === 1 ? id : selected.id;
      setTeams(([a, b]) => {
        const iA = a.findIndex((p) => p.id === idA), iB = b.findIndex((p) => p.id === idB);
        if (iA === -1 || iB === -1) return [a, b];
        const nA = [...a], nB = [...b]; [nA[iA], nB[iB]] = [nB[iB], nA[iA]]; return [nA, nB];
      });
      setSelected(null);
    } else setSelected((p) => (p?.id === id ? null : { side, id }));
  };

  const handleCopy = async () => {
    if (!session) return;
    const fmt = (l: PracticeAttendee[]) => l.map((p, i) => `${i + 1}. ${p.fullName} (${PRACTICE_POSITION_SHORT[p.desiredPosition]})`).join('\n') || '  (Trống)';
    try {
      await navigator.clipboard.writeText([`🏐 CHIA ĐỘI ĐẤU TẬP — ${session.title.toUpperCase()}`, `📅 ${formatPracticeDateVi(session.date)} | ${session.timeSlot}`, '', `🔴 TEAM A (${teams[0].length} người):`, fmt(teams[0]), '', `🔵 TEAM B (${teams[1].length} người):`, fmt(teams[1])].join('\n'));
      onNotify('Đã copy đội hình Team A vs Team B chuẩn Zalo!', 3000);
    } catch { onNotify('Không thể truy cập Clipboard của trình duyệt.', 3500); }
  };

  return (
    <ModalShell open={open && Boolean(session)} maxWidthClass="max-w-2xl" ariaLabel="Chia 2 đội đấu tập cân bằng vị trí" title={<><Users className="w-4 h-4 text-orange-400" /> Chia 2 Đội Đấu Tập Cân Bằng Vị Trí</>} subtitle="Ưu tiên chia đều Chuyền hai (S) & Libero (L) trước, sau đó chia ziczac OH/OP/MB/Tự do. Bấm 1 người bên A và 1 người bên B để đổi chéo." onClose={onClose}>
      {official.length < 2 ? (
        <div className="py-8 text-center text-xs text-slate-400">Cần tối thiểu 2 học viên chính thức (Đã đăng ký / Có mặt) để chia đội.</div>
      ) : (
        <>
          {selected && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 flex items-center gap-2">
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" /> Đang chọn 1 người ở Team {selected.side === 0 ? 'A' : 'B'} — bấm vào 1 người ở Team {selected.side === 0 ? 'B' : 'A'} để đổi chéo.
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {([0, 1] as const).map((side) => {
              const isA = side === 0;
              return (
                <div key={side} className={`dva-glass-card rounded-2xl p-3.5 space-y-2 ${isA ? 'border-rose-500/25' : 'border-sky-500/25'}`}>
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span className={`text-xs font-extrabold ${isA ? 'text-rose-300' : 'text-sky-300'}`}>TEAM {isA ? 'A' : 'B'} ({teams[side].length})</span>
                    <span className="text-[10px] text-slate-400">Bấm tên để đổi chéo</span>
                  </div>
                  <div className="space-y-1.5">
                    {teams[side].map((p, i) => {
                      const act = selected?.side === side && selected.id === p.id;
                      return (
                        <button key={p.id} type="button" onClick={() => handlePick(side, p.id)} className={`w-full min-h-[38px] px-3 py-1.5 rounded-xl border text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${act ? (isA ? 'bg-rose-500/25 border-rose-400 text-white' : 'bg-sky-500/25 border-sky-400 text-white') : 'bg-white/[0.03] border-white/10 text-slate-200 hover:bg-white/[0.07]'}`}>
                          <span className="truncate font-semibold"><span className="text-slate-500 mr-1.5">{i + 1}.</span>{p.fullName}</span>
                          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300">{PRACTICE_POSITION_SHORT[p.desiredPosition]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
            <button type="button" onClick={() => { setTeams(buildBalancedTeams(official, true)); setSelected(null); }} className="px-4 min-h-[38px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"><Shuffle className="w-3.5 h-3.5" /> Xáo ngẫu nhiên lại</button>
            <button type="button" onClick={handleCopy} className="px-4 min-h-[38px] rounded-full bg-[#0068FF] hover:bg-[#0057D9] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"><ClipboardCopy className="w-3.5 h-3.5" /> Copy đội hình gửi Zalo</button>
          </div>
        </>
      )}
    </ModalShell>
  );
};

// ============================================================================
// 6 & 7. WALLET LEDGER & MEMBER TECHNICAL NOTES MODALS
// ============================================================================

const TX_META: Record<string, { label: string; cls: string }> = {
  TOPUP: { label: 'Nạp ví', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35' },
  CHARGE: { label: 'Trừ buổi', cls: 'bg-purple-500/15 text-purple-200 border-purple-400/35' },
  REFUND: { label: 'Hoàn ví', cls: 'bg-sky-500/15 text-sky-300 border-sky-400/35' },
  ADJUST: { label: 'Điều chỉnh', cls: 'bg-amber-500/15 text-amber-200 border-amber-400/35' },
};

export const WalletLedgerModal: React.FC<{ wallet: PracticeMemberWallet | null; onClose: () => void; onNotify: (m: string, ms?: number) => void }> = ({ wallet, onClose, onNotify }) => {
  const [loading, setLoading] = useState(false);
  const [txs, setTxs] = useState<PracticeWalletTransaction[]>([]);
  const [live, setLive] = useState<PracticeMemberWallet | null>(null);

  useEffect(() => {
    if (!wallet) return;
    let dead = false; setLoading(true); setLive(wallet);
    practiceService.getWalletTransactions(wallet.id)
      .then((res) => { if (!dead) { setLive(res.wallet); setTxs(Array.isArray(res.transactions) ? res.transactions : []); } })
      .catch((e: unknown) => { if (!dead) onNotify(e instanceof Error ? e.message : 'Không thể tải lịch sử giao dịch ví.', 4000); })
      .finally(() => { if (!dead) setLoading(false); });
    return () => { dead = true; };
  }, [wallet, onNotify]);

  const active = live || wallet;
  const handleCopy = async () => {
    if (!active) return;
    const recent = txs.slice(0, 5);
    const lines = [
      `💳 SAO KÊ VÍ THÁNG DVA PRACTICE — ${active.fullName.toUpperCase()}`,
      `💰 Số dư hiện tại: ${formatVnd(active.balance)} (Tổng đã nạp: ${formatVnd(active.totalDeposited)})`, '',
      `📋 ${recent.length} giao dịch gần nhất:`,
      ...(recent.length === 0 ? ['  (Chưa có giao dịch ghi nhận)'] : recent.map((tx) => `• ${formatDateTimeVi(tx.createdAt)} | ${TX_META[tx.type]?.label || tx.type}: ${tx.amount > 0 ? '+' : ''}${formatVnd(tx.amount)} → Còn ${formatVnd(tx.balanceAfter)}${tx.note ? ` (${tx.note})` : ''}`)),
    ];
    try { await navigator.clipboard.writeText(lines.join('\n')); onNotify('Đã copy sao kê ví tháng gửi Zalo!', 3000); } catch { onNotify('Không thể truy cập Clipboard.', 3500); }
  };

  return (
    <ModalShell open={Boolean(active)} ariaLabel="Sao kê lịch sử giao dịch ví tháng" title={<><Wallet className="w-4 h-4 text-emerald-400" /> Sao Kê Ví Tháng — {active?.fullName}</>} subtitle={active ? <>Số dư hiện tại: <span className="text-emerald-300 font-bold">{formatVnd(active.balance)}</span> · Tổng đã nạp: <span className="text-slate-200 font-semibold">{formatVnd(active.totalDeposited)}</span></> : undefined} onClose={onClose}>
      {loading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400"><Loader2 className="w-4 h-4 animate-spin" /> Đang tải lịch sử giao dịch...</div>
      ) : txs.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">Chưa có giao dịch nào được ghi nhận cho ví này.</div>
      ) : (
        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
          {txs.map((tx) => {
            const meta = TX_META[tx.type] || { label: tx.type, cls: 'bg-white/10 text-slate-200 border-white/15' };
            return (
              <div key={tx.id} className="p-3 rounded-2xl bg-white/[0.03] border border-white/10 flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.cls}`}>{meta.label}</span>
                    <span className="text-[11px] text-slate-400">{formatDateTimeVi(tx.createdAt)}</span>
                  </div>
                  {tx.note && <div className="text-slate-200 break-words">{tx.note}</div>}
                </div>
                <div className="text-right shrink-0">
                  <div className={`font-extrabold ${tx.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{tx.amount >= 0 ? `+${formatVnd(tx.amount)}` : formatVnd(tx.amount)}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Còn: {formatVnd(tx.balanceAfter)}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
        <button type="button" onClick={handleCopy} className="px-4 min-h-[38px] rounded-full bg-[#0068FF] hover:bg-[#0057D9] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"><ClipboardCopy className="w-3.5 h-3.5" /> Copy sao kê gửi Zalo</button>
      </div>
    </ModalShell>
  );
};

export const MemberTechNotesModal: React.FC<{ member: { fullName: string; phone?: string; walletId?: string | null } | null; sessions: PracticeSession[]; onClose: () => void }> = ({ member, sessions, onClose }) => {
  const timeline = useMemo(() => {
    if (!member) return [];
    const targetName = normalizePracticeName(member.fullName), targetKey = buildPracticeMemberKey(member.fullName, member.phone);
    const items: Array<{ id: string; date: string; sessionTitle: string; position: PracticePosition; note: string }> = [];
    for (const s of sessions) {
      if (s.status !== 'COMPLETED') continue;
      for (const att of s.attendees || []) {
        if (!att.note?.trim()) continue;
        if ((member.walletId && att.walletId === member.walletId) || buildPracticeMemberKey(att.fullName, att.phone) === targetKey || normalizePracticeName(att.fullName) === targetName) {
          items.push({ id: att.id, date: s.date, sessionTitle: s.title, position: att.desiredPosition, note: att.note.trim() });
        }
      }
    }
    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [member, sessions]);

  return (
    <ModalShell open={Boolean(member)} maxWidthClass="max-w-lg" ariaLabel={`Nhật ký tiến bộ kỹ thuật của ${member?.fullName || ''}`} title={<><FileText className="w-4 h-4 text-orange-400" /> Nhật Ký Tiến Bộ Kỹ Thuật</>} subtitle={member ? `${member.fullName}${member.phone ? ` · ${member.phone}` : ''} (tổng hợp các buổi đã hoàn thành)` : ''} onClose={onClose}>
      {timeline.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400 space-y-1.5"><History className="w-8 h-8 text-slate-500 mx-auto" /><p>Chưa có ghi chú kỹ thuật nào cho {member?.fullName} ở các buổi đã hoàn thành.</p></div>
      ) : (
        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
          {timeline.map((it) => (
            <div key={it.id} className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-orange-300">{formatPracticeDateVi(it.date)}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300">{PRACTICE_POSITION_SHORT[it.position]}</span>
              </div>
              <div className="text-[11px] text-slate-400 font-medium">{it.sessionTitle}</div>
              <div className="text-slate-200 leading-relaxed pt-0.5">{it.note}</div>
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
};
