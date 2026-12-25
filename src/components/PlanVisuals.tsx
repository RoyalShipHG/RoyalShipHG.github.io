import React, { useMemo, useState } from 'react';
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react';
import { Member, Project, Task, TaskStatus } from '../types';
import {
  calculateProjectProgress,
  formatDateVN,
  formatShortDateVN,
  formatWeekLabelVN,
  formatWeekRangeVN,
  getTodayISO,
  getWeekDateRange,
  isProjectOverdue,
  isTaskCarriedOverForWeek,
  isTaskOverdue,
  shiftWeekKey,
} from '../utils/formatters';
import { Avatar } from './Avatar';

const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function diffDaysISO(startISO: string, endISO: string): number {
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const s = new Date(sy, sm - 1, sd).getTime();
  const e = new Date(ey, em - 1, ed).getTime();
  return Math.round((e - s) / 86400000);
}

function isValidISODate(val?: string): val is string {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val));
}

function getStatusBarColor(status: TaskStatus): string {
  switch (status) {
    case 'Hoàn thành':
      return 'bg-emerald-600';
    case 'Đang thực hiện':
      return 'bg-blue-600';
    case 'Chờ duyệt':
      return 'bg-amber-500';
    default:
      return 'bg-slate-400';
  }
}

/* -------------------------------------------------------------------------- */
/*                    1. Weekly Day Load Chart (T2 → CN)                      */
/* -------------------------------------------------------------------------- */

interface WeeklyDayLoadChartProps {
  weekKey: string;
  weekTasks: Task[];
  includeOverdueCarried: boolean;
  selectedDayFilter: string | null; // ISO date | 'carried' | null
  onSelectDayFilter: (val: string | null) => void;
}

export const WeeklyDayLoadChart: React.FC<WeeklyDayLoadChartProps> = ({
  weekKey,
  weekTasks,
  includeOverdueCarried,
  selectedDayFilter,
  onSelectDayFilter,
}) => {
  const todayISO = getTodayISO();
  const { startDate } = getWeekDateRange(weekKey);

  const columns = useMemo(() => {
    const dayCols = DAY_LABELS.map((label, idx) => {
      const dateISO = addDaysISO(startDate, idx);
      const list = weekTasks.filter((t) => t.dueDate === dateISO);
      return {
        key: dateISO,
        label,
        subLabel: formatShortDateVN(dateISO).slice(0, 5),
        isToday: dateISO === todayISO,
        isCarried: false,
        total: list.length,
        done: list.filter((t) => t.status === 'Hoàn thành').length,
        inProgress: list.filter((t) => t.status === 'Đang thực hiện').length,
        review: list.filter((t) => t.status === 'Chờ duyệt').length,
        todo: list.filter((t) => t.status === 'Cần làm').length,
        overdue: list.filter((t) => isTaskOverdue(t)).length,
      };
    });

    if (includeOverdueCarried) {
      const carriedList = weekTasks.filter((t) =>
        isTaskCarriedOverForWeek(t, weekKey)
      );
      if (carriedList.length > 0) {
        return [
          {
            key: 'carried',
            label: 'Tồn cũ',
            subLabel: 'Quá hạn',
            isToday: false,
            isCarried: true,
            total: carriedList.length,
            done: 0,
            inProgress: carriedList.filter((t) => t.status === 'Đang thực hiện')
              .length,
            review: carriedList.filter((t) => t.status === 'Chờ duyệt').length,
            todo: carriedList.filter((t) => t.status === 'Cần làm').length,
            overdue: carriedList.length,
          },
          ...dayCols,
        ];
      }
    }
    return dayCols;
  }, [startDate, weekTasks, includeOverdueCarried, weekKey, todayISO]);

  const maxCount = Math.max(1, ...columns.map((c) => c.total));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Phân bổ hạn chót theo ngày (T2 → CN)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {formatWeekLabelVN(weekKey)} ({formatWeekRangeVN(weekKey)})
            {includeOverdueCarried ? ' · gồm tồn cũ' : ''} · bấm ngày để lọc
          </p>
        </div>
        {selectedDayFilter && (
          <button
            type="button"
            onClick={() => onSelectDayFilter(null)}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            Bỏ lọc ngày
          </button>
        )}
      </div>

      <div className="mt-4 flex items-end justify-between gap-1 sm:gap-2 h-36">
        {columns.map((col) => {
          const isSelected = selectedDayFilter === col.key;
          const heightPct = col.total > 0 ? Math.max(14, (col.total / maxCount) * 100) : 0;

          return (
            <button
              key={col.key}
              type="button"
              onClick={() =>
                onSelectDayFilter(isSelected ? null : col.key)
              }
              title={`${col.label} (${col.subLabel}): ${col.total} việc${
                col.overdue > 0 ? ` · ${col.overdue} quá hạn` : ''
              }`}
              className={`group flex h-full flex-1 flex-col items-center justify-end gap-1.5 rounded-lg px-1 py-1.5 transition-colors ${
                isSelected
                  ? 'bg-blue-50 ring-1 ring-blue-300'
                  : col.isToday
                  ? 'bg-slate-50'
                  : 'hover:bg-slate-50'
              }`}
            >
              <span
                className={`font-mono text-[11px] font-semibold tabular-nums leading-none ${
                  col.overdue > 0
                    ? 'text-rose-700'
                    : col.total > 0
                    ? 'text-slate-700'
                    : 'text-slate-300'
                }`}
              >
                {col.total}
              </span>

              <div className="flex h-20 w-full max-w-[34px] items-end justify-center rounded-md bg-slate-100/80 p-0.5">
                {col.total > 0 && (
                  <div
                    className="flex w-full flex-col-reverse overflow-hidden rounded-xs transition-all duration-200"
                    style={{ height: `${heightPct}%` }}
                  >
                    {col.isCarried ? (
                      <div className="h-full w-full bg-rose-500" />
                    ) : (
                      <>
                        {col.done > 0 && (
                          <div
                            className="w-full bg-emerald-600"
                            style={{ height: `${(col.done / col.total) * 100}%` }}
                          />
                        )}
                        {col.inProgress > 0 && (
                          <div
                            className="w-full bg-blue-600"
                            style={{
                              height: `${(col.inProgress / col.total) * 100}%`,
                            }}
                          />
                        )}
                        {col.review > 0 && (
                          <div
                            className="w-full bg-amber-500"
                            style={{
                              height: `${(col.review / col.total) * 100}%`,
                            }}
                          />
                        )}
                        {col.todo > 0 && (
                          <div
                            className="w-full bg-slate-400"
                            style={{ height: `${(col.todo / col.total) * 100}%` }}
                          />
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="text-center leading-tight">
                <div
                  className={`text-[11px] font-semibold ${
                    col.isCarried
                      ? 'text-rose-700'
                      : col.isToday || isSelected
                      ? 'text-blue-700'
                      : 'text-slate-700'
                  }`}
                >
                  {col.label}
                </div>
                <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                  {col.subLabel}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-xs bg-emerald-600" />
          Hoàn thành
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-xs bg-blue-600" />
          Đang làm
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-xs bg-amber-500" />
          Chờ duyệt
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-xs bg-slate-400" />
          Cần làm
        </span>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                   2. Weekly Project Load Horizontal Bars                   */
/* -------------------------------------------------------------------------- */

interface ProjectWeekLoadBarsProps {
  weekKey: string;
  includeOverdueCarried?: boolean;
  projects: Project[];
  weekTasks: Task[];
  selectedProjectId: string;
  onSelectProject: (projectId: string) => void;
}

export const ProjectWeekLoadBars: React.FC<ProjectWeekLoadBarsProps> = ({
  weekKey,
  includeOverdueCarried = false,
  projects,
  weekTasks,
  selectedProjectId,
  onSelectProject,
}) => {
  const rows = useMemo(() => {
    const list = projects
      .map((project) => {
        const assigned = weekTasks.filter((t) => t.projectId === project.id);
        return {
          project,
          total: assigned.length,
          done: assigned.filter((t) => t.status === 'Hoàn thành').length,
          inProgress: assigned.filter((t) => t.status === 'Đang thực hiện').length,
          review: assigned.filter((t) => t.status === 'Chờ duyệt').length,
          todo: assigned.filter((t) => t.status === 'Cần làm').length,
          overdue: assigned.filter((t) => isTaskOverdue(t)).length,
        };
      })
      .filter((r) => r.total > 0)
      .sort((a, b) => b.overdue - a.overdue || b.total - a.total);
    return list;
  }, [projects, weekTasks]);

  const maxTotal = Math.max(1, ...rows.map((r) => r.total));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Khối lượng tuần theo dự án
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {formatWeekLabelVN(weekKey)} ({formatWeekRangeVN(weekKey)})
            {includeOverdueCarried ? ' · gồm tồn cũ' : ''} · bấm dự án để lọc
          </p>
        </div>
        {selectedProjectId !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectProject('all')}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            Xem tất cả
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-400">
          Chưa có dự án nào có đầu việc trong tuần này.
        </div>
      ) : (
        <div className="mt-3 space-y-2.5 flex-1">
          {rows.slice(0, 6).map((row) => {
            const isSelected = selectedProjectId === row.project.id;
            const barWidthPct = (row.total / maxTotal) * 100;

            return (
              <button
                key={row.project.id}
                type="button"
                onClick={() =>
                  onSelectProject(isSelected ? 'all' : row.project.id)
                }
                className={`group block w-full rounded-lg px-2.5 py-2 text-left transition-colors ${
                  isSelected
                    ? 'bg-blue-50 ring-1 ring-blue-200'
                    : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                  <span className="truncate font-medium text-slate-900 group-hover:text-blue-700">
                    {row.project.code && (
                      <span className="mr-1.5 font-mono text-[11px] font-semibold text-blue-700">
                        {row.project.code}
                      </span>
                    )}
                    {row.project.name}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                    <strong className="font-semibold text-slate-900">
                      {row.total}
                    </strong>{' '}
                    việc
                    {row.overdue > 0 && (
                      <span className="ml-1 font-semibold text-rose-700">
                        · {row.overdue} trễ
                      </span>
                    )}
                  </span>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="flex h-full overflow-hidden rounded-full transition-all duration-200"
                    style={{ width: `${Math.max(6, barWidthPct)}%` }}
                  >
                    {row.done > 0 && (
                      <div
                        className="h-full bg-emerald-600"
                        style={{ width: `${(row.done / row.total) * 100}%` }}
                      />
                    )}
                    {row.inProgress > 0 && (
                      <div
                        className="h-full bg-blue-600"
                        style={{
                          width: `${(row.inProgress / row.total) * 100}%`,
                        }}
                      />
                    )}
                    {row.review > 0 && (
                      <div
                        className="h-full bg-amber-500"
                        style={{ width: `${(row.review / row.total) * 100}%` }}
                      />
                    )}
                    {row.todo > 0 && (
                      <div
                        className="h-full bg-slate-400"
                        style={{ width: `${(row.todo / row.total) * 100}%` }}
                      />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
          {rows.length > 6 && (
            <p className="px-2.5 text-[11px] text-slate-400">
              Và {rows.length - 6} dự án khác có việc trong tuần này.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                     3. Compact Interactive Gantt Chart                     */
/* -------------------------------------------------------------------------- */

interface WeeklyGanttChartProps {
  baseWeekKey: string;
  projects: Project[];
  tasks: Task[];
  members: Member[];
  onOpenProject: (projectId: string) => void;
  onEditTask: (task: Task) => void;
}

export const WeeklyGanttChart: React.FC<WeeklyGanttChartProps> = ({
  baseWeekKey,
  projects,
  tasks,
  members,
  onOpenProject,
  onEditTask,
}) => {
  const [mode, setMode] = useState<'projects' | 'tasks'>('projects');
  const [weekOffset, setWeekOffset] = useState(0);
  const [spanWeeks, setSpanWeeks] = useState<4 | 8>(8);
  const todayISO = getTodayISO();

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [projects]);

  const startWeekKey = useMemo(
    () => shiftWeekKey(baseWeekKey, weekOffset - 1),
    [baseWeekKey, weekOffset]
  );

  const windowStart = getWeekDateRange(startWeekKey).startDate;
  const totalDays = spanWeeks * 7;
  const windowEnd = addDaysISO(windowStart, totalDays - 1);

  const weekHeaders = useMemo(() => {
    return Array.from({ length: spanWeeks }, (_, idx) => {
      const wkKey = shiftWeekKey(startWeekKey, idx);
      const { startDate, weekNumber } = getWeekDateRange(wkKey);
      return {
        key: wkKey,
        label: `Tuần ${weekNumber}`,
        dateLabel: formatShortDateVN(startDate).slice(0, 5),
        isSelectedWeek: wkKey === baseWeekKey,
      };
    });
  }, [startWeekKey, spanWeeks, baseWeekKey]);

  const todayOffsetDays = diffDaysISO(windowStart, todayISO);
  const showTodayLine = todayOffsetDays >= 0 && todayOffsetDays < totalDays;
  const todayLeftPct = ((todayOffsetDays + 0.5) / totalDays) * 100;

  const projectRows = useMemo(() => {
    return projects
      .map((project) => {
        const start = isValidISODate(project.startDate)
          ? project.startDate
          : project.endDate;
        const end = isValidISODate(project.endDate)
          ? project.endDate
          : project.startDate;
        if (!isValidISODate(start) || !isValidISODate(end)) return null;
        const normalizedStart = start <= end ? start : end;
        const normalizedEnd = start <= end ? end : start;

        // Show projects overlapping window (or any project if none overlap)
        const overlaps =
          normalizedEnd >= windowStart && normalizedStart <= windowEnd;
        const { percentage, completed, total } = calculateProjectProgress(
          project.id,
          tasks
        );
        const overdue = isProjectOverdue(project, tasks);

        const rawStart = diffDaysISO(windowStart, normalizedStart);
        const rawEnd = diffDaysISO(windowStart, normalizedEnd);
        const clippedStart = Math.max(0, rawStart);
        const clippedEnd = Math.min(totalDays - 1, rawEnd);
        const duration = Math.max(1, clippedEnd - clippedStart + 1);

        return {
          project,
          overlaps,
          startDate: normalizedStart,
          endDate: normalizedEnd,
          leftPct: (clippedStart / totalDays) * 100,
          widthPct: (duration / totalDays) * 100,
          clippedLeft: rawStart < 0,
          clippedRight: rawEnd >= totalDays,
          percentage,
          completed,
          total,
          overdue,
        };
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r && r.overlaps))
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [projects, tasks, windowStart, windowEnd, totalDays]);

  const taskRows = useMemo(() => {
    return tasks
      .filter((t) => isValidISODate(t.dueDate))
      .map((task) => {
        const due = task.dueDate;
        const createdISO =
          task.createdAt && /^\d{4}-\d{2}-\d{2}/.test(task.createdAt)
            ? task.createdAt.slice(0, 10)
            : '';
        // Estimate bar span cleanly: max 10 days before due date or createdAt (whichever closer), minimum 2 days visible
        let barStart = addDaysISO(due, -4);
        if (createdISO && createdISO <= due) {
          const daysAgo = diffDaysISO(createdISO, due);
          barStart = daysAgo > 14 ? addDaysISO(due, -14) : createdISO;
        }
        const overlaps = due >= windowStart && barStart <= windowEnd;
        const rawStart = diffDaysISO(windowStart, barStart);
        const rawEnd = diffDaysISO(windowStart, due);
        const clippedStart = Math.max(0, rawStart);
        const clippedEnd = Math.min(totalDays - 1, rawEnd);
        const duration = Math.max(1, clippedEnd - clippedStart + 1);

        return {
          task,
          overlaps,
          due,
          leftPct: (clippedStart / totalDays) * 100,
          widthPct: Math.max(3, (duration / totalDays) * 100),
          overdue: isTaskOverdue(task),
          assignee: memberMap.get(task.assigneeId),
          project: projectMap.get(task.projectId),
        };
      })
      .filter((r) => r.overlaps)
      .sort((a, b) => a.due.localeCompare(b.due))
      .slice(0, 18);
  }, [tasks, windowStart, windowEnd, totalDays, memberMap, projectMap]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CalendarRange className="h-4 w-4 text-blue-600 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900">
              Sơ đồ Gantt tiến độ ({formatDateVN(windowStart)} –{' '}
              {formatDateVN(windowEnd)})
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {mode === 'projects' ? 'Theo dự án' : 'Theo công việc'} · Tuần đang chọn: {formatWeekLabelVN(baseWeekKey)} ({formatWeekRangeVN(baseWeekKey)}) · Hôm nay: {formatDateVN(todayISO)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Toggle */}
          <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setMode('projects')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'projects'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo dự án
            </button>
            <button
              type="button"
              onClick={() => setMode('tasks')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'tasks'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo công việc
            </button>
          </div>

          {/* Span Toggle */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setSpanWeeks(4)}
              className={`rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                spanWeeks === 4
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              4 tuần
            </button>
            <button
              type="button"
              onClick={() => setSpanWeeks(8)}
              className={`rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                spanWeeks === 8
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              8 tuần
            </button>
          </div>

          {/* Shift Time Buttons */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setWeekOffset((v) => v - 2)}
              className="p-1.5 text-slate-600 hover:bg-slate-50 rounded-l-lg"
              aria-label="Lùi 2 tuần"
              title="Lùi 2 tuần"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className="border-x border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Về tuần chọn
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((v) => v + 2)}
              className="p-1.5 text-slate-600 hover:bg-slate-50 rounded-r-lg"
              aria-label="Tới 2 tuần"
              title="Tới 2 tuần"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Scroll Hint */}
      <div className="px-4 py-1.5 bg-slate-50 border-b border-slate-100 text-[11px] text-slate-500 md:hidden">
        Vuốt ngang bên dưới để xem tiến độ các tuần →
      </div>

      {/* Scrollable Timeline Canvas */}
      <div className="overflow-x-auto">
        <div className="min-w-[780px]">
          {/* Timeline Header Row */}
          <div className="flex border-b border-slate-200 bg-slate-50/70 text-xs">
            <div className="w-[240px] shrink-0 px-5 py-2.5 font-semibold text-slate-600 border-r border-slate-200">
              {mode === 'projects' ? 'Dự án / Tàu' : 'Công việc & Phụ trách'}
            </div>
            <div className="relative flex-1 grid" style={{ gridTemplateColumns: `repeat(${spanWeeks}, minmax(0, 1fr))` }}>
              {weekHeaders.map((wh) => (
                <div
                  key={wh.key}
                  className={`border-r border-slate-200/80 last:border-r-0 px-2 py-2 text-center ${
                    wh.isSelectedWeek ? 'bg-blue-50/70' : ''
                  }`}
                >
                  <div
                    className={`font-semibold ${
                      wh.isSelectedWeek ? 'text-blue-700' : 'text-slate-700'
                    }`}
                  >
                    {wh.label}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {wh.dateLabel}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Rows */}
          {mode === 'projects' ? (
            projectRows.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                Không có dự án nào nằm trong khoảng thời gian này. Bấm lùi/tới hoặc mở rộng lên 8 tuần để xem.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {projectRows.map((row) => (
                  <div
                    key={row.project.id}
                    onClick={() => onOpenProject(row.project.id)}
                    className="group flex cursor-pointer hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="w-[240px] shrink-0 border-r border-slate-200 px-5 py-3 flex flex-col justify-center min-w-0">
                      <span className="truncate text-xs font-semibold text-slate-900 group-hover:text-blue-700">
                        {row.project.code && (
                          <span className="mr-1 font-mono text-[11px] text-blue-700">
                            {row.project.code}
                          </span>
                        )}
                        {row.project.name}
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                        {formatShortDateVN(row.startDate)} –{' '}
                        {formatShortDateVN(row.endDate)} · {row.percentage}%
                      </span>
                    </div>

                    <div className="relative flex-1 py-3">
                      {/* Grid background lines */}
                      <div
                        className="pointer-events-none absolute inset-0 grid"
                        style={{
                          gridTemplateColumns: `repeat(${spanWeeks}, minmax(0, 1fr))`,
                        }}
                      >
                        {weekHeaders.map((wh) => (
                          <div
                            key={wh.key}
                            className={`border-r border-slate-100 last:border-r-0 ${
                              wh.isSelectedWeek ? 'bg-blue-50/25' : ''
                            }`}
                          />
                        ))}
                      </div>

                      {/* Today line */}
                      {showTodayLine && (
                        <div
                          className="pointer-events-none absolute inset-y-0 w-px border-l border-dashed border-rose-500/80 z-10"
                          style={{ left: `${todayLeftPct}%` }}
                        />
                      )}

                      {/* Project Gantt Bar */}
                      <div
                        className={`relative h-6 overflow-hidden border transition-all ${
                          row.overdue
                            ? 'bg-rose-100 border-rose-300'
                            : row.percentage === 100
                            ? 'bg-emerald-100 border-emerald-300'
                            : 'bg-blue-100 border-blue-300'
                        } ${row.clippedLeft ? 'rounded-l-none' : 'rounded-l-md'} ${
                          row.clippedRight ? 'rounded-r-none' : 'rounded-r-md'
                        }`}
                        style={{
                          marginLeft: `${Math.min(row.leftPct, 96)}%`,
                          width: `${Math.min(
                            100 - Math.min(row.leftPct, 96),
                            Math.max(4, row.widthPct)
                          )}%`,
                        }}
                        title={`${row.project.name}: ${row.completed}/${row.total} việc (${row.percentage}%)`}
                      >
                        <div
                          className={`h-full ${
                            row.overdue
                              ? 'bg-rose-500/80'
                              : row.percentage === 100
                              ? 'bg-emerald-600'
                              : 'bg-blue-600'
                          }`}
                          style={{ width: `${row.percentage}%` }}
                        />
                        <span className="absolute inset-0 flex items-center px-2 text-[10.5px] font-semibold tabular-nums text-slate-900 truncate">
                          <span
                            className={
                              row.percentage >= 45
                                ? 'text-white drop-shadow-2xs'
                                : 'text-slate-900'
                            }
                          >
                            {row.completed}/{row.total} ({row.percentage}%)
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : taskRows.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-slate-500">
              Không có công việc nào có hạn chót trong khoảng thời gian này.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {taskRows.map((row) => (
                <div
                  key={row.task.id}
                  onClick={() => onEditTask(row.task)}
                  className="group flex cursor-pointer hover:bg-slate-50/70 transition-colors"
                >
                  <div className="w-[240px] shrink-0 border-r border-slate-200 px-5 py-2.5 flex flex-col justify-center min-w-0">
                    <span className="truncate text-xs font-medium text-slate-900 group-hover:text-blue-700">
                      {row.task.taskCode && (
                        <span className="mr-1 font-mono text-[10.5px] font-semibold text-blue-700">
                          {row.task.taskCode}
                        </span>
                      )}
                      {row.task.title}
                    </span>
                    <span className="mt-0.5 truncate text-[11px] text-slate-500">
                      {row.assignee?.name || 'Chưa giao'} · {row.project?.code || row.project?.name || '—'}
                    </span>
                  </div>

                  <div className="relative flex-1 py-2.5 flex items-center">
                    <div
                      className="pointer-events-none absolute inset-0 grid"
                      style={{
                        gridTemplateColumns: `repeat(${spanWeeks}, minmax(0, 1fr))`,
                      }}
                    >
                      {weekHeaders.map((wh) => (
                        <div
                          key={wh.key}
                          className={`border-r border-slate-100 last:border-r-0 ${
                            wh.isSelectedWeek ? 'bg-blue-50/25' : ''
                          }`}
                        />
                      ))}
                    </div>

                    {showTodayLine && (
                      <div
                        className="pointer-events-none absolute inset-y-0 w-px border-l border-dashed border-rose-500/80 z-10"
                        style={{ left: `${todayLeftPct}%` }}
                      />
                    )}

                    <div
                      className={`relative h-5 rounded-md px-2 flex items-center text-[10px] font-semibold text-white whitespace-nowrap overflow-hidden ${
                        row.overdue
                          ? 'bg-rose-600'
                          : getStatusBarColor(row.task.status)
                      }`}
                      style={{
                        marginLeft: `${Math.min(row.leftPct, 96)}%`,
                        width: `${Math.min(
                          100 - Math.min(row.leftPct, 96),
                          Math.max(4, row.widthPct)
                        )}%`,
                      }}
                      title={`${row.task.title} — Hạn ${formatDateVN(row.due)} (${row.task.status})`}
                    >
                      <span className="truncate font-mono tabular-nums">
                        {formatShortDateVN(row.due).slice(0, 5)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-2.5 text-[11px] text-slate-500">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
            Đang thực hiện
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
            Chờ duyệt
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
            Hoàn thành
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" />
            Quá hạn
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-px border-l border-dashed border-rose-500" />
            Hôm nay ({formatShortDateVN(todayISO).slice(0, 5)})
          </span>
        </div>
        {mode === 'tasks' && taskRows.length === 18 && (
          <span className="text-slate-400">Hiển thị tối đa 18 việc gần nhất</span>
        )}
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/*          4. Member Workload Comparison Bars (Kế hoạch cá nhân)             */
/* -------------------------------------------------------------------------- */

export interface MemberPlanRowSummary {
  member: Member;
  updated: boolean;
  isMe: boolean;
  total: number;
  todo: number;
  inProgress: number;
  review: number;
  done: number;
  overdue: number;
}

interface MemberWorkloadComparisonProps {
  weekKey: string;
  rows: MemberPlanRowSummary[];
  updatedCount: number;
  totalMembers: number;
  selectedMemberId: string | null;
  onSelectMember: (memberId: string) => void;
}

export const MemberWorkloadComparison: React.FC<
  MemberWorkloadComparisonProps
> = ({
  weekKey,
  rows,
  updatedCount,
  totalMembers,
  selectedMemberId,
  onSelectMember,
}) => {
  const maxLoad = Math.max(1, ...rows.map((r) => r.total));
  const submitPct =
    totalMembers > 0 ? Math.round((updatedCount / totalMembers) * 100) : 0;
  const weekPeriodText = `${formatWeekLabelVN(weekKey)} (${formatWeekRangeVN(weekKey)})`;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Submission Progress Card */}
      <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Tiến độ nộp kế hoạch tuần
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {weekPeriodText} · {totalMembers} nhân sự
          </p>

          <div className="mt-5 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {updatedCount}/{totalMembers}
            </span>
            <span
              className={`text-sm font-semibold tabular-nums ${
                submitPct === 100 ? 'text-emerald-700' : 'text-blue-700'
              }`}
            >
              ({submitPct}%)
            </span>
          </div>

          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                submitPct === 100 ? 'bg-emerald-600' : 'bg-blue-600'
              }`}
              style={{ width: `${submitPct}%` }}
            />
          </div>
        </div>

        <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
          {totalMembers - updatedCount > 0 ? (
            <>
              Còn{' '}
              <strong className="font-semibold text-amber-700">
                {totalMembers - updatedCount}
              </strong>{' '}
              thành viên chưa cập nhật ghi chú tuần.
            </>
          ) : (
            <span className="font-medium text-emerald-700">
              Toàn bộ thành viên đã nộp kế hoạch tuần.
            </span>
          )}
        </p>
      </div>

      {/* Workload Bar Chart Comparison */}
      <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              So sánh tải công việc trong tuần
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {weekPeriodText} · bấm tên nhân sự để mở chi tiết
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-emerald-600" />
              Xong
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-blue-600" />
              Đang làm
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-amber-500" />
              Chờ duyệt
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-slate-400" />
              Cần làm
            </span>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Chưa có dữ liệu thành viên để so sánh.
          </div>
        ) : (
          <div className="mt-3 space-y-2 max-h-56 overflow-y-auto pr-1">
            {rows.map((row) => {
              const isSelected = selectedMemberId === row.member.id;
              const widthPct = row.total > 0 ? (row.total / maxLoad) * 100 : 0;

              return (
                <button
                  key={row.member.id}
                  type="button"
                  onClick={() => onSelectMember(row.member.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-blue-50 ring-1 ring-blue-200'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex w-28 sm:w-44 shrink-0 items-center gap-2 min-w-0">
                    <Avatar
                      name={row.member.name}
                      color={row.member.color}
                      size="xs"
                    />
                    <span className="truncate text-xs font-medium text-slate-800">
                      {row.member.name}
                    </span>
                  </div>

                  <div className="flex-1 h-3 rounded-full bg-slate-100 overflow-hidden">
                    {row.total > 0 && (
                      <div
                        className="flex h-full overflow-hidden rounded-full transition-all duration-200"
                        style={{ width: `${Math.max(4, widthPct)}%` }}
                      >
                        {row.done > 0 && (
                          <div
                            className="h-full bg-emerald-600"
                            style={{ width: `${(row.done / row.total) * 100}%` }}
                          />
                        )}
                        {row.inProgress > 0 && (
                          <div
                            className="h-full bg-blue-600"
                            style={{
                              width: `${(row.inProgress / row.total) * 100}%`,
                            }}
                          />
                        )}
                        {row.review > 0 && (
                          <div
                            className="h-full bg-amber-500"
                            style={{
                              width: `${(row.review / row.total) * 100}%`,
                            }}
                          />
                        )}
                        {row.todo > 0 && (
                          <div
                            className="h-full bg-slate-400"
                            style={{ width: `${(row.todo / row.total) * 100}%` }}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <span className="w-16 sm:w-24 shrink-0 text-right font-mono text-[11px] tabular-nums text-slate-600">
                    <strong className="font-semibold text-slate-900">
                      {row.total}
                    </strong>{' '}
                    việc
                    {row.overdue > 0 && (
                      <span className="ml-1 font-semibold text-rose-700">
                        · {row.overdue}!
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*          5. Mini T2 → CN Deadline Strip (Chi tiết từng nhân sự)            */
/* -------------------------------------------------------------------------- */

interface MemberWeekMiniStripProps {
  weekKey: string;
  memberName?: string;
  tasks: Task[];
  onEditTask: (task: Task) => void;
}

export const MemberWeekMiniStrip: React.FC<MemberWeekMiniStripProps> = ({
  weekKey,
  memberName,
  tasks,
  onEditTask,
}) => {
  const todayISO = getTodayISO();
  const { startDate } = getWeekDateRange(weekKey);

  const carried = useMemo(
    () => tasks.filter((t) => isTaskCarriedOverForWeek(t, weekKey)),
    [tasks, weekKey]
  );

  const days = useMemo(() => {
    return DAY_LABELS.map((label, idx) => {
      const dateISO = addDaysISO(startDate, idx);
      return {
        label,
        dateISO,
        short: formatShortDateVN(dateISO).slice(0, 5),
        isToday: dateISO === todayISO,
        items: tasks.filter((t) => t.dueDate === dateISO),
      };
    });
  }, [startDate, tasks, todayISO]);

  return (
    <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/40">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-semibold text-slate-700 tabular-nums">
          Lịch hạn chót{memberName ? ` — ${memberName}` : ''} · {formatWeekLabelVN(weekKey)} ({formatWeekRangeVN(weekKey)})
        </span>
        {carried.length > 0 && (
          <span className="text-xs font-medium text-rose-700 tabular-nums">
            {carried.length} việc tồn quá hạn từ tuần trước
          </span>
        )}
      </div>

      <div className="flex overflow-x-auto gap-2 pb-1.5 snap-x snap-mandatory sm:grid sm:grid-cols-4 lg:grid-cols-7 sm:overflow-visible sm:pb-0">
        {days.map((day) => (
          <div
            key={day.dateISO}
            className={`min-w-[140px] shrink-0 snap-start sm:min-w-0 sm:shrink rounded-lg border p-2 min-h-[76px] ${
              day.isToday
                ? 'border-blue-300 bg-blue-50/50'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span
                className={`font-semibold ${
                  day.isToday ? 'text-blue-700' : 'text-slate-700'
                }`}
              >
                {day.label}
              </span>
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                {day.short}
              </span>
            </div>

            {day.items.length === 0 ? (
              <div className="text-[10.5px] text-slate-300">—</div>
            ) : (
              <div className="space-y-1">
                {day.items.slice(0, 3).map((t) => {
                  const overdue = isTaskOverdue(t);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onEditTask(t)}
                      className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[10.5px] font-medium text-white transition-opacity hover:opacity-85 ${
                        overdue ? 'bg-rose-600' : getStatusBarColor(t.status)
                      }`}
                      title={`${t.title} (${t.status})`}
                    >
                      {t.taskCode || t.title}
                    </button>
                  );
                })}
                {day.items.length > 3 && (
                  <div className="text-[10px] font-medium text-slate-500 tabular-nums">
                    +{day.items.length - 3} việc khác
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
