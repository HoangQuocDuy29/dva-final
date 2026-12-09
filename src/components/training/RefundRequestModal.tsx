import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { trainingService } from '../../services/api';
import { VIETQR_BANK_OPTIONS } from '../../shared/trainingPackages';

const toUpperAscii = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'D').toUpperCase();
const INP = 'w-full px-3 py-2.5 rounded-xl bg-[#0E1320] border border-white/15 text-[16px] sm:text-xs text-white';

export const RefundRequestModal: React.FC<{ code: string | null; onClose: () => void }> = ({ code, onClose }) => {
  const [info, setInfo] = useState<Awaited<ReturnType<typeof trainingService.getRefundRequest>> | null>(null);
  const [busy, setBusy] = useState<'load' | 'save' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({ bankCode: VIETQR_BANK_OPTIONS[0][0] as string, accountNumber: '', accountHolder: '' });

  useEffect(() => {
    if (!code) return;
    setBusy('load'); setErr(null); setInfo(null);
    trainingService.getRefundRequest(code).then(setInfo).catch((e: any) => setErr(e?.message || 'Không tìm thấy đơn hoàn tiền hợp lệ.')).finally(() => setBusy(null));
  }, [code]);

  if (!code) return null;
  const bankName = VIETQR_BANK_OPTIONS.find(([c]) => c === form.bankCode)?.[1] || form.bankCode;
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return;
    setBusy('save'); setErr(null);
    try { setInfo(await trainingService.submitRefundRequest(code, { bankCode: form.bankCode, bankName, accountNumber: form.accountNumber.replace(/\D/g, ''), accountHolder: toUpperAscii(form.accountHolder).trim() })); }
    catch (ex: any) { setErr(ex?.message || 'Không thể gửi yêu cầu hoàn tiền.'); }
    finally { setBusy(null); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md" onClick={onClose}>
      <div className="w-full max-w-md dva-glass-modal text-white overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.03]">
          <div><h3 className="font-heading font-black text-base">Nhận Hoàn Tiền 100% — DVA</h3><p className="text-[11px] font-mono text-amber-400">Mã đơn: {code}</p></div>
          <button type="button" onClick={onClose} aria-label="Đóng" className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 space-y-4 text-xs">
          {busy === 'load' ? <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-amber-400" /></div> : err && !info ? (
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /><span>{err}</span></div>
          ) : info && (
            <>
              <div className="rounded-2xl bg-white/[0.035] border border-white/10 p-3.5 space-y-1">
                <div className="flex justify-between"><span className="text-slate-400">Gói:</span><strong className="text-right">{info.packageName}</strong></div>
                <div className="flex justify-between"><span className="text-slate-400">Khách:</span><span className="text-slate-200">{info.maskedName}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Hoàn lại:</span><strong className="font-mono text-emerald-400">{info.fee.toLocaleString('vi-VN')} VNĐ</strong></div>
              </div>
              {err && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200">{err}</div>}
              {info.refundStatus === 'ELIGIBLE' ? (
                <form onSubmit={onSubmit} className="space-y-3">
                  <div><label className="block text-slate-300 font-semibold mb-1">Ngân hàng nhận tiền *</label><select value={form.bankCode} onChange={(e) => setForm((f) => ({ ...f, bankCode: e.target.value }))} className={`${INP} cursor-pointer`}>{VIETQR_BANK_OPTIONS.map(([c, n]) => <option key={c} value={c} className="bg-[#0B0D12]">{c} — {n}</option>)}</select></div>
                  <div><label className="block text-slate-300 font-semibold mb-1">Số tài khoản *</label><input type="text" inputMode="numeric" required value={form.accountNumber} onChange={(e) => setForm((f) => ({ ...f, accountNumber: e.target.value.replace(/\D/g, '') }))} placeholder="VD: 0869134285" className={`${INP} font-mono`} /></div>
                  <div><label className="block text-slate-300 font-semibold mb-1">Tên chủ tài khoản (VIẾT HOA KHÔNG DẤU) *</label><input type="text" required value={form.accountHolder} onChange={(e) => setForm((f) => ({ ...f, accountHolder: toUpperAscii(e.target.value) }))} placeholder="VD: NGUYEN MINH QUAN" className={`${INP} uppercase`} /></div>
                  <button type="submit" disabled={busy === 'save'} className="w-full py-3 rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-110 text-white font-bold cursor-pointer disabled:opacity-60">{busy === 'save' ? 'Đang gửi...' : 'Gửi Thông Tin Nhận Hoàn Tiền'}</button>
                </form>
              ) : (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-4 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-emerald-300"><CheckCircle2 className="w-4 h-4" /><span>{info.refundStatus === 'COMPLETED' ? 'CLB đã hoàn tiền thành công' : 'Đã ghi nhận yêu cầu — Đang chờ hoàn tiền'}</span></div>
                  {info.bankInfo && <div className="text-slate-200 space-y-0.5 text-[11px]"><div>Ngân hàng: <strong>{info.bankInfo.bankName}</strong> ({info.bankInfo.bankCode})</div><div>Số TK: <strong className="font-mono">{info.bankInfo.accountNumber}</strong> · Chủ TK: <strong>{info.bankInfo.accountHolder}</strong></div></div>}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
