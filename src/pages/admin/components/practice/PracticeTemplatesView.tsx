import React from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import type { PracticeDrillTemplate } from '../../../../types';
import { PRACTICE_FOCUS_LABEL } from './practiceExport';

export const PracticeTemplatesView: React.FC<{
  templates: PracticeDrillTemplate[];
  isSuperAdmin: boolean;
  onAddTemplate: () => void;
  onEditTemplate: (tpl: PracticeDrillTemplate) => void;
  onDeleteTemplate: (tpl: PracticeDrillTemplate) => void;
  onApplyTemplate: (tpl: PracticeDrillTemplate) => void;
}> = React.memo(({ templates, isSuperAdmin, onAddTemplate, onEditTemplate, onDeleteTemplate, onApplyTemplate }) => (
  <div className="dva-glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
      <div>
        <h3 className="text-base font-extrabold text-white">Kho Giáo Án & Bài Tập Mẫu (90 Phút)</h3>
        <p className="text-xs text-slate-400 mt-0.5">
          {isSuperAdmin
            ? 'Soạn sẵn giáo án theo chủ đề để áp dụng nhanh khi tạo buổi tập mà không làm thay đổi bản gốc.'
            : 'Bạn có thể xem chi tiết và bấm "Áp dụng tạo buổi mới". Việc thêm/sửa/xóa mẫu gốc thuộc quyền SUPERADMIN.'}
        </p>
      </div>
      {isSuperAdmin && (
        <button type="button" onClick={onAddTemplate} className="px-4 min-h-[38px] rounded-full bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer self-start sm:self-auto">
          <Plus className="w-4 h-4" /> Thêm giáo án mẫu
        </button>
      )}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {templates.map((tpl) => (
        <div key={tpl.id} className="dva-glass-card rounded-2xl p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/15 text-orange-300 border border-orange-400/30">{PRACTICE_FOCUS_LABEL[tpl.focusArea]}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/[0.06] text-slate-300">{tpl.durationMinutes} phút</span>
                </div>
                <h4 className="text-sm font-bold text-white">{tpl.title}</h4>
              </div>
              {isSuperAdmin && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" aria-label={`Sửa giáo án ${tpl.title}`} onClick={() => onEditTemplate(tpl)} className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 flex items-center justify-center cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button>
                  <button type="button" aria-label={`Xóa giáo án ${tpl.title}`} onClick={() => onDeleteTemplate(tpl)} className="w-9 h-9 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              )}
            </div>
            {tpl.equipmentList && (
              <div className="text-[11px] text-amber-200/90 bg-amber-500/[0.06] border border-amber-400/20 rounded-xl px-3 py-2">
                <span className="font-bold text-amber-300">Dụng cụ: </span>{tpl.equipmentList}
              </div>
            )}
            <pre className="text-xs text-slate-300 whitespace-pre-wrap font-sans leading-relaxed">{tpl.content}</pre>
          </div>
          <div className="pt-2 border-t border-white/10 flex justify-end">
            <button type="button" onClick={() => onApplyTemplate(tpl)} className="px-4 min-h-[36px] rounded-full bg-white text-slate-950 hover:bg-orange-100 text-xs font-extrabold cursor-pointer">Áp dụng tạo buổi mới</button>
          </div>
        </div>
      ))}
    </div>
  </div>
));
