import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { CoachProfile, TrainingCourse } from '../../../../types';
import { RECOMMENDED_SKILL_RANK_PRESETS } from '../../../../shared/skillRanks';
import { formatCourseSchedules, parseCourseSchedules } from '../../../../shared/trainingPackages';
import { optimizeCloudinaryUrl } from '../../../../utils/cloudinary';

const SCHEDULE_QUICK_PRESETS = ['Thứ 2 (19:00 - 21:30)', 'Thứ 4 (19:00 - 21:30)', 'Thứ 6 (19:00 - 21:30)', 'Thứ 7 (19:00 - 21:30)', 'Chủ Nhật (14:30 - 17:00)'] as const;

export interface CourseFormModalProps {
  isOpen: boolean;
  editingCourse: TrainingCourse | null;
  courseForm: Partial<TrainingCourse>;
  setCourseForm: React.Dispatch<React.SetStateAction<Partial<TrainingCourse>>>;
  coaches?: CoachProfile[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const CourseFormModal: React.FC<CourseFormModalProps> = ({
  isOpen,
  editingCourse,
  courseForm,
  setCourseForm,
  coaches = [],
  onClose,
  onSubmit,
}) => {
  const [newSlot, setNewSlot] = useState('');
  if (!isOpen) return null;
  const scheduleSlots = parseCourseSchedules({ schedule: courseForm.schedule });
  const setSlots = (next: string[]) => setCourseForm({ ...courseForm, schedule: formatCourseSchedules(next) });
  const addSlot = (raw: string) => { if (!raw.trim()) return; setSlots([...scheduleSlots, raw]); setNewSlot(''); };
  const selectedCoachIds = (courseForm.coachIds || []).slice(0, 3);
  const selectedCoaches = selectedCoachIds.map((id) => coaches.find((c) => c.id === id)).filter((c): c is CoachProfile => Boolean(c));
  const updateCoachIds = (ids: string[]) => {
    const clean = Array.from(new Set(ids)).slice(0, 3);
    const primary = coaches.find((c) => c.id === clean[0]);
    setCourseForm({ ...courseForm, coachIds: clean, ...(primary ? { coachName: primary.name, coachTitle: primary.role } : {}) });
  };
  const moveCoach = (i: number, dir: -1 | 1) => {
    const next = [...selectedCoachIds];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    updateCoachIds(next);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in">
      <div className="w-[95%] sm:w-full max-w-lg md:max-w-2xl dva-glass-modal shadow-[0_24px_64px_rgba(0,0,0,0.8)] p-4 sm:p-6 text-white space-y-4 max-h-[90dvh] overflow-y-auto no-scrollbar">
        <div className="flex justify-between items-center border-b border-white/10 pb-3 gap-3">
          <div className="min-w-0">
            <h3 className="font-heading font-black text-lg text-white truncate">
              {editingCourse ? `Chỉnh Sửa Khóa Học: ${editingCourse.title}` : 'Thêm Khóa Học Mới'}
            </h3>
            <p className="text-xs text-slate-400">
              Cập nhật chương trình đào tạo, học phí, lịch tập hiển thị trên trang Training & Scrimmage.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 flex items-center justify-center text-slate-300 hover:text-white transition-colors duration-150 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Nhãn nổi bật (Badge)</label>
              <input
                type="text"
                value={courseForm.tag || ''}
                onChange={(e) => setCourseForm({ ...courseForm, tag: e.target.value })}
                placeholder="VD: MOST POPULAR, POPULAR CHOICE..."
                className="w-full px-3.5 py-2 dva-glass-input font-semibold"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Đối tượng học viên (Target Audience)</label>
              <input
                type="text"
                value={courseForm.targetAudience || ''}
                onChange={(e) => setCourseForm({ ...courseForm, targetAudience: e.target.value })}
                placeholder="VD: Dành cho người mới tập, VĐV phong trào..."
                className="w-full px-3.5 py-2 dva-glass-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Tên khóa học / Chương trình *</label>
            <input
              type="text"
              required
              value={courseForm.title || ''}
              onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
              placeholder="VD: Masterclass Tấn Công Biên 4 & Đối Chuyền"
              className="w-full px-3.5 py-2 dva-glass-input font-semibold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Phân Cấp Độ *</label>
              <select
                value={courseForm.level || 'JUNIOR'}
                onChange={(e) => setCourseForm({ ...courseForm, level: e.target.value as any })}
                className="w-full px-3.5 py-2 dva-glass-input font-semibold [color-scheme:dark]"
              >
                <option className="bg-[#0E1118] text-white" value="SENIOR">SENIOR (Nâng cao & Chiến thuật)</option>
                <option className="bg-[#0E1118] text-white" value="JUNIOR">JUNIOR (Trung cấp & Kỹ năng nền tảng)</option>
                <option className="bg-[#0E1118] text-white" value="YOUTH">Youth</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Học phí (VNĐ) *</label>
              <input
                type="number"
                required
                step="100000"
                value={courseForm.price || 2400000}
                onChange={(e) => setCourseForm({ ...courseForm, price: Number(e.target.value) })}
                className="w-full px-3.5 py-2 dva-glass-input font-mono text-orange-400 font-bold tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              🇺🇸 Hạng Trình Độ USAV Khuyến Nghị (Tùy chọn)
            </label>
            <input
              type="text"
              list="usav-rank-presets"
              value={courseForm.skillRankLabel || ''}
              onChange={(e) => setCourseForm({ ...courseForm, skillRankLabel: e.target.value })}
              placeholder="VD: C – B, B – BB, BB+, A+ (để trống = tự quy đổi theo Level)"
              className="w-full px-3.5 py-2 dva-glass-input border-sky-500/30"
            />
            <datalist id="usav-rank-presets">
              {RECOMMENDED_SKILL_RANK_PRESETS.map((preset) => (
                <option key={preset} value={preset} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Đơn vị tính học phí (Billing Unit)</label>
            <input
              type="text"
              list="course-billing-units"
              value={courseForm.priceUnit || ''}
              onChange={(e) => setCourseForm({ ...courseForm, priceUnit: e.target.value })}
              placeholder="VD: / buổi, / tháng, / năm, / session, / year (để trống = tự nhận diện)"
              className="w-full px-3.5 py-2 dva-glass-input"
            />
            <datalist id="course-billing-units">
              <option value="/ buổi" />
              <option value="/ tháng" />
              <option value="/ năm" />
              <option value="/ session" />
              <option value="/ year" />
              <option value="/ player / session" />
            </datalist>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Thời lượng/Quy cách (Duration Detail)</label>
              <input
                type="text"
                value={courseForm.duration || '8 tuần (16 buổi)'}
                onChange={(e) => setCourseForm({ ...courseForm, duration: e.target.value })}
                placeholder="VD: 120 phút, 2.5 tiếng, 12 tháng..."
                className="w-full px-3.5 py-2 dva-glass-input"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Số lượng tối đa nhận (Max Slots)</label>
              <input
                type="number"
                min={1}
                value={courseForm.maxSlots || 16}
                onChange={(e) => setCourseForm({ ...courseForm, maxSlots: Number(e.target.value) })}
                placeholder="VD: 6, 12, 24..."
                className="w-full px-3.5 py-2 dva-glass-input font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Đã đăng ký</label>
              <input
                type="number"
                value={courseForm.enrolledSlots || 0}
                onChange={(e) => setCourseForm({ ...courseForm, enrolledSlots: Number(e.target.value) })}
                className="w-full px-3.5 py-2 dva-glass-input font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-slate-300 font-semibold">Danh sách Khung lịch mở đăng ký của Card (SUPERADMIN) *</label>
            <div className="flex flex-wrap gap-1.5">
              {scheduleSlots.map((slot) => (
                <span key={slot} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] font-semibold">
                  {slot}<button type="button" onClick={() => setSlots(scheduleSlots.filter((s) => s !== slot))} aria-label={`Xóa lịch ${slot}`} className="hover:text-rose-300 cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input type="text" value={newSlot} onChange={(e) => setNewSlot(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSlot(newSlot))} placeholder="VD: Thứ 6 (19:00 - 21:30), Chủ Nhật (14:30 - 17:00)" className="flex-1 px-3.5 py-2 dva-glass-input" />
              <button type="button" onClick={() => addSlot(newSlot)} className="px-3.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"><Plus className="w-3.5 h-3.5" />Thêm buổi</button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SCHEDULE_QUICK_PRESETS.filter((p) => !scheduleSlots.includes(p)).map((p) => (
                <button key={p} type="button" onClick={() => addSlot(p)} className="px-2 py-0.5 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-[10px] text-slate-300 cursor-pointer">+ {p}</button>
              ))}
            </div>
            <input type="text" required value={courseForm.schedule || ''} onChange={(e) => setCourseForm({ ...courseForm, schedule: e.target.value })} placeholder="Chuỗi lịch hiển thị (phân tách bằng •)" className="w-full px-3.5 py-1.5 dva-glass-input text-[11px] text-slate-300" />
          </div>

          <div className="space-y-2 rounded-2xl bg-white/[0.03] border border-white/10 p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-slate-200 font-semibold">Người phụ trách / HLV đứng lớp (Tối đa 3 người)</label>
              <span className="text-[10px] font-mono text-amber-300">{selectedCoachIds.length}/3 đã chọn</span>
            </div>
            {selectedCoaches.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedCoaches.map((c, idx) => (
                  <span key={c.id} className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-orange-500/15 border border-orange-400/35 text-xs text-white">
                    {c.avatarUrl ? <img src={optimizeCloudinaryUrl(c.avatarUrl, 'thumb')} alt={c.name} loading="lazy" decoding="async" className="w-6 h-6 rounded-full object-cover object-top bg-gradient-to-b from-[#252E42] to-[#111622] border border-amber-400/40 shrink-0" /> : <span className="w-6 h-6 rounded-full bg-orange-500/30 text-[10px] font-bold flex items-center justify-center shrink-0">{c.name.slice(0, 2).toUpperCase()}</span>}
                    <span className="font-semibold">{c.name}</span>
                    {selectedCoaches.length > 1 && idx > 0 && <button type="button" onClick={() => moveCoach(idx, -1)} aria-label="Đẩy lên" className="text-slate-300 hover:text-amber-300 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>}
                    {selectedCoaches.length > 1 && idx < selectedCoaches.length - 1 && <button type="button" onClick={() => moveCoach(idx, 1)} aria-label="Đẩy xuống" className="text-slate-300 hover:text-amber-300 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>}
                    <button type="button" onClick={() => updateCoachIds(selectedCoachIds.filter((id) => id !== c.id))} aria-label={`Gỡ ${c.name}`} className="text-slate-300 hover:text-rose-300 cursor-pointer"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
            )}
            <select value="" disabled={selectedCoachIds.length >= 3} onChange={(e) => e.target.value && updateCoachIds([...selectedCoachIds, e.target.value])} className="w-full px-3 py-2 dva-glass-input [color-scheme:dark] cursor-pointer disabled:opacity-50">
              <option value="" className="bg-[#0E1118] text-slate-300">
                {selectedCoachIds.length >= 3 ? 'Đã đủ tối đa 3 người phụ trách' : '+ Thêm người phụ trách từ Coaching Staff...'}
              </option>
              {coaches.filter((c) => !selectedCoachIds.includes(c.id)).map((c) => (
                <option key={c.id} value={c.id} className="bg-[#0E1118] text-white">{c.name} — {c.role}</option>
              ))}
            </select>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <input type="text" value={courseForm.coachName || ''} onChange={(e) => setCourseForm({ ...courseForm, coachName: e.target.value })} placeholder="Tên hiển thị HLV chính (tự đồng bộ từ #1)" className="w-full px-3 py-1.5 dva-glass-input text-[11px]" />
              <input type="text" value={courseForm.coachTitle || ''} onChange={(e) => setCourseForm({ ...courseForm, coachTitle: e.target.value })} placeholder="Chức danh HLV chính" className="w-full px-3 py-1.5 dva-glass-input text-[11px]" />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Mô tả tổng quan khóa học</label>
            <textarea
              rows={3}
              value={courseForm.description || ''}
              onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
              placeholder="Tóm tắt nội dung khóa học và mục tiêu đạt được sau 8 tuần..."
              className="w-full px-3.5 py-2 dva-glass-input"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Đặc quyền / Quyền lợi gói tập (Package Inclusions)</label>
            <textarea
              rows={5}
              value={(courseForm.benefits || []).join('\n')}
              onChange={(e) => setCourseForm({ ...courseForm, benefits: e.target.value.split('\n') })}
              placeholder={'Mỗi quyền lợi một dòng, VD:\nÁo đấu DVA chính hãng\nPhân tích video kỹ thuật'}
              className="w-full px-3.5 py-2 dva-glass-input"
            />
            <p className="text-[10px] text-slate-500 mt-1">Mỗi dòng là một mục có tick xanh ngoài trang Public.</p>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-300 hover:text-white font-semibold cursor-pointer transition-colors duration-150"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="h-9 px-5 bg-gradient-to-r from-[#B91C1C] via-[#EA580C] to-[#F97316] rounded-full text-white font-bold cursor-pointer hover:brightness-110 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_rgba(249,115,22,0.3)] transition-colors duration-150"
            >
              {editingCourse ? 'Lưu Thay Đổi' : 'Tạo Khóa Học'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
