import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Send, X, AlertCircle, Loader2, CheckCircle2, AlertTriangle, MailPlus, Search } from 'lucide-react';
import { GuestSessionPayload, normalizeGuestPhone } from '../../../types';
import { adminService, memberService, trainingService } from '../../../services/api';
import { normalizeSearchText } from '../../../utils/vietnameseSearch';
import { useAdminDashboard } from '../context/AdminDashboardContext';
import { createDefaultGuestForm, createGuestFormFromSession } from '../constants';

type AutofillItem = { key: string; source: 'TRYOUT' | 'GUEST'; fullName: string; email: string; phone: string; height?: number; weight?: number; position?: string; level?: string; jersey?: number };
const POS_RULES: readonly [RegExp, string][] = [[/outside|chu cong|\boh\b/, 'OH'], [/middle|phu cong|\bmb\b/, 'MB'], [/opposite|doi chuyen|\bopp?\b/, 'OP'], [/setter|chuyen hai|\bs\b/, 'S'], [/libero|\bl\b/, 'L']];
const mapPos = (v?: string | null) => { const n = normalizeSearchText(String(v || '')); return POS_RULES.find(([re]) => re.test(n))?.[1] || null; };
const mapLvl = (v?: string | null) => { const n = normalizeSearchText(String(v || '')); return /senior|doi 1|advanced/.test(n) ? 'Senior' : /junior|ban chuyen|intermediate/.test(n) ? 'Junior' : /youth|kid|tuyen tre|development/.test(n) ? 'Youth' : /all|moi cap/.test(n) ? 'All Levels' : null; };

export const GuestSessionEmailModal: React.FC = () => {
  const {
    isSuperAdmin,
    isGuestModalOpen,
    closeGuestModal,
    guestModalPrefill,
    guestModalError,
    setGuestModalError,
    data: { applications, guestSessions, loadedScopes },
    setData: { setApplications, setGuestSessions, setTrainingRegs },
    notify,
  } = useAdminDashboard();
  const sourceRegId = guestModalPrefill?.id?.startsWith('reg:') ? guestModalPrefill.id.slice(4) : null;

  const [isSendingGuestMail, setIsSendingGuestMail] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [guestForm, setGuestForm] = useState<GuestSessionPayload>(createDefaultGuestForm);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickPicked, setQuickPicked] = useState(false);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const quickBoxRef = useRef<HTMLDivElement>(null);
  const appsLoadedRef = useRef(false);

  // Reset the form on every open: blank for "+ New Guest Email", pre-filled for re-book.
  useEffect(() => {
    if (!isGuestModalOpen) return;
    setDuplicateWarning(null); setQuickQuery(''); setQuickOpen(false); setQuickPicked(false);
    setGuestForm(guestModalPrefill ? createGuestFormFromSession(guestModalPrefill) : createDefaultGuestForm());
    if (isSuperAdmin && applications.length === 0 && !loadedScopes.has('APPLICATIONS') && !appsLoadedRef.current) {
      appsLoadedRef.current = true;
      memberService.getApplications().then((r) => { if (Array.isArray(r) && r.length) setApplications(r); }).catch(() => { appsLoadedRef.current = false; });
    }
    if (guestModalPrefill) {
      const t = window.setTimeout(() => dateInputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [isGuestModalOpen, guestModalPrefill, isSuperAdmin, applications.length, loadedScopes, setApplications]);

  useEffect(() => {
    if (!quickOpen) return;
    const onDown = (e: MouseEvent) => { if (!quickBoxRef.current?.contains(e.target as Node)) setQuickOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setQuickOpen(false); };
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [quickOpen]);

  const candidates = useMemo<AutofillItem[]>(() => {
    const out: AutofillItem[] = [];
    const byKey = new Map<string, AutofillItem>();
    const add = (c: AutofillItem) => {
      const em = c.email.trim().toLowerCase(), ph = normalizeGuestPhone(c.phone);
      const hit = (em && byKey.get(`e:${em}`)) || (ph.length >= 8 && byKey.get(`p:${ph}`)) || undefined;
      if (hit) {
        hit.email ||= c.email; hit.phone ||= c.phone; hit.height ||= c.height; hit.weight ||= c.weight;
        hit.position ||= c.position; hit.level ||= c.level; hit.jersey ||= c.jersey; return;
      }
      out.push(c);
      if (em) byKey.set(`e:${em}`, c);
      if (ph.length >= 8) byKey.set(`p:${ph}`, c);
    };
    for (const a of applications) if (a?.fullName) add({ key: `t:${a.id}`, source: 'TRYOUT', fullName: a.fullName.trim(), email: (a.gmail || '').trim(), phone: (a.zalo || '').trim(), height: a.height > 0 ? a.height : undefined, weight: a.weight > 0 ? a.weight : undefined, position: a.position, level: a.level, jersey: a.desiredJerseyNumber > 0 ? a.desiredJerseyNumber : undefined });
    for (const g of guestSessions) if (g?.guestName) add({ key: `g:${g.id}`, source: 'GUEST', fullName: g.guestName.trim(), email: (g.guestEmail || '').trim(), phone: (g.phone || '').trim(), height: g.height && g.height > 0 ? g.height : undefined, weight: g.weight && g.weight > 0 ? g.weight : undefined, position: g.position, level: g.level });
    return out;
  }, [applications, guestSessions]);

  const matches = useMemo(() => {
    const raw = quickQuery.trim();
    if (!raw) return candidates.slice(0, 7);
    const q = normalizeSearchText(raw), qPh = normalizeGuestPhone(raw), qNum = raw.replace(/^#/, '');
    return candidates.filter((c) => normalizeSearchText(c.fullName).includes(q) || c.email.toLowerCase().includes(raw.toLowerCase()) || (qPh.length >= 2 && normalizeGuestPhone(c.phone).includes(qPh)) || (c.jersey !== undefined && /^\d+$/.test(qNum) && String(c.jersey) === qNum)).slice(0, 7);
  }, [candidates, quickQuery]);

  const applyCandidate = (c: AutofillItem) => {
    setGuestForm((p) => ({ ...p, fullName: c.fullName, guestEmail: c.email, phone: c.phone, height: c.height ? String(c.height) : '', weight: c.weight ? String(c.weight) : '', position: mapPos(c.position) || p.position, level: mapLvl(c.level) || p.level }));
    setQuickQuery(c.fullName); setQuickPicked(true); setQuickOpen(false); setGuestModalError(null);
  };
  const clearCandidate = () => {
    setQuickQuery(''); setQuickOpen(false);
    if (quickPicked) setGuestForm((p) => ({ ...p, fullName: '', guestEmail: '', phone: '', height: '', weight: '', position: 'OH', level: 'Junior' }));
    setQuickPicked(false);
  };

  const rebookHighlight = guestModalPrefill
    ? 'rounded-2xl p-3 -mx-1 bg-violet-500/[0.06] ring-1 ring-violet-400/30'
    : '';

  const submitGuestSession = async (forceDuplicate: boolean) => {
    setGuestModalError(null);
    setDuplicateWarning(null);

    const emailTrim = guestForm.guestEmail.trim();
    if (!emailTrim || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setGuestModalError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (!guestForm.fullName.trim() || guestForm.fullName.trim().length < 2) {
      setGuestModalError('Họ và tên khách hàng phải có ít nhất 2 ký tự.');
      return;
    }
    if (!guestForm.phone.trim() || guestForm.phone.trim().length < 8) {
      setGuestModalError('Số điện thoại không hợp lệ (tối thiểu 8 chữ số).');
      return;
    }
    if (!guestForm.sessionDate) {
      setGuestModalError('Vui lòng chọn ngày diễn ra session.');
      return;
    }
    if (!guestForm.sessionTime.trim()) {
      setGuestModalError('Vui lòng nhập hoặc chọn khung giờ session.');
      return;
    }
    const parsedAmount = Number(guestForm.amount);
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setGuestModalError('Mức phí giữ chỗ không hợp lệ.');
      return;
    }

    setIsSendingGuestMail(true);
    try {
      const res = await adminService.sendGuestSessionEmail({
        ...guestForm,
        guestEmail: emailTrim.toLowerCase(),
        fullName: guestForm.fullName.trim(),
        phone: guestForm.phone.trim(),
        height:
          guestForm.height !== '' && guestForm.height !== undefined
            ? Number(guestForm.height)
            : undefined,
        weight:
          guestForm.weight !== '' && guestForm.weight !== undefined
            ? Number(guestForm.weight)
            : undefined,
        amount: parsedAmount,
        courtAddress: guestForm.courtAddress?.trim() || '155 Trường Chinh, Thanh Xuân, Hà Nội',
        notes: guestForm.notes?.trim() || undefined,
        alreadyPaid: Boolean(guestForm.alreadyPaid),
        forceDuplicate,
      });

      if (res.guestSession) {
        setGuestSessions((prev) => [res.guestSession!, ...prev.filter((g) => g.id !== res.guestSession!.id)]);
      }
      if (sourceRegId) {
        trainingService.updateStatus(sourceRegId, 'CONFIRMED')
          .then((u) => setTrainingRegs((prev) => prev.map((r) => (r.id === sourceRegId ? { ...r, ...u, status: 'CONFIRMED' } : r))))
          .catch(() => {});
      }

      closeGuestModal();
      setGuestForm(createDefaultGuestForm());
      setDuplicateWarning(null);
      notify(res.message || 'Đã gửi email thông tin session cho khách vãng lai thành công!', 3500);
    } catch (err: any) {
      if (err?.status === 409) {
        setDuplicateWarning(
          err?.message ||
            'Khách hàng này đã được gửi email cho cùng ngày & khung giờ. Xác nhận nếu bạn vẫn muốn tạo thêm lượt mới.'
        );
      } else {
        setGuestModalError(err?.message || 'Không thể gửi email. Vui lòng kiểm tra lại cấu hình.');
      }
    } finally {
      setIsSendingGuestMail(false);
    }
  };

  const handleSendGuestSessionEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitGuestSession(false);
  };

  const handleCloseModal = () => {
    setDuplicateWarning(null);
    setGuestModalError(null);
    closeGuestModal();
  };

  if (!isGuestModalOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto no-scrollbar animate-in fade-in">
      <div className="dva-glass-modal w-full max-w-full sm:max-w-2xl p-4 sm:p-6 shadow-2xl relative my-4 text-white max-h-[90dvh] overflow-y-auto no-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow font-bold">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">
                Gửi Thông Tin Session Cho Khách Vãng Lai
              </h3>
              <p className="text-xs text-slate-400">
                Hệ thống sẽ gửi email song ngữ kèm mã VietQR tự động và hướng dẫn đường đi tới hòm thư của khách.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Re-book banner (opened from an existing guest profile) */}
        {guestModalPrefill && (
          <div className="mb-4 bg-violet-500/10 border border-violet-400/30 text-violet-100 px-4 py-3 rounded-2xl text-xs flex items-start gap-2">
            <MailPlus className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
            <span>
              {sourceRegId ? 'Đang tạo email Session tự động điền từ đơn đăng ký của' : 'Đang tạo buổi mới từ hồ sơ khách quen:'}{' '}
              <strong className="text-white">{guestModalPrefill.guestName}</strong> — Vui lòng kiểm tra lại{' '}
              <strong className="text-violet-200">Ngày, Giờ &amp; Số tiền</strong> trước khi gửi.
            </span>
          </div>
        )}

        {/* Error Message */}
        {guestModalError && (
          <div className="mb-4 bg-red-950/80 border border-red-500/60 text-red-200 px-4 py-3 rounded-2xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{guestModalError}</span>
          </div>
        )}

        {/* Duplicate Warning Banner */}
        {duplicateWarning && (
          <div className="mb-4 bg-amber-950/80 border border-amber-500/60 text-amber-200 px-4 py-3 rounded-2xl text-xs space-y-2">
            <div className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{duplicateWarning}</span>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDuplicateWarning(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="button"
                disabled={isSendingGuestMail}
                onClick={() => submitGuestSession(true)}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                Confirm &amp; Send Anyway (Duplicate)
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSendGuestSessionEmail} className="space-y-4">
          <div ref={quickBoxRef} className="relative rounded-2xl bg-white/[0.03] border border-white/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-200">Điền nhanh từ danh sách Tryout / Khách cũ <span className="font-normal text-slate-500">(tùy chọn)</span></label>
              {(quickQuery || quickPicked) && (
                <button type="button" onClick={clearCandidate} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/[0.06] hover:bg-white/15 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"><X className="w-3 h-3" />Xóa</button>
              )}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" value={quickQuery} onFocus={() => setQuickOpen(true)} onChange={(e) => { setQuickQuery(e.target.value); setQuickOpen(true); }} placeholder="Tìm theo tên, SĐT, email hoặc số áo..." className="w-full dva-glass-input pl-8.5 pr-3 py-2 text-xs" />
            </div>
            {quickOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl bg-[#0E1118]/98 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] max-h-60 overflow-y-auto overscroll-contain p-1.5 space-y-0.5">
                {matches.length === 0 ? (
                  <div className="px-3 py-2 text-[11px] text-slate-400 text-center">Không tìm thấy — bạn có thể nhập tay bên dưới.</div>
                ) : matches.map((c) => (
                  <button key={c.key} type="button" onClick={() => applyCandidate(c)} className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.08] transition-colors cursor-pointer space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">{c.fullName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${c.source === 'TRYOUT' ? 'bg-sky-500/15 text-sky-300 border-sky-400/35' : 'bg-purple-500/15 text-purple-200 border-purple-400/35'}`}>{c.source === 'TRYOUT' ? 'Tryout' : 'Guest cũ'}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{[c.email, c.phone, mapPos(c.position) || c.position, c.jersey ? `#${c.jersey}` : ''].filter(Boolean).join(' • ')}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Họ tên & Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Họ và tên khách <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="VD: Nguyễn Văn A"
                value={guestForm.fullName}
                onChange={(e) => setGuestForm({ ...guestForm, fullName: e.target.value })}
                className="w-full dva-glass-input px-3.5 py-2.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Email nhận thông tin <span className="text-red-400">*</span>
              </label>
              <input
                type="email"
                required
                placeholder="VD: nguyenvana@gmail.com"
                value={guestForm.guestEmail}
                onChange={(e) => setGuestForm({ ...guestForm, guestEmail: e.target.value })}
                className="w-full dva-glass-input px-3.5 py-2.5 text-xs"
              />
            </div>
          </div>

          {/* SĐT & Chiều cao/Cân nặng */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Số điện thoại / Zalo <span className="text-red-400">*</span>
              </label>
              <input
                type="tel"
                required
                placeholder="VD: 0912345678"
                value={guestForm.phone}
                onChange={(e) => setGuestForm({ ...guestForm, phone: e.target.value })}
                className="w-full dva-glass-input px-3.5 py-2.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Chiều cao (cm)
                </label>
                <input
                  type="number"
                  placeholder="180"
                  value={guestForm.height}
                  onChange={(e) => setGuestForm({ ...guestForm, height: e.target.value })}
                  className="w-full dva-glass-input px-3 py-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Cân nặng (kg)
                </label>
                <input
                  type="number"
                  placeholder="72"
                  value={guestForm.weight}
                  onChange={(e) => setGuestForm({ ...guestForm, weight: e.target.value })}
                  className="w-full dva-glass-input px-3 py-2.5 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Vị trí thi đấu, Đặc quyền vị trí, Cấp độ */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Vị trí thi đấu <span className="text-red-400">*</span>
              </label>
              <select
                value={guestForm.position}
                onChange={(e) => setGuestForm({ ...guestForm, position: e.target.value })}
                className="w-full dva-glass-input px-3 py-2.5 text-xs cursor-pointer [color-scheme:dark]"
              >
                <option value="OH">OH (Chủ công - Outside Hitter)</option>
                <option value="MB">MB (Phụ công - Middle Blocker)</option>
                <option value="OP">OP (Đối chuyền - Opposite)</option>
                <option value="S">S (Chuyền hai - Setter)</option>
                <option value="L">L (Libero - Chuyên thủ)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Đặc quyền vị trí <span className="text-red-400">*</span>
              </label>
              <select
                value={guestForm.positionPrivilege}
                onChange={(e) => setGuestForm({ ...guestForm, positionPrivilege: e.target.value })}
                className="w-full dva-glass-input px-3 py-2.5 text-xs cursor-pointer [color-scheme:dark]"
              >
                <option value="FIXED">Cố định vị trí (Fixed)</option>
                <option value="RANDOM">Xoay vòng vị trí (Random)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Cấp độ thi đấu <span className="text-red-400">*</span>
              </label>
              <select
                value={guestForm.level}
                onChange={(e) => setGuestForm({ ...guestForm, level: e.target.value })}
                className="w-full dva-glass-input px-3 py-2.5 text-xs cursor-pointer [color-scheme:dark]"
              >
                <option value="Junior">Junior (Bán chuyên / Intermediate)</option>
                <option value="Senior">Senior (Đội 1 / Advanced)</option>
                <option value="Youth">Youth (Tuyến trẻ / Development)</option>
                <option value="All Levels">All Levels (Mọi cấp độ)</option>
              </select>
            </div>
          </div>

          {/* Ngày thi đấu & Khung giờ */}
          <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${rebookHighlight}`}>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Ngày thi đấu <span className="text-red-400">*</span>
              </label>
              <input
                type="date"
                required
                ref={dateInputRef}
                value={guestForm.sessionDate}
                onChange={(e) => setGuestForm({ ...guestForm, sessionDate: e.target.value })}
                className="w-full dva-glass-input px-3.5 py-2.5 text-xs [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Khung giờ tập <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="19:00 - 21:30"
                value={guestForm.sessionTime}
                onChange={(e) => setGuestForm({ ...guestForm, sessionTime: e.target.value })}
                className="w-full dva-glass-input px-3.5 py-2.5 text-xs mb-1.5"
              />
              <div className="flex flex-wrap gap-1.5">
                {['19:00 - 21:30', '14:00 - 16:30', '17:00 - 19:00'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGuestForm({ ...guestForm, sessionTime: preset })}
                    className={`text-[10px] px-2 py-0.5 rounded-lg border cursor-pointer transition-colors ${
                      guestForm.sessionTime === preset
                        ? 'bg-purple-900/60 border-purple-500 text-purple-200 font-bold'
                        : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Địa chỉ sân */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Địa chỉ sân thi đấu
            </label>
            <input
              type="text"
              placeholder="155 Trường Chinh, Thanh Xuân, Hà Nội"
              value={guestForm.courtAddress}
              onChange={(e) => setGuestForm({ ...guestForm, courtAddress: e.target.value })}
              className="w-full dva-glass-input px-3.5 py-2.5 text-xs"
            />
          </div>

          {/* Phí giữ chỗ & Quick presets (ẩn khi đã xác nhận thanh toán) */}
          {guestForm.alreadyPaid ? (
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100 leading-relaxed flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-emerald-200">Đã xác nhận thanh toán (CONFIRMED / PAID):</strong> Hệ thống sẽ gửi thông tin buổi chơi &amp; hướng dẫn đến sân, <strong className="text-white">không kèm mã VietQR yêu cầu chuyển khoản lại</strong>.
              </span>
            </div>
          ) : (
            <div className={rebookHighlight}>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Mức phí giữ chỗ (VNĐ) <span className="text-red-400">*</span>
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <input
                  type="number"
                  required
                  min={0}
                  step={10000}
                  value={guestForm.amount}
                  onChange={(e) => setGuestForm({ ...guestForm, amount: Number(e.target.value) })}
                  className="flex-1 dva-glass-input px-3.5 py-2.5 text-xs !text-emerald-400 font-bold font-mono"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  {[60000, 70000, 150000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setGuestForm({ ...guestForm, amount: amt })}
                      className={`text-xs px-3 py-2 rounded-xl border cursor-pointer transition-colors font-mono ${
                        Number(guestForm.amount) === amt
                          ? 'bg-emerald-950 border-emerald-500 text-emerald-300 font-bold'
                          : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                      }`}
                    >
                      {amt.toLocaleString('vi-VN')}đ
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Ghi chú thêm */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Ghi chú thêm (Tùy chọn)
            </label>
            <textarea
              rows={2}
              placeholder="Ghi chú về đồ tập, cọc bóng, yêu cầu riêng..."
              value={guestForm.notes}
              onChange={(e) => setGuestForm({ ...guestForm, notes: e.target.value })}
              className="w-full dva-glass-input px-3.5 py-2 text-xs resize-none"
            />
          </div>

          {/* Already paid in advance toggle */}
          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.035] border border-white/10 hover:border-emerald-500/50 transition-colors cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(guestForm.alreadyPaid)}
              onChange={(e) => setGuestForm({ ...guestForm, alreadyPaid: e.target.checked })}
              className="mt-0.5 w-4 h-4 rounded border-slate-600 text-emerald-500 focus:ring-emerald-500 bg-slate-900 cursor-pointer"
            />
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Already paid in advance (Mark as PAID)</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Leave unchecked to save as PENDING (awaiting transfer / webhook). Check if the guest already paid via Zalo/Cash.
              </p>
            </div>
          </label>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              disabled={isSendingGuestMail}
              onClick={handleCloseModal}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSendingGuestMail}
              className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-lg shadow-purple-950/40 disabled:opacity-50 cursor-pointer transition-all"
            >
              {isSendingGuestMail ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-purple-200" />
                  <span>Đang phát hành email...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Phát Email Thông Tin Cho Khách</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
