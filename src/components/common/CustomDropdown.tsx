import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface CustomDropdownOption {
  value: string;
  label: string;
}

export interface CustomDropdownProps {
  value: string;
  options: ReadonlyArray<CustomDropdownOption>;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
  dataField?: string;
  ariaLabel?: string;
  className?: string;
}

interface MenuCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

export const CustomDropdown: React.FC<CustomDropdownProps> = ({
  value,
  options,
  onChange,
  placeholder = 'Chọn...',
  error = false,
  disabled = false,
  dataField,
  ariaLabel,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const updateCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 160), vw - 16);
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    if (spaceBelow < 180 && spaceAbove > spaceBelow) {
      setCoords({
        left,
        width,
        bottom: vh - rect.top + 6,
        maxHeight: Math.min(240, Math.max(120, spaceAbove)),
      });
    } else {
      setCoords({
        left,
        width,
        top: rect.bottom + 6,
        maxHeight: Math.min(240, Math.max(120, spaceBelow)),
      });
    }
  }, []);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open) updateCoords();
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return;
    updateCoords();

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };

    const handleViewportChange = () => updateCoords();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, updateCoords]);

  const stateBorderCls = error
    ? '!border-rose-500 border-rose-500 ring-2 ring-rose-500/20'
    : open
      ? 'border-orange-500/50 ring-2 ring-orange-500/20'
      : 'border-white/10 hover:border-white/20';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        data-field={dataField}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleOpen}
        className={`w-full min-h-[40px] px-3.5 py-2.5 bg-white/[0.04] border rounded-xl text-xs text-white flex items-center justify-between gap-2 text-left transition-all cursor-pointer focus:outline-none focus-visible:border-orange-500/50 focus-visible:ring-2 focus-visible:ring-orange-500/20 disabled:opacity-50 disabled:cursor-not-allowed ${stateBorderCls} ${className}`}
      >
        <span className={`truncate ${selectedOption ? 'text-white font-medium' : 'text-slate-400'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-orange-400' : 'text-slate-400'
          }`}
        />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              left: coords.left,
              width: coords.width,
              top: coords.top,
              bottom: coords.bottom,
              maxHeight: coords.maxHeight,
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[70] bg-[#0B0F17]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-[0_16px_48px_rgba(0,0,0,0.65)] max-h-60 overflow-y-auto p-1.5 space-y-1"
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={`${opt.value}-${opt.label}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-xs text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-orange-500/15 text-orange-300 border border-orange-500/25 font-semibold'
                      : 'text-slate-200 hover:bg-white/[0.06] border border-transparent'
                  }`}
                >
                  <span className="leading-snug">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-orange-400 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};
