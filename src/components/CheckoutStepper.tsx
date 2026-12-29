import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';

export type CheckoutStepNumber = 1 | 2 | 3;

export interface CheckoutStepperProps {
  currentStep: CheckoutStepNumber;
  completed?: boolean;
  lang?: 'vi' | 'en';
  step1Label?: string;
  step1SubtitleEn?: string;
  step2Label?: string;
  step2SubtitleEn?: string;
  step3Label?: string;
  step3SubtitleEn?: string;
  className?: string;
}

const DEFAULT_VI: [string, string, string] = [
  'Chọn dịch vụ / lịch',
  'Thông tin & Điều khoản',
  'Thanh toán VietQR & Xác nhận',
];

const DEFAULT_EN: [string, string, string] = [
  'Select court & time',
  'Details & Terms',
  'Payment & Confirm',
];

export const CheckoutStepper: React.FC<CheckoutStepperProps> = ({
  currentStep,
  completed = false,
  lang = 'vi',
  step1Label,
  step1SubtitleEn,
  step2Label,
  step2SubtitleEn,
  step3Label,
  step3SubtitleEn,
  className = '',
}) => {
  const steps: Array<[CheckoutStepNumber, string, string]> = [
    [1, step1Label || DEFAULT_VI[0], step1SubtitleEn || DEFAULT_EN[0]],
    [2, step2Label || DEFAULT_VI[1], step2SubtitleEn || DEFAULT_EN[1]],
    [3, step3Label || DEFAULT_VI[2], step3SubtitleEn || DEFAULT_EN[2]],
  ];

  return (
    <div
      aria-label={lang === 'vi' ? 'Tiến trình đặt dịch vụ' : 'Checkout progress'}
      className={`w-full rounded-2xl bg-[#0D111A] border border-white/10 p-2.5 sm:p-3.5 ${className}`}
    >
      <div className="grid grid-cols-3 gap-1.5 mb-2.5" aria-hidden="true">
        {steps.map(([num]) => {
          const done = completed || num < currentStep;
          const active = !completed && num === currentStep;
          return (
            <div
              key={num}
              className={`h-1 rounded-full transition-colors ${
                done
                  ? 'bg-emerald-500'
                  : active
                    ? 'bg-gradient-to-r from-[#B91C1C] via-red-500 to-orange-400'
                    : 'bg-white/10'
              }`}
            />
          );
        })}
      </div>

      <ol className="grid grid-cols-3 gap-1.5 sm:gap-2.5 items-stretch">
        {steps.map(([num, labelVi, subtitleEn]) => {
          const done = completed || num < currentStep;
          const active = !completed && num === currentStep;
          return (
            <li
              key={num}
              aria-current={active ? 'step' : undefined}
              className={`h-full min-w-0 rounded-xl px-2 py-2 sm:px-3 sm:py-2.5 border flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-2.5 transition-colors ${
                done
                  ? 'bg-emerald-500/[0.08] border-emerald-500/35 text-emerald-200'
                  : active
                    ? 'bg-gradient-to-br from-red-600/20 to-orange-500/15 border-orange-500/60 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                    : 'bg-white/[0.02] border-white/[0.07] text-slate-400'
              }`}
            >
              <div className="flex items-center gap-1.5 shrink-0 sm:mt-0.5">
                <span
                  className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full text-[10px] font-black font-mono flex items-center justify-center shrink-0 ${
                    done
                      ? 'bg-emerald-500 text-slate-950'
                      : active
                        ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white'
                        : 'bg-white/10 text-slate-400'
                  }`}
                >
                  {done ? <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" /> : num}
                </span>
                <span
                  className={`sm:hidden text-[9px] font-black uppercase tracking-wider ${
                    done ? 'text-emerald-400' : active ? 'text-orange-300' : 'text-slate-500'
                  }`}
                >
                  Bước {num}
                </span>
              </div>

              <div className="min-w-0 flex flex-col">
                <span
                  className={`text-[11px] sm:text-xs font-semibold leading-snug break-words ${
                    done ? 'text-emerald-200' : active ? 'text-white' : 'text-slate-300'
                  }`}
                >
                  {labelVi}
                </span>
                <span
                  className={`text-[10px] sm:text-[11px] font-normal leading-tight mt-0.5 break-words ${
                    done ? 'text-emerald-300/75' : active ? 'text-orange-200/80' : 'text-slate-400'
                  }`}
                >
                  {subtitleEn}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export interface CheckoutReconcileNoteProps {
  lang?: 'vi' | 'en';
  text?: string;
  className?: string;
}

export const CheckoutReconcileNote: React.FC<CheckoutReconcileNoteProps> = ({ lang = 'vi', text, className = '' }) => (
  <p className={`text-[11px] text-slate-400 leading-relaxed flex items-start justify-center gap-1.5 text-center px-1 ${className}`}>
    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
    <span>
      {text ||
        (lang === 'vi'
          ? 'Hệ thống tự động đối soát hoặc gửi email xác nhận kèm hướng dẫn chi tiết sau khi bạn hoàn tất chuyển khoản.'
          : 'Our system automatically reconciles your transfer or sends a confirmation email with detailed instructions once payment is completed.')}
    </span>
  </p>
);
