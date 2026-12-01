import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, Loader2, Sparkles, X } from 'lucide-react';
import type { ClubScheduleSlot, ClubScheduleSlotPayload, ClubScheduleTargetLevel } from '../../../../types';
import {
  CLUB_SCHEDULE_LEVEL_OPTIONS,
  getClubScheduleLevelTheme,
} from '../../../../utils/clubSchedule';

export interface ClubScheduleFormState {
  sessionDayVi: string;
  sessionDayEn: string;
  activityVi: string;
  activityEn: string;
  targetLevel: ClubScheduleTargetLevel;
  courtAllocationVi: string;
  courtAllocationEn: string;
  sortOrder: number;
  isActive: boolean;
}

export function createEmptyScheduleForm(nextSortOrder: number): ClubScheduleFormState {
  return {
    sessionDayVi: '',
    sessionDayEn: '',
    activityVi: '',
    activityEn: '',
    targetLevel: 'SENIOR',
    courtAllocationVi: 'Sân BTL Thông Tin · Sân A',
    courtAllocationEn: 'BTL Thong Tin Court · Court A',
    sortOrder: nextSortOrder,
    isActive: true,
  };
}

interface ClubScheduleModalProps {
  isOpen: boolean;
  editingSlot: ClubScheduleSlot | null;
  form: ClubScheduleFormState;
  setForm: React.Dispatch<React.SetStateAction<ClubScheduleFormState>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: ClubScheduleSlotPayload) => Promise<void>;
}

const INPUT_CLASS = 'w-full px-3.5 py-2.5 text-xs dva-glass-input';

export const ClubScheduleModal: React.FC<ClubScheduleModalProps> = ({
  isOpen,
  editingSlot,
  form,
  setForm,
  saving,
  onClose,
  onSubmit,
}) => {
  const [levelMenuOpen, setLevelMenuOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setLevelMenuOpen(false);
      setValidationError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!levelMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setLevelMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLevelMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [levelMenuOpen]);

  if (!isOpen) return null;

  const selectedLevelTheme = getClubScheduleLevelTheme(form.targetLevel);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sessionDayVi = form.sessionDayVi.trim();
    const sessionDayEn = form.sessionDayEn.trim();
    const activityVi = form.activityVi.trim();
    const activityEn = form.activityEn.trim();
    const courtAllocationVi = form.courtAllocationVi.trim();
    const courtAllocationEn = form.courtAllocationEn.trim();

    if (!sessionDayVi && !sessionDayEn) {
      setValidationError('Vui lòng nhập Thứ & Khung giờ tập (tiếng Việt hoặc tiếng Anh).');
      return;
    }
    if (!activityVi && !activityEn) {
      setValidationError('Vui lòng nhập Tên hoạt động / Đội tập (tiếng Việt hoặc tiếng Anh).');
      return;
    }
    if (!courtAllocationVi && !courtAllocationEn) {
      setValidationError('Vui lòng nhập Địa điểm sân (tiếng Việt hoặc tiếng Anh).');
      return;
    }

    setValidationError(null);
    await onSubmit({
      sessionDayVi: sessionDayVi || sessionDayEn,
      sessionDayEn: sessionDayEn || sessionDayVi,
      activityVi: activityVi || activityEn,
      activityEn: activityEn || activityVi,
      targetLevel: form.targetLevel,
      courtAllocationVi: courtAllocationVi || courtAllocationEn,
      courtAllocationEn: courtAllocationEn || courtAllocationVi,
      sortOrder: Number.isFinite(Number(form.sortOrder)) ? Math.max(0, Math.round(Number(form.sortOrder))) : 0,
      isActive: form.isActive,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-2xl dva-glass-modal shadow-[0_24px_64px_rgba(0,0,0,0.85)] text-white max-h-[90dvh] overflow-y-auto no-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-orange-500/15 border border-orange-500/35 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4 text-orange-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading font-black text-base text-white truncate">
                {editingSlot ? 'Chỉnh Sửa Lịch Sinh Hoạt Tuần' : 'Thêm Lịch Sinh Hoạt Tuần Mới'}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Hiển thị trực tiếp tại mục 2 (Weekly Arena Schedule) trên trang /information
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-5 space-y-5">
          {validationError && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-medium">
              {validationError}
            </div>
          )}

          <div className="px-3.5 py-2.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-start gap-2 text-[11px] text-slate-300">
            <Sparkles className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" />
            <span>
              Hỗ trợ nhập song ngữ <strong>VI / EN</strong>. Nếu chỉ điền 1 ngôn ngữ, hệ thống sẽ tự động đồng bộ sang ngôn ngữ còn lại.
            </span>
          </div>

          {/* 1. Target Level (Custom Glass Dropdown) & Sort Order */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5" ref={dropdownRef}>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Cấp Độ Mục Tiêu (Target Level)
              </label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setLevelMenuOpen((v) => !v)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/12 focus:border-orange-500/60 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                  aria-haspopup="listbox"
                  aria-expanded={levelMenuOpen}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${selectedLevelTheme.dotClass}`} />
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase ${selectedLevelTheme.badgeClass}`}
                    >
                      {selectedLevelTheme.value}
                    </span>
                    <span className="text-xs text-slate-300 truncate">{selectedLevelTheme.labelVi}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
                      levelMenuOpen ? 'rotate-180 text-orange-400' : ''
                    }`}
                  />
                </button>

                {levelMenuOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 right-0 mt-2 z-50 rounded-2xl bg-[#0F131D]/95 backdrop-blur-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.8)] p-1.5 space-y-1"
                  >
                    {CLUB_SCHEDULE_LEVEL_OPTIONS.map((opt) => {
                      const active = form.targetLevel === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setForm((prev) => ({ ...prev, targetLevel: opt.value }));
                            setLevelMenuOpen(false);
                          }}
                          className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-white/[0.09] text-white border border-white/15'
                              : 'text-slate-300 hover:bg-white/[0.05] border border-transparent'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.dotClass}`} />
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase ${opt.badgeClass}`}
                            >
                              {opt.value}
                            </span>
                            <span className="text-xs truncate">{opt.labelVi}</span>
                          </span>
                          {active && <Check className="w-4 h-4 text-orange-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Thứ Tự (Order)
              </label>
              <input
                type="number"
                min={0}
                max={9999}
                value={form.sortOrder}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, sortOrder: Math.max(0, Number(e.target.value) || 0) }))
                }
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
          </div>

          {/* 2. Session Day & Time (VI / EN) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Thứ &amp; Giờ Tập (Tiếng Việt)
              </label>
              <input
                type="text"
                value={form.sessionDayVi}
                onChange={(e) => setForm((prev) => ({ ...prev, sessionDayVi: e.target.value }))}
                placeholder="VD: Thứ 2 · Thứ 4 · Thứ 7 (19:00 – 21:30)"
                className={INPUT_CLASS}
                maxLength={160}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Session / Day (English)
              </label>
              <input
                type="text"
                value={form.sessionDayEn}
                onChange={(e) => setForm((prev) => ({ ...prev, sessionDayEn: e.target.value }))}
                placeholder="e.g. Mon · Wed · Sat (19:00 – 21:30)"
                className={INPUT_CLASS}
                maxLength={160}
              />
            </div>
          </div>

          {/* 3. Scheduled Squad / Activity (VI / EN) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Tên Hoạt Động / Đội Tập (VI)
              </label>
              <input
                type="text"
                value={form.activityVi}
                onChange={(e) => setForm((prev) => ({ ...prev, activityVi: e.target.value }))}
                placeholder="VD: Đội Senior – Đấu tập"
                className={INPUT_CLASS}
                maxLength={200}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Scheduled Squad / Activity (EN)
              </label>
              <input
                type="text"
                value={form.activityEn}
                onChange={(e) => setForm((prev) => ({ ...prev, activityEn: e.target.value }))}
                placeholder="e.g. Senior Squad – Play"
                className={INPUT_CLASS}
                maxLength={200}
              />
            </div>
          </div>

          {/* 4. Court Allocation (VI / EN) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Địa Điểm Sân (Tiếng Việt)
              </label>
              <input
                type="text"
                value={form.courtAllocationVi}
                onChange={(e) => setForm((prev) => ({ ...prev, courtAllocationVi: e.target.value }))}
                placeholder="VD: Sân BTL Thông Tin · Sân A"
                className={INPUT_CLASS}
                maxLength={200}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Court Allocation (English)
              </label>
              <input
                type="text"
                value={form.courtAllocationEn}
                onChange={(e) => setForm((prev) => ({ ...prev, courtAllocationEn: e.target.value }))}
                placeholder="e.g. BTL Thong Tin Court · Court A"
                className={INPUT_CLASS}
                maxLength={200}
              />
            </div>
          </div>

          {/* 5. Visibility Switch */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/[0.03] border border-white/10">
            <div>
              <div className="text-xs font-bold text-white">Hiển thị công khai trên trang /information</div>
              <div className="text-[11px] text-slate-400">
                Tắt để tạm ẩn buổi sinh hoạt khỏi trang công khai mà không cần xóa dữ liệu.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.isActive}
              onClick={() => setForm((prev) => ({ ...prev, isActive: !prev.isActive }))}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                form.isActive
                  ? 'bg-emerald-500/35 border-emerald-400/60'
                  : 'bg-white/[0.08] border-white/15'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  form.isActive ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Live Preview Strip */}
          <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-3.5 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Xem trước hiển thị (Preview)
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={`font-bold tabular-nums ${selectedLevelTheme.dayTextClass}`}>
                {form.sessionDayVi.trim() || form.sessionDayEn.trim() || 'Thứ & khung giờ...'}
              </span>
              <span className="font-bold text-white inline-flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full shrink-0 ${selectedLevelTheme.dotClass}`} />
                <span>{form.activityVi.trim() || form.activityEn.trim() || 'Tên hoạt động...'}</span>
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase ${selectedLevelTheme.badgeClass}`}
              >
                {selectedLevelTheme.value}
              </span>
              <span className="text-slate-300">
                {form.courtAllocationVi.trim() || form.courtAllocationEn.trim() || 'Địa điểm sân...'}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="h-9 px-4 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-5 rounded-full bg-gradient-to-r from-[#B91C1C] via-[#EA580C] to-[#F97316] hover:brightness-110 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_rgba(249,115,22,0.3)] transition-colors cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingSlot ? 'Lưu Thay Đổi' : 'Thêm Lịch Sinh Hoạt'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
