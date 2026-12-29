import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
}

/**
 * Compact mobile-friendly pagination window:
 * Page 1 of 10 -> [1, 2, 3, 'ellipsis', 10]
 * Page 5 of 10 -> [1, 'ellipsis', 4, 5, 6, 'ellipsis', 10]
 */
export function buildSmartPageItems(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 2) return [1, 2, 3, 'ellipsis', total];
  if (current === 3) return [1, 2, 3, 4, 'ellipsis', total];
  if (current >= total - 1) return [1, 'ellipsis', total - 2, total - 1, total];
  if (current === total - 2) return [1, 'ellipsis', total - 3, total - 2, total - 1, total];
  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = 'items',
}) => {
  if (totalItems <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);
  const pageNumbers = buildSmartPageItems(safePage, totalPages);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-white/10">
      <p className="text-xs text-slate-400">
        Showing{' '}
        <strong className="font-mono text-white tabular-nums">
          {startItem}–{endItem}
        </strong>{' '}
        of <strong className="font-mono text-white tabular-nums">{totalItems}</strong> {itemLabel}
      </p>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="Previous page"
            className="min-w-[40px] h-10 px-2.5 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          {pageNumbers.map((item, idx) =>
            item === 'ellipsis' ? (
              <span
                key={`ellipsis-${idx}`}
                className="w-5 sm:w-7 h-10 flex items-center justify-center text-xs text-slate-500 select-none shrink-0"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                aria-current={item === safePage ? 'page' : undefined}
                className={`min-w-[40px] h-10 px-2.5 rounded-xl text-xs font-mono font-bold tabular-nums flex items-center justify-center shrink-0 transition-all cursor-pointer border ${
                  item === safePage
                    ? 'bg-gradient-to-r from-[#EA580C] to-[#DC2626] text-white shadow-lg shadow-orange-600/25 border-transparent'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label="Next page"
            className="min-w-[40px] h-10 px-2.5 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      )}
    </div>
  );
};
