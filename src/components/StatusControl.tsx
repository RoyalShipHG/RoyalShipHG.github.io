import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
} from 'lucide-react';
import { Priority, TaskStatus } from '../types';
import { TASK_STATUSES } from '../utils/formatters';

export const STATUS_CONFIG: Record<
  TaskStatus,
  {
    textClass: string;
    surfaceClass: string;
    barClass: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  'Cần làm': {
    textClass: 'text-slate-700',
    surfaceClass: 'bg-slate-100 text-slate-700 border-slate-200',
    barClass: 'bg-slate-400',
    icon: Circle,
  },
  'Đang thực hiện': {
    textClass: 'text-blue-700',
    surfaceClass: 'bg-blue-50 text-blue-700 border-blue-200',
    barClass: 'bg-blue-600',
    icon: Clock,
  },
  'Chờ duyệt': {
    textClass: 'text-amber-700',
    surfaceClass: 'bg-amber-50 text-amber-800 border-amber-200',
    barClass: 'bg-amber-500',
    icon: Eye,
  },
  'Hoàn thành': {
    textClass: 'text-emerald-700',
    surfaceClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    barClass: 'bg-emerald-600',
    icon: CheckCircle2,
  },
};

export const PRIORITY_CONFIG: Record<
  Priority,
  {
    textClass: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  Cao: {
    textClass: 'text-rose-700 font-medium',
    icon: ArrowUp,
  },
  'Trung bình': {
    textClass: 'text-amber-700 font-medium',
    icon: ArrowRight,
  },
  Thấp: {
    textClass: 'text-slate-600',
    icon: ArrowDown,
  },
};

export const StatusLabel: React.FC<{ status: TaskStatus }> = ({ status }) => {
  const cfg = STATUS_CONFIG[status];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.textClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
};

export const PriorityLabel: React.FC<{ priority: Priority }> = ({ priority }) => {
  const cfg = PRIORITY_CONFIG[priority];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-xs whitespace-nowrap ${cfg.textClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{priority}</span>
    </span>
  );
};

export const OverdueTag: React.FC<{ label?: string }> = ({ label = 'Quá hạn' }) => (
  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 whitespace-nowrap">
    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
    <span>{label}</span>
  </span>
);

interface InlineStatusSelectProps {
  value: TaskStatus;
  onChange: (status: TaskStatus) => void;
  ariaLabel?: string;
  disabled?: boolean;
}

export const InlineStatusSelect: React.FC<InlineStatusSelectProps> = ({
  value,
  onChange,
  ariaLabel = 'Đổi trạng thái công việc',
  disabled = false,
}) => {
  const cfg = STATUS_CONFIG[value];
  const Icon = cfg.icon;

  if (disabled) {
    return <StatusLabel status={value} />;
  }

  return (
    <div className="relative inline-flex items-center">
      <Icon className={`pointer-events-none absolute left-2 h-3.5 w-3.5 ${cfg.textClass}`} />
      <select
        value={value}
        aria-label={ariaLabel}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onChange(e.target.value as TaskStatus)}
        className={`h-7 cursor-pointer rounded-md border pl-7 pr-6 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${cfg.surfaceClass}`}
      >
        {TASK_STATUSES.map((st) => (
          <option key={st} value={st} className="bg-white text-slate-900">
            {st}
          </option>
        ))}
      </select>
    </div>
  );
};
