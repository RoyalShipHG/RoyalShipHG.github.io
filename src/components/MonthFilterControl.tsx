import React from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatMonthVN,
  getCurrentMonthISO,
  shiftMonthISO,
} from '../utils/formatters';

interface MonthFilterControlProps {
  value: string; // 'YYYY-MM' or 'all'
  onChange: (nextMonth: string) => void;
  compact?: boolean;
}

export const MonthFilterControl: React.FC<MonthFilterControlProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const currentMonth = getCurrentMonthISO();
  const isAll = value === 'all';
  const isCurrent = value === currentMonth;
  const heightClass = compact ? 'h-8' : 'h-9';

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {isAll ? (
        <div
          className={`inline-flex ${heightClass} items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700`}
        >
          <Calendar className="h-3.5 w-3.5 text-slate-400" />
          <span>Tất cả các tháng</span>
          <button
            type="button"
            onClick={() => onChange(currentMonth)}
            className="ml-1 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-blue-600 shadow-2xs ring-1 ring-slate-200 hover:bg-blue-50 whitespace-nowrap"
          >
            Lọc {formatMonthVN(currentMonth)}
          </button>
        </div>
      ) : (
        <div
          className={`inline-flex ${heightClass} items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5`}
        >
          <button
            type="button"
            onClick={() => onChange(shiftMonthISO(value, -1))}
            className="inline-flex h-full items-center justify-center rounded-md px-1.5 text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
            title="Tháng trước"
            aria-label="Tháng trước"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <input
            type="month"
            aria-label="Chọn tháng"
            value={value}
            onChange={(e) => {
              if (e.target.value) {
                onChange(e.target.value);
              }
            }}
            className="h-full bg-transparent px-1.5 text-xs font-semibold text-slate-800 focus:outline-none tabular-nums"
          />

          <button
            type="button"
            onClick={() => onChange(shiftMonthISO(value, 1))}
            className="inline-flex h-full items-center justify-center rounded-md px-1.5 text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
            title="Tháng sau"
            aria-label="Tháng sau"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {!isAll && !isCurrent && (
        <button
          type="button"
          onClick={() => onChange(currentMonth)}
          className={`inline-flex ${heightClass} items-center rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors whitespace-nowrap`}
        >
          Tháng này
        </button>
      )}

      {!isAll && (
        <button
          type="button"
          onClick={() => onChange('all')}
          className={`inline-flex ${heightClass} items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap`}
        >
          Tất cả tháng
        </button>
      )}
    </div>
  );
};
