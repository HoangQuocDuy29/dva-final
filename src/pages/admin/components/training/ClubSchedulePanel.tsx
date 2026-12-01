import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ClubScheduleSlot, ClubScheduleSlotPayload } from '../../../../types';
import { clubScheduleService } from '../../../../services/api';
import { getClubScheduleLevelTheme } from '../../../../utils/clubSchedule';
import { useAdminDashboard } from '../../context/AdminDashboardContext';
import {
  ClubScheduleFormState,
  ClubScheduleModal,
  createEmptyScheduleForm,
} from './ClubScheduleModal';

export const ClubSchedulePanel: React.FC = () => {
  const { isSuperAdmin, notify } = useAdminDashboard();

  const [slots, setSlots] = useState<ClubScheduleSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<ClubScheduleSlot | null>(null);
  const [form, setForm] = useState<ClubScheduleFormState>(() => createEmptyScheduleForm(0));

  const [deletingTarget, setDeletingTarget] = useState<ClubScheduleSlot | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSlots = useCallback(async () => {
    setLoading(true);
    try {
      const rows = isSuperAdmin
        ? await clubScheduleService.getAdminList()
        : await clubScheduleService.getPublic({ forceRefresh: true });
      setSlots(Array.isArray(rows) ? rows : []);
    } catch (err: any) {
      notify(err?.message || 'Không thể tải lịch hoạt động tuần CLB.', 4000);
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, notify]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const openCreateModal = () => {
    const nextOrder = slots.length ? Math.max(...slots.map((s) => s.sortOrder)) + 1 : 0;
    setEditingSlot(null);
    setForm(createEmptyScheduleForm(nextOrder));
    setModalOpen(true);
  };

  const openEditModal = (slot: ClubScheduleSlot) => {
    setEditingSlot(slot);
    setForm({
      sessionDayVi: slot.sessionDayVi || '',
      sessionDayEn: slot.sessionDayEn || '',
      activityVi: slot.activityVi || '',
      activityEn: slot.activityEn || '',
      targetLevel: slot.targetLevel || 'SENIOR',
      courtAllocationVi: slot.courtAllocationVi || '',
      courtAllocationEn: slot.courtAllocationEn || '',
      sortOrder: slot.sortOrder ?? 0,
      isActive: slot.isActive !== false,
    });
    setModalOpen(true);
  };

  const handleSaveSlot = async (payload: ClubScheduleSlotPayload) => {
    setSaving(true);
    try {
      if (editingSlot) {
        await clubScheduleService.update(editingSlot.id, payload);
        notify(`Đã cập nhật lịch "${payload.activityVi || payload.activityEn}"!`, 3000);
      } else {
        await clubScheduleService.create(payload);
        notify(`Đã thêm lịch sinh hoạt "${payload.activityVi || payload.activityEn}"!`, 3000);
      }
      setModalOpen(false);
      setEditingSlot(null);
      await loadSlots();
    } catch (err: any) {
      notify(err?.message || 'Lưu khung giờ hoạt động thất bại.', 4000);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (slot: ClubScheduleSlot) => {
    if (!isSuperAdmin) return;
    const nextState = !slot.isActive;
    setBusyId(slot.id);
    setSlots((prev) => prev.map((item) => (item.id === slot.id ? { ...item, isActive: nextState } : item)));
    try {
      await clubScheduleService.update(slot.id, { isActive: nextState });
      notify(
        nextState
          ? `Đã bật hiển thị "${slot.activityVi || slot.activityEn}" trên trang /information.`
          : `Đã tạm ẩn "${slot.activityVi || slot.activityEn}" khỏi trang /information.`,
        2800
      );
    } catch (err: any) {
      setSlots((prev) =>
        prev.map((item) => (item.id === slot.id ? { ...item, isActive: !nextState } : item))
      );
      notify(err?.message || 'Không thể cập nhật trạng thái hiển thị.', 3500);
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (idx: number, delta: -1 | 1) => {
    if (!isSuperAdmin) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= slots.length) return;
    const current = slots[idx];
    const neighbor = slots[targetIdx];
    const nextOrderCurrent =
      current.sortOrder === neighbor.sortOrder ? targetIdx : neighbor.sortOrder;
    const nextOrderNeighbor =
      current.sortOrder === neighbor.sortOrder ? idx : current.sortOrder;

    setBusyId(current.id);
    try {
      await Promise.all([
        clubScheduleService.update(current.id, { sortOrder: nextOrderCurrent }),
        clubScheduleService.update(neighbor.id, { sortOrder: nextOrderNeighbor }),
      ]);
      await loadSlots();
    } catch (err: any) {
      notify(err?.message || 'Đổi thứ tự hiển thị thất bại.', 3500);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget || !isSuperAdmin) return;
    setDeleting(true);
    try {
      await clubScheduleService.remove(deletingTarget.id);
      notify(`Đã xóa lịch "${deletingTarget.activityVi || deletingTarget.activityEn}".`, 3000);
      setDeletingTarget(null);
      await loadSlots();
    } catch (err: any) {
      notify(err?.message || 'Xóa lịch sinh hoạt thất bại.', 4000);
    } finally {
      setDeleting(false);
    }
  };

  const activeCount = slots.filter((s) => s.isActive).length;

  return (
    <>
      <div className="dva-glass-panel rounded-3xl bg-white/[0.03] border border-white/10 p-4 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Calendar className="w-5 h-5 text-orange-400 shrink-0" />
              <h3 className="font-heading font-black text-base text-white">
                Weekly Arena Schedule (Lịch Hoạt Động Tuần CLB)
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 tabular-nums">
                {activeCount}/{slots.length} hiển thị
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Quản lý động bảng <strong className="text-slate-200">2. Weekly Arena Schedule &amp; Squad Training Matrix</strong> trên trang công khai{' '}
              <Link
                to="/information"
                target="_blank"
                rel="noopener noreferrer"
                className="text-orange-300 hover:text-orange-200 underline inline-flex items-center gap-1"
              >
                <span>/information</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
              .
            </p>
          </div>

          {isSuperAdmin && (
            <button
              type="button"
              onClick={openCreateModal}
              className="h-9 px-4 bg-gradient-to-r from-[#B91C1C] via-[#EA580C] to-[#F97316] hover:brightness-110 text-white font-bold text-xs rounded-full inline-flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_rgba(249,115,22,0.3)] cursor-pointer shrink-0 transition-colors duration-150"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm Lịch Sinh Hoạt</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-orange-400 animate-spin" />
          </div>
        ) : slots.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 space-y-2">
            <Calendar className="w-8 h-8 text-slate-600 mx-auto" />
            <p>Chưa có lịch sinh hoạt nào trong ma trận tuần.</p>
          </div>
        ) : (
          <>
            {/* Mobile / Tablet Card List (< lg) */}
            <div className="lg:hidden space-y-3">
              {slots.map((slot, idx) => {
                const theme = getClubScheduleLevelTheme(slot.targetLevel);
                const isBusy = busyId === slot.id;
                return (
                  <div
                    key={slot.id}
                    className={`rounded-2xl border p-4 bg-white/[0.03] space-y-3 transition-colors duration-150 ${
                      slot.isActive
                        ? `border-white/10 ${theme.hoverBorderClass}`
                        : 'border-white/[0.06] opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-[10px] font-mono text-slate-300 tabular-nums">
                          #{idx + 1}
                        </span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider uppercase ${theme.badgeClass}`}
                        >
                          {theme.value}
                        </span>
                      </div>

                      {isSuperAdmin && (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={slot.isActive}
                          disabled={isBusy}
                          onClick={() => handleToggleActive(slot)}
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                            slot.isActive
                              ? 'bg-emerald-500/35 border-emerald-400/60'
                              : 'bg-white/[0.08] border-white/15'
                          }`}
                          title={slot.isActive ? 'Đang hiển thị trên web' : 'Đang ẩn trên web'}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                              slot.isActive ? 'translate-x-4' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className={`text-xs font-bold tabular-nums ${theme.dayTextClass}`}>
                        {slot.sessionDayVi}
                      </div>
                      {slot.sessionDayEn !== slot.sessionDayVi && (
                        <div className="text-[11px] text-slate-400 tabular-nums">{slot.sessionDayEn}</div>
                      )}
                      <div className="text-sm font-bold text-white flex items-center gap-2 pt-0.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${theme.dotClass}`} />
                        <span>{slot.activityVi}</span>
                      </div>
                      {slot.activityEn !== slot.activityVi && (
                        <div className="text-[11px] text-slate-400 pl-4">{slot.activityEn}</div>
                      )}
                      <div className="text-[11px] text-slate-300 pt-1">
                        📍 {slot.courtAllocationVi}
                        {slot.courtAllocationEn !== slot.courtAllocationVi && (
                          <span className="text-slate-500"> · {slot.courtAllocationEn}</span>
                        )}
                      </div>
                    </div>

                    {isSuperAdmin && (
                      <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0 || isBusy}
                            onClick={() => handleMove(idx, -1)}
                            className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-35 border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                            title="Đẩy lên trên"
                            aria-label="Đẩy lên trên"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === slots.length - 1 || isBusy}
                            onClick={() => handleMove(idx, 1)}
                            className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-35 border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                            title="Đẩy xuống dưới"
                            aria-label="Đẩy xuống dưới"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditModal(slot)}
                            className="h-8 px-3 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeletingTarget(slot)}
                            className="h-8 px-3 rounded-full bg-white/[0.05] hover:bg-rose-500/20 border border-white/12 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Xóa</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= lg) — Zero backdrop-blur on rows for GPU smoothness */}
            <div className="hidden lg:block overflow-x-auto no-scrollbar">
              <table className="w-full min-w-[780px] text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-white/[0.04] text-slate-300 font-bold uppercase tracking-wider text-[11px] border-b border-white/10">
                    <th className="py-3 px-3 rounded-tl-xl w-20">Thứ tự</th>
                    <th className="py-3 px-3">Ngày &amp; Giờ Tập (VI / EN)</th>
                    <th className="py-3 px-3">Hoạt Động / Đội Tập</th>
                    <th className="py-3 px-3">Cấp Độ</th>
                    <th className="py-3 px-3">Địa Điểm Sân</th>
                    <th className="py-3 px-3 text-center">Hiển Thị</th>
                    {isSuperAdmin && <th className="py-3 px-3 text-right rounded-tr-xl">Thao Tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.07] text-slate-300">
                  {slots.map((slot, idx) => {
                    const theme = getClubScheduleLevelTheme(slot.targetLevel);
                    const isBusy = busyId === slot.id;
                    return (
                      <tr
                        key={slot.id}
                        className={`hover:bg-white/[0.04] transition-colors duration-150 ${
                          slot.isActive ? '' : 'opacity-60'
                        }`}
                      >
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {isSuperAdmin && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0 || isBusy}
                                  onClick={() => handleMove(idx, -1)}
                                  className="w-7 h-7 rounded-full bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-30 border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                                  title="Đẩy lên trên"
                                  aria-label={`Đẩy ${slot.activityVi} lên trên`}
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === slots.length - 1 || isBusy}
                                  onClick={() => handleMove(idx, 1)}
                                  className="w-7 h-7 rounded-full bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-30 border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                                  title="Đẩy xuống dưới"
                                  aria-label={`Đẩy ${slot.activityVi} xuống dưới`}
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <span className="ml-1 font-mono text-[11px] text-slate-400 tabular-nums">
                              #{idx + 1}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className={`font-bold tabular-nums ${theme.dayTextClass}`}>
                            {slot.sessionDayVi}
                          </div>
                          {slot.sessionDayEn !== slot.sessionDayVi && (
                            <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                              {slot.sessionDayEn}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-bold text-white flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.dotClass}`} />
                            <span>{slot.activityVi}</span>
                          </div>
                          {slot.activityEn !== slot.activityVi && (
                            <div className="text-[11px] text-slate-400 pl-4 mt-0.5">{slot.activityEn}</div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black tracking-wider uppercase ${theme.badgeClass}`}
                          >
                            {theme.value}
                          </span>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="text-slate-200 font-medium">{slot.courtAllocationVi}</div>
                          {slot.courtAllocationEn !== slot.courtAllocationVi && (
                            <div className="text-[11px] text-slate-400 mt-0.5">{slot.courtAllocationEn}</div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          {isSuperAdmin ? (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={slot.isActive}
                              disabled={isBusy}
                              onClick={() => handleToggleActive(slot)}
                              className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                                slot.isActive
                                  ? 'bg-emerald-500/35 border-emerald-400/60'
                                  : 'bg-white/[0.08] border-white/15'
                              }`}
                              title={slot.isActive ? 'Đang hiển thị trên /information' : 'Đang ẩn trên /information'}
                            >
                              <span
                                className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                                  slot.isActive ? 'translate-x-5' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          ) : (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                slot.isActive
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                  : 'bg-white/[0.04] text-slate-400 border-white/10'
                              }`}
                            >
                              {slot.isActive ? 'Hiển thị' : 'Đang ẩn'}
                            </span>
                          )}
                        </td>

                        {isSuperAdmin && (
                          <td className="py-3.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openEditModal(slot)}
                                className="w-8 h-8 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 flex items-center justify-center transition-colors duration-150 cursor-pointer"
                                title="Sửa lịch sinh hoạt"
                                aria-label={`Sửa ${slot.activityVi}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setDeletingTarget(slot)}
                                className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-rose-500/20 border border-white/12 hover:border-rose-500/40 text-slate-400 hover:text-rose-400 flex items-center justify-center transition-colors duration-150 cursor-pointer"
                                title="Xóa lịch sinh hoạt"
                                aria-label={`Xóa ${slot.activityVi}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit Glass Modal */}
      {isSuperAdmin && (
        <ClubScheduleModal
          isOpen={modalOpen}
          editingSlot={editingSlot}
          form={form}
          setForm={setForm}
          saving={saving}
          onClose={() => {
            if (!saving) {
              setModalOpen(false);
              setEditingSlot(null);
            }
          }}
          onSubmit={handleSaveSlot}
        />
      )}

      {/* Delete Confirmation Glass Modal */}
      {isSuperAdmin && deletingTarget && (
        <div
          className="fixed inset-0 z-[110] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeletingTarget(null);
          }}
        >
          <div className="w-full max-w-md dva-glass-modal border border-rose-500/30 p-5 sm:p-6 space-y-4 text-white">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="space-y-1">
                <h4 className="font-heading font-black text-base text-white">Xóa Khung Giờ Sinh Hoạt?</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Bạn có chắc muốn xóa vĩnh viễn lịch{' '}
                  <strong className="text-white">{deletingTarget.activityVi || deletingTarget.activityEn}</strong>{' '}
                  ({deletingTarget.sessionDayVi || deletingTarget.sessionDayEn})? Khung giờ này sẽ lập tức biến mất khỏi trang{' '}
                  <span className="font-mono text-orange-300">/information</span>.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeletingTarget(null)}
                className="h-9 px-4 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="h-9 px-4 rounded-full bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xóa Khung Giờ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
