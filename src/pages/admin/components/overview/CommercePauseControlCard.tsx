import React, { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck, Save, Loader2, RotateCcw, ChevronDown, Sparkles, Snowflake, Flower2, Flame, Ban } from 'lucide-react';
import { systemService } from '../../../../services/api';
import { DEFAULT_COMMERCE_PAUSE_MESSAGE, useSystemStatus } from '../../../../context/SystemStatusContext';
import { useAdminDashboard } from '../../context/AdminDashboardContext';
import type { SeasonalTheme } from '../../../../types';

const SEASONAL_OPTIONS: {
  value: SeasonalTheme;
  label: string;
  shortLabel: string;
  activeClass: string;
  badgeClass: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  {
    value: 'NONE',
    label: 'Mặc định',
    shortLabel: 'Mặc định',
    activeClass: 'bg-white/[0.14] border-white/35 text-white shadow-[0_0_16px_rgba(255,255,255,0.12)]',
    badgeClass: '',
    Icon: Ban,
  },
  {
    value: 'WINTER_XMAS',
    label: 'Giáng sinh / Mùa đông',
    shortLabel: 'Giáng sinh',
    activeClass: 'bg-sky-500/20 border-sky-400/50 text-sky-200 shadow-[0_0_18px_rgba(56,189,248,0.2)]',
    badgeClass: 'bg-sky-500/20 border-sky-400/40 text-sky-200',
    Icon: Snowflake,
  },
  {
    value: 'TET_LUNAR',
    label: 'Tết Nguyên Đán',
    shortLabel: 'Tết',
    activeClass: 'bg-rose-500/20 border-rose-400/50 text-rose-200 shadow-[0_0_18px_rgba(244,63,94,0.2)]',
    badgeClass: 'bg-rose-500/20 border-rose-400/40 text-rose-200',
    Icon: Flower2,
  },
  {
    value: 'HALLOWEEN',
    label: 'Halloween',
    shortLabel: 'Halloween',
    activeClass: 'bg-orange-500/20 border-orange-400/50 text-orange-200 shadow-[0_0_18px_rgba(249,115,22,0.2)]',
    badgeClass: 'bg-orange-500/20 border-orange-400/40 text-orange-200',
    Icon: Flame,
  },
];

export const CommercePauseControlCard: React.FC = () => {
  const { isSuperAdmin, notify } = useAdminDashboard();
  const { commercePaused, message, pauseStartDate, pauseEndDate, seasonalTheme, setSystemStatus, refreshStatus } = useSystemStatus();
  const [draftMessage, setDraftMessage] = useState(message);
  const [draftStartDate, setDraftStartDate] = useState(pauseStartDate || '');
  const [draftEndDate, setDraftEndDate] = useState(pauseEndDate || '');
  const [isSaving, setIsSaving] = useState(false);
  const [savingTheme, setSavingTheme] = useState<SeasonalTheme | null>(null);
  const [isPausePanelOpen, setIsPausePanelOpen] = useState(false);

  useEffect(() => {
    setDraftMessage(message);
    setDraftStartDate(pauseStartDate || '');
    setDraftEndDate(pauseEndDate || '');
  }, [message, pauseStartDate, pauseEndDate]);

  useEffect(() => {
    if (isSuperAdmin) {
      void refreshStatus();
    }
  }, [isSuperAdmin, refreshStatus]);

  if (!isSuperAdmin) return null;

  const trimmedDraft = draftMessage.trim() || DEFAULT_COMMERCE_PAUSE_MESSAGE;
  const dateRangeInvalid = Boolean(draftStartDate && draftEndDate && draftEndDate < draftStartDate);
  const hasChanges =
    trimmedDraft !== (message.trim() || DEFAULT_COMMERCE_PAUSE_MESSAGE) ||
    draftStartDate !== (pauseStartDate || '') ||
    draftEndDate !== (pauseEndDate || '');

  const buildDatePayload = () => ({
    pauseStartDate: draftStartDate || null,
    pauseEndDate: draftEndDate || null,
  });

  const handleToggle = async () => {
    if (isSaving) return;
    if (dateRangeInvalid) {
      notify('Ngày kết thúc dự kiến phải lớn hơn hoặc bằng ngày bắt đầu.', 3500);
      return;
    }
    const nextPaused = !commercePaused;
    setIsSaving(true);
    try {
      const updated = await systemService.updateCommerceMode({
        commercePaused: nextPaused,
        message: trimmedDraft,
        ...buildDatePayload(),
      });
      setSystemStatus(updated);
      notify(
        updated.commercePaused
          ? 'Đã bật chế độ Tạm dừng kinh doanh (Commerce Pause). Toàn bộ đặt sân, đăng ký có phí & Shop đã chuyển sang trạng thái bảo trì.'
          : 'Đã mở bán trở lại! Toàn bộ chức năng đặt sân, đăng ký & thanh toán VietQR đã hoạt động bình thường.',
        4500
      );
    } catch (err: any) {
      notify(err?.message || 'Không thể cập nhật chế độ tạm dừng kinh doanh.', 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || dateRangeInvalid) return;
    setIsSaving(true);
    try {
      const updated = await systemService.updateCommerceMode({
        commercePaused,
        message: trimmedDraft,
        ...buildDatePayload(),
      });
      setSystemStatus(updated);
      notify('Đã lưu cấu hình thông báo & thời gian bảo trì.', 3500);
    } catch (err: any) {
      notify(err?.message || 'Không thể lưu cấu hình.', 3500);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectSeasonalTheme = async (nextTheme: SeasonalTheme) => {
    if (savingTheme || nextTheme === seasonalTheme) return;
    setSavingTheme(nextTheme);
    try {
      const updated = await systemService.updateCommerceMode({ seasonalTheme: nextTheme });
      setSystemStatus(updated);
      const selected = SEASONAL_OPTIONS.find((opt) => opt.value === updated.seasonalTheme);
      notify(
        updated.seasonalTheme === 'NONE'
          ? 'Đã tắt hiệu ứng theo mùa, khôi phục giao diện Public mặc định.'
          : `Đã bật giao diện theo mùa: ${selected?.label || updated.seasonalTheme} trên toàn bộ trang Public.`,
        3500
      );
    } catch (err: any) {
      notify(err?.message || 'Không thể cập nhật giao diện theo mùa.', 3500);
    } finally {
      setSavingTheme(null);
    }
  };

  const activeThemeMeta = SEASONAL_OPTIONS.find((opt) => opt.value === seasonalTheme);

  return (
    <div>
      <button
        type="button"
        aria-expanded={isPausePanelOpen}
        aria-controls="commerce-pause-accordion-panel"
        onClick={() => setIsPausePanelOpen((v) => !v)}
        className={`group/pause w-full h-10 px-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border flex items-center justify-between text-xs transition-colors cursor-pointer ${commercePaused ? 'border-amber-500/35' : 'border-white/[0.08]'}`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="w-6 h-6 rounded-full bg-white/[0.06] group-hover/pause:bg-white/[0.12] border border-white/[0.12] flex items-center justify-center shrink-0 transition-colors">
            <ChevronDown className={`w-3.5 h-3.5 text-slate-300 group-hover/pause:text-white transition-transform duration-300 ${isPausePanelOpen ? 'rotate-180' : ''}`} />
          </span>
          {commercePaused ? <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" /> : <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
          <span className="font-bold text-slate-200 truncate">Commerce Pause</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border font-mono shrink-0 ${commercePaused ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'}`}>
            {commercePaused ? 'PAUSED' : 'OFF • LIVE'}
          </span>
          {seasonalTheme !== 'NONE' && activeThemeMeta && (
            <span className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${activeThemeMeta.badgeClass}`}>
              <activeThemeMeta.Icon className="w-3 h-3" />
              {activeThemeMeta.shortLabel}
            </span>
          )}
        </span>
      </button>

      <div id="commerce-pause-accordion-panel" aria-hidden={!isPausePanelOpen} className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out ${isPausePanelOpen ? 'grid-rows-[1fr] opacity-100 mt-3' : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'}`}>
        <div className="overflow-hidden">
          <section aria-label="Commerce Pause Control" className={`rounded-3xl bg-white/[0.04] border p-5 sm:p-6 transition-colors ${commercePaused ? 'border-amber-500/40 ring-1 ring-amber-500/20' : 'border-white/[0.08]'}`}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${
              commercePaused
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
            }`}
          >
            {commercePaused ? <ShieldAlert className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-heading font-extrabold text-sm sm:text-base text-white">
                Chế Độ Tạm Dừng Kinh Doanh (Commerce Pause)
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border font-mono ${
                  commercePaused
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                }`}
              >
                {commercePaused ? 'PAUSED' : 'OFF · LIVE'}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Công tắc 1-click tạm dừng toàn bộ giao dịch trực tuyến (Đặt sân, Training/Scrimmage có phí, Shop &amp; nút thanh toán VietQR) trong lúc chờ duyệt hồ sơ online.gov.vn. Không ảnh hưởng các trang thông tin CLB và Admin.
            </p>
          </div>
        </div>

        {/* 1-Click Toggle Switch */}
        <div className="flex items-center gap-3 shrink-0 self-start lg:self-center">
          <span className="text-xs font-bold text-slate-300">Tạm dừng giao dịch online</span>
          <button
            type="button"
            role="switch"
            aria-checked={commercePaused}
            aria-label="Tạm dừng giao dịch online"
            disabled={isSaving}
            onClick={handleToggle}
            className={`relative inline-flex h-8 w-16 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
              commercePaused
                ? 'bg-amber-500/30 border-amber-400/60'
                : 'bg-white/[0.08] border-white/15 hover:bg-white/[0.12]'
            }`}
          >
            <span
              className={`inline-flex h-6 w-6 transform items-center justify-center rounded-full text-[9px] font-black shadow transition-transform ${
                commercePaused
                  ? 'translate-x-9 bg-amber-400 text-slate-950'
                  : 'translate-x-1 bg-slate-300 text-slate-900'
              }`}
            >
              {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : commercePaused ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </div>

      {/* Custom Pause Message & Optional Schedule Range */}
      <form onSubmit={handleSaveSettings} className="mt-4 pt-4 border-t border-white/[0.08] space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1 min-w-0 space-y-1">
            <label htmlFor="commerce-pause-message-input" className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Thông điệp hiển thị công khai khi tạm dừng
            </label>
            <input
              id="commerce-pause-message-input"
              type="text"
              maxLength={600}
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              placeholder={DEFAULT_COMMERCE_PAUSE_MESSAGE}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#0B0D12]/80 border border-white/12 focus:border-amber-500/60 focus:outline-none text-xs text-white placeholder-slate-500"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {draftMessage !== DEFAULT_COMMERCE_PAUSE_MESSAGE && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setDraftMessage(DEFAULT_COMMERCE_PAUSE_MESSAGE)}
                title="Khôi phục thông điệp mặc định"
                className="px-3 py-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Mặc định</span>
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving || !hasChanges || dateRangeInvalid}
              className="px-4 py-2.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-amber-400" />}
              <span>Lưu cấu hình</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="commerce-pause-start" className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Từ ngày (tùy chọn)
            </label>
            <input
              id="commerce-pause-start"
              type="date"
              value={draftStartDate}
              onChange={(e) => setDraftStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D12]/80 border border-white/12 focus:border-amber-500/60 focus:outline-none text-xs text-white [color-scheme:dark]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="commerce-pause-end" className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Đến ngày dự kiến (tùy chọn)
            </label>
            <input
              id="commerce-pause-end"
              type="date"
              min={draftStartDate || undefined}
              value={draftEndDate}
              onChange={(e) => setDraftEndDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0D12]/80 border border-white/12 focus:border-amber-500/60 focus:outline-none text-xs text-white [color-scheme:dark]"
            />
          </div>
        </div>

        {dateRangeInvalid && (
          <p role="alert" className="text-xs font-semibold text-rose-400">
            Ngày kết thúc dự kiến phải lớn hơn hoặc bằng ngày bắt đầu.
          </p>
        )}
      </form>

      {/* Seasonal Theme Switcher (1-Click Public Holiday Decorations) */}
      <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
              Giao diện theo mùa (Seasonal Theme)
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Chỉ áp dụng trên trang Public · Không chạy trong /admin
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Giao diện theo mùa">
          {SEASONAL_OPTIONS.map(({ value, label, activeClass, Icon }) => {
            const isActive = seasonalTheme === value;
            const isBusy = savingTheme === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={isActive}
                disabled={savingTheme !== null}
                onClick={() => void handleSelectSeasonalTheme(value)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer disabled:opacity-60 ${
                  isActive
                    ? activeClass
                    : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.1] text-slate-300 hover:text-white'
                }`}
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
          </section>
        </div>
      </div>
    </div>
  );
};
