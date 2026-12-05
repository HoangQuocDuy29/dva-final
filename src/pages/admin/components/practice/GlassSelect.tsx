import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface GlassSelectOption<T extends string = string> {
  value: T;
  label: string;
  dotClass?: string;
  iconUrl?: string | null;
}

interface GlassSelectProps<T extends string = string> {
  value: T;
  options: readonly GlassSelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  disabled?: boolean;
  variant?: 'pill' | 'input';
  dropUp?: boolean;
  className?: string;
  triggerClassName?: string;
  placeholder?: string;
}

export function GlassSelect<T extends string = string>({
  value, options, onChange, ariaLabel, disabled = false, variant = 'pill', dropUp = false,
  className = 'w-full', triggerClassName = '', placeholder = 'Chọn...',
}: GlassSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top?: number; bottom?: number; width: number }>({ left: 0, top: 0, width: 160 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  const toggleMenu = () => {
    if (disabled || !triggerRef.current) return;
    if (open) { setOpen(false); return; }
    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 152);
    const flipUp = dropUp || window.innerHeight - rect.bottom < 220;
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - menuWidth - 8));
    setCoords({ left, width: menuWidth, ...(flipUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }) });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent) => {
      if (triggerRef.current?.contains(e.target as Node) || menuRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open]);

  const baseStyle = variant === 'input'
    ? 'rounded-xl bg-white/[0.035] border border-white/10 text-white hover:border-white/20 hover:bg-white/[0.06] text-xs font-medium'
    : 'rounded-full bg-white/[0.06] hover:bg-white/[0.11] border border-white/12 text-white text-[11px] font-bold';

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleMenu}
        className={`w-full inline-flex items-center justify-between gap-2.5 pl-3.5 pr-3 h-9 cursor-pointer transition-colors duration-150 disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-orange-500/35 ${baseStyle} ${triggerClassName}`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          {selected?.iconUrl && <img src={selected.iconUrl} alt="" className="w-4 h-3 rounded-[2px] object-cover border border-white/20 shrink-0" />}
          <span className="truncate text-left">{selected?.label ?? placeholder}</span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          aria-label={ariaLabel}
          style={{ position: 'fixed', left: coords.left, width: coords.width, ...(coords.top !== undefined ? { top: coords.top } : { bottom: coords.bottom }) }}
          className="z-[90] p-1.5 bg-[#0B0D12]/95 border border-white/15 rounded-2xl shadow-[0_14px_34px_rgba(0,0,0,0.85)] max-h-60 overflow-y-auto space-y-0.5"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => { onChange(opt.value); setOpen(false); }}
                className={`w-full min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${isSelected ? 'bg-white/[0.10] text-white' : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'}`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {opt.dotClass && <span className={`w-2 h-2 rounded-full shrink-0 ${opt.dotClass}`} />}
                  {opt.iconUrl && <img src={opt.iconUrl} alt="" loading="lazy" className="w-4 h-3 rounded-[2px] object-cover border border-white/20 shrink-0" />}
                  <span className="truncate">{opt.label}</span>
                </span>
                {isSelected && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
}
