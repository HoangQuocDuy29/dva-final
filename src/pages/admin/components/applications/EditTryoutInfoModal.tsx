import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, Pencil, X } from 'lucide-react';
import { MemberApplication } from '../../../../types';

export interface TryoutInfoPayload { fullName: string; zalo: string; gmail: string; instagram: string; }

interface Props {
  application: MemberApplication | null;
  onClose: () => void;
  onSave: (app: MemberApplication, info: TryoutInfoPayload) => Promise<void>;
  onError?: (msg: string) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY: TryoutInfoPayload = { fullName: '', zalo: '', gmail: '', instagram: '' };

export const EditTryoutInfoModal: React.FC<Props> = ({ application, onClose, onSave, onError }) => {
  const [form, setForm] = useState<TryoutInfoPayload>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!application) return;
    setForm({
      fullName: application.fullName || '',
      zalo: application.zalo || '',
      gmail: application.gmail || '',
      instagram: application.instagram && application.instagram !== 'None' ? application.instagram : '',
    });
    setError(null);
  }, [application]);

  useEffect(() => {
    if (!application) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [application, saving, onClose]);

  if (!application) return null;

  const setField = (k: keyof TryoutInfoPayload, v: string) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (error) setError(null);
  };
  const fail = (msg: string) => { setError(msg); onError?.(msg); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const payload: TryoutInfoPayload = {
      fullName: form.fullName.trim(),
      zalo: form.zalo.trim(),
      gmail: form.gmail.trim(),
      instagram: form.instagram.trim(),
    };
    if (!payload.fullName) return fail('Họ và tên không được để trống.');
    if (payload.gmail && !EMAIL_RE.test(payload.gmail)) {
      return fail('Email không hợp lệ. Vui lòng nhập đúng định dạng (vd: ten@domain.com).');
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(application, payload);
      onClose();
    } catch (err: any) {
      fail(err?.message || 'Không thể lưu thông tin. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-tryout-info-title"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <form noValidate onSubmit={handleSubmit} className="w-full max-w-lg rounded-2xl bg-[#0B0D12]/90 backdrop-blur-2xl border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.75)] text-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center shrink-0"><Pencil className="w-4 h-4" /></div>
            <div className="min-w-0">
              <h3 id="edit-tryout-info-title" className="text-sm font-black text-white truncate">Chỉnh sửa thông tin</h3>
              <p className="text-[11px] text-slate-400 truncate">{application.position} · {application.level}</p>
            </div>
          </div>
          <button type="button" disabled={saving} onClick={onClose} aria-label="Đóng" className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-50"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" /><span>{error}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1.5">
              <span className="text-[11px] font-bold text-slate-300">Họ và tên <span className="text-orange-400">*</span></span>
              <input type="text" autoFocus maxLength={100} disabled={saving} value={form.fullName} onChange={(e) => setField('fullName', e.target.value)} placeholder="Nguyễn Văn A" className="dva-glass-input !rounded-xl w-full px-3 py-2 text-xs" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[11px] font-bold text-slate-300">Số điện thoại / Zalo</span>
              <input type="text" maxLength={50} disabled={saving} value={form.zalo} onChange={(e) => setField('zalo', e.target.value)} placeholder="09xx xxx xxx" className="dva-glass-input !rounded-xl w-full px-3 py-2 text-xs font-mono" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[11px] font-bold text-slate-300">Email</span>
              <input type="email" maxLength={254} disabled={saving} value={form.gmail} onChange={(e) => setField('gmail', e.target.value)} placeholder="athlete@email.com" className="dva-glass-input !rounded-xl w-full px-3 py-2 text-xs" />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[11px] font-bold text-slate-300">Instagram <span className="text-slate-500 font-normal">(tùy chọn)</span></span>
              <input type="text" maxLength={100} disabled={saving} value={form.instagram} onChange={(e) => setField('instagram', e.target.value)} placeholder="@username" className="dva-glass-input !rounded-xl w-full px-3 py-2 text-xs" />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-white/10">
          <button type="button" disabled={saving} onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-white/[0.05] hover:bg-white/10 border border-white/10 cursor-pointer disabled:opacity-50">Hủy</button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-400 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
