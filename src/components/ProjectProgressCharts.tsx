import React, { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Member, Project, Task } from '../types';
import {
  calculateProjectProgress,
  formatDateVN,
  getTodayISO,
  isProjectOverdue,
} from '../utils/formatters';

export type ProjectHealth =
  | 'completed'
  | 'overdue'
  | 'dueSoon'
  | 'onTrack';

interface HealthConfig {
  label: string;
  color: string;
  textClass: string;
}

const HEALTH_ORDER: ProjectHealth[] = [
  'overdue',
  'dueSoon',
  'onTrack',
  'completed',
];

const HEALTH_CONFIG: Record<ProjectHealth, HealthConfig> = {
  completed: {
    label: 'Hoàn thành',
    color: '#059669', // emerald-600
    textClass: 'text-emerald-700',
  },
  onTrack: {
    label: 'Đang đúng hạn',
    color: '#2563EB', // blue-600
    textClass: 'text-blue-700',
  },
  dueSoon: {
    label: 'Sắp đến hạn',
    color: '#D97706', // amber-600
    textClass: 'text-amber-700',
  },
  overdue: {
    label: 'Quá hạn',
    color: '#E11D48', // rose-600
    textClass: 'text-rose-700',
  },
};

const HEALTH_SORT_RANK: Record<ProjectHealth, number> = {
  overdue: 0,
  dueSoon: 1,
  onTrack: 2,
  completed: 3,
};

function isValidISODate(val?: string): val is string {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val));
}

function diffDaysISO(startISO: string, endISO: string): number {
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const s = new Date(sy, sm - 1, sd).getTime();
  const e = new Date(ey, em - 1, ed).getTime();
  return Math.round((e - s) / 86400000);
}

interface ProjectProgressChartsProps {
  projects: Project[];
  tasks: Task[];
  members: Member[];
  onOpenProject: (projectId: string) => void;
  onOpenProjects: () => void;
}

export const ProjectProgressCharts: React.FC<ProjectProgressChartsProps> = ({
  projects,
  tasks,
  members,
  onOpenProject,
  onOpenProjects,
}) => {
  const todayISO = getTodayISO();
  const [healthFilter, setHealthFilter] = useState<'all' | ProjectHealth>('all');
  const [hoveredHealth, setHoveredHealth] = useState<ProjectHealth | null>(null);
  const [sortMode, setSortMode] = useState<'urgency' | 'progressAsc'>('urgency');

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const projectSummaries = useMemo(() => {
    return projects.map((project) => {
      const assigned = tasks.filter((t) => t.projectId === project.id);
      const { total, completed, percentage } = calculateProjectProgress(
        project.id,
        tasks
      );
      const doneCount = completed;
      const reviewCount = assigned.filter((t) => t.status === 'Chờ duyệt').length;
      const inProgressCount = assigned.filter(
        (t) => t.status === 'Đang thực hiện'
      ).length;
      const todoCount = assigned.filter((t) => t.status === 'Cần làm').length;

      const overdue = isProjectOverdue(project, tasks);
      const isCompleted = total > 0 && percentage === 100;

      const hasValidEnd = isValidISODate(project.endDate);
      const hasValidStart = isValidISODate(project.startDate);
      const daysUntilEnd = hasValidEnd
        ? diffDaysISO(todayISO, project.endDate)
        : null;

      let health: ProjectHealth = 'onTrack';
      if (isCompleted) {
        health = 'completed';
      } else if (overdue) {
        health = 'overdue';
      } else if (daysUntilEnd !== null && daysUntilEnd >= 0 && daysUntilEnd <= 7) {
        health = 'dueSoon';
      }

      // Calculate elapsed schedule % when both start & end are valid
      let elapsedPct: number | null = null;
      if (hasValidStart && hasValidEnd && project.startDate < project.endDate) {
        const totalSpan = diffDaysISO(project.startDate, project.endDate);
        const passed = diffDaysISO(project.startDate, todayISO);
        elapsedPct = Math.max(0, Math.min(100, Math.round((passed / totalSpan) * 100)));
      }

      const behindSchedule =
        !isCompleted && elapsedPct !== null && percentage + 10 < elapsedPct;

      let dueLabel = 'Chưa đặt hạn';
      if (isCompleted) {
        dueLabel = 'Đã xong 100%';
      } else if (daysUntilEnd !== null) {
        if (daysUntilEnd < 0) {
          dueLabel = `Trễ ${Math.abs(daysUntilEnd)} ngày`;
        } else if (daysUntilEnd === 0) {
          dueLabel = 'Hạn hôm nay';
        } else if (daysUntilEnd <= 7) {
          dueLabel = `Còn ${daysUntilEnd} ngày`;
        } else {
          dueLabel = `Hạn ${formatDateVN(project.endDate)}`;
        }
      }

      return {
        project,
        manager: memberMap.get(project.managerId),
        total,
        doneCount,
        reviewCount,
        inProgressCount,
        todoCount,
        percentage,
        health,
        daysUntilEnd,
        elapsedPct,
        behindSchedule,
        dueLabel,
      };
    });
  }, [projects, tasks, memberMap, todayISO]);

  const avgProgress = useMemo(() => {
    if (projectSummaries.length === 0) return 0;
    const sum = projectSummaries.reduce((acc, p) => acc + p.percentage, 0);
    return Math.round(sum / projectSummaries.length);
  }, [projectSummaries]);

  const healthCounts = useMemo(() => {
    const counts: Record<ProjectHealth, number> = {
      overdue: 0,
      dueSoon: 0,
      onTrack: 0,
      completed: 0,
    };
    projectSummaries.forEach((item) => {
      counts[item.health] += 1;
    });
    return counts;
  }, [projectSummaries]);

  const donutSegments = useMemo(() => {
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    const total = projectSummaries.length;
    let offset = 0;

    return HEALTH_ORDER.map((health) => {
      const count = healthCounts[health];
      const ratio = total > 0 ? count / total : 0;
      const pct = total > 0 ? Math.round(ratio * 100) : 0;
      const dashLength = ratio * circumference;
      const segment = {
        health,
        label: HEALTH_CONFIG[health].label,
        color: HEALTH_CONFIG[health].color,
        count,
        pct,
        strokeDasharray: `${dashLength} ${Math.max(0, circumference - dashLength)}`,
        strokeDashoffset: -offset,
      };
      offset += dashLength;
      return segment;
    });
  }, [healthCounts, projectSummaries.length]);

  const visibleBars = useMemo(() => {
    const list =
      healthFilter === 'all'
        ? projectSummaries
        : projectSummaries.filter((p) => p.health === healthFilter);

    return [...list].sort((a, b) => {
      if (sortMode === 'progressAsc') {
        if (a.percentage !== b.percentage) return a.percentage - b.percentage;
        return a.project.name.localeCompare(b.project.name, 'vi');
      }
      const rankDiff = HEALTH_SORT_RANK[a.health] - HEALTH_SORT_RANK[b.health];
      if (rankDiff !== 0) return rankDiff;
      const aEnd = a.project.endDate || '9999-99-99';
      const bEnd = b.project.endDate || '9999-99-99';
      if (aEnd !== bEnd) return aEnd.localeCompare(bEnd);
      return a.percentage - b.percentage;
    });
  }, [projectSummaries, healthFilter, sortMode]);

  const activeHoverSeg = hoveredHealth
    ? donutSegments.find((s) => s.health === hoveredHealth)
    : undefined;

  return (
    <section
      aria-label="Tổng hợp tiến độ dự án"
      className="grid grid-cols-1 gap-5 lg:grid-cols-12"
    >
      {/* Left: Portfolio Health Donut Chart */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
        <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Sức khỏe danh mục dự án
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Toàn bộ {projects.length} dự án · Tính đến {formatDateVN(todayISO)} · bấm để lọc
            </p>
          </div>
          {healthFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setHealthFilter('all')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              Hiện tất cả
            </button>
          )}
        </div>

        <div className="mt-5 flex-1 flex flex-col sm:flex-row items-center gap-6">
          <div className="relative h-40 w-40 shrink-0">
            <svg
              viewBox="0 0 148 148"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label="Biểu đồ tròn sức khỏe danh mục dự án"
            >
              <circle
                cx="74"
                cy="74"
                r="58"
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="18"
              />
              {projectSummaries.length > 0 &&
                donutSegments.map((seg) => {
                  if (seg.count === 0) return null;
                  const isActive =
                    healthFilter === seg.health || hoveredHealth === seg.health;
                  const isDimmed =
                    (healthFilter !== 'all' && healthFilter !== seg.health) ||
                    (hoveredHealth !== null && hoveredHealth !== seg.health);

                  return (
                    <circle
                      key={seg.health}
                      cx="74"
                      cy="74"
                      r="58"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isActive ? 21 : 18}
                      strokeDasharray={seg.strokeDasharray}
                      strokeDashoffset={seg.strokeDashoffset}
                      opacity={isDimmed ? 0.35 : 1}
                      className="cursor-pointer transition-all duration-200"
                      onMouseEnter={() => setHoveredHealth(seg.health)}
                      onMouseLeave={() => setHoveredHealth(null)}
                      onClick={() =>
                        setHealthFilter((prev) =>
                          prev === seg.health ? 'all' : seg.health
                        )
                      }
                    />
                  );
                })}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
              <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums leading-none">
                {activeHoverSeg ? activeHoverSeg.count : `${avgProgress}%`}
              </span>
              <span className="mt-1 text-[11px] font-medium text-slate-500 leading-tight">
                {activeHoverSeg
                  ? `${activeHoverSeg.label}`
                  : `TB ${projectSummaries.length} dự án`}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-1.5">
            {donutSegments.map((seg) => {
              const isSelected = healthFilter === seg.health;
              return (
                <button
                  key={seg.health}
                  type="button"
                  onMouseEnter={() => setHoveredHealth(seg.health)}
                  onMouseLeave={() => setHoveredHealth(null)}
                  onClick={() =>
                    setHealthFilter((prev) =>
                      prev === seg.health ? 'all' : seg.health
                    )
                  }
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-slate-100 font-semibold text-slate-900'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 shrink-0">
                    <strong className="font-semibold text-slate-900">
                      {seg.count}
                    </strong>{' '}
                    ({seg.pct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: 0% → 100% Horizontal Progress Comparison Bar Chart */}
      <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tổng hợp tiến độ dự án (%)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Tính đến {formatDateVN(todayISO)} · Trung bình {avgProgress}% · so với thời gian đã qua
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setSortMode('urgency')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  sortMode === 'urgency'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ưu tiên khẩn
              </button>
              <button
                type="button"
                onClick={() => setSortMode('progressAsc')}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  sortMode === 'progressAsc'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Theo % thấp
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenProjects}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <span>Tất cả</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {projectSummaries.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-500">
            Chưa có dự án nào để hiển thị biểu đồ tiến độ.
          </div>
        ) : visibleBars.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-10 text-xs text-slate-500 gap-2">
            <span>Không có dự án nào thuộc nhóm "{HEALTH_CONFIG[healthFilter as ProjectHealth].label}".</span>
            <button
              type="button"
              onClick={() => setHealthFilter('all')}
              className="font-medium text-blue-600 hover:text-blue-700"
            >
              Xem toàn bộ dự án
            </button>
          </div>
        ) : (
          <div className="mt-3 flex-1 flex flex-col">
            {/* Axis Header */}
            <div className="flex items-end text-[10px] font-mono text-slate-400 tabular-nums mb-1.5 pr-1">
              <div className="flex-1 relative h-4">
                {[0, 25, 50, 75, 100].map((tick) => (
                  <span
                    key={tick}
                    className={`absolute bottom-0 ${
                      tick === 0
                        ? 'left-0'
                        : tick === 100
                        ? 'right-0'
                        : '-translate-x-1/2'
                    }`}
                    style={tick > 0 && tick < 100 ? { left: `${tick}%` } : undefined}
                  >
                    {tick}%
                  </span>
                ))}
              </div>
              <span className="w-[82px] shrink-0 text-right font-sans text-[10px] text-slate-400">
                Xong / Tổng
              </span>
            </div>

            {/* Project Bar Rows */}
            <div className="relative space-y-2.5 max-h-[300px] overflow-y-auto pr-1 pt-0.5 pb-1">
              {visibleBars.map((item) => {
                const total = item.total;
                const donePct = total > 0 ? (item.doneCount / total) * 100 : 0;
                const reviewPct = total > 0 ? (item.reviewCount / total) * 100 : 0;
                const inProgPct = total > 0 ? (item.inProgressCount / total) * 100 : 0;
                const todoPct = total > 0 ? (item.todoCount / total) * 100 : 0;

                return (
                  <button
                    key={item.project.id}
                    type="button"
                    onClick={() => onOpenProject(item.project.id)}
                    className="group block w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50"
                    title={`${item.project.name}${
                      item.manager ? ` · QL: ${item.manager.name}` : ''
                    }: ${item.doneCount}/${item.total} việc hoàn thành (${
                      item.percentage
                    }%)${
                      item.elapsedPct !== null
                        ? ` · Đã trôi qua ${item.elapsedPct}% thời gian`
                        : ''
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                      <span className="truncate font-medium text-slate-900 group-hover:text-blue-700 transition-colors">
                        {item.project.code && (
                          <span className="mr-1.5 font-mono text-[11px] font-semibold text-blue-700">
                            {item.project.code}
                          </span>
                        )}
                        {item.project.name}
                      </span>
                      <span
                        className={`shrink-0 text-[11px] tabular-nums whitespace-nowrap ${
                          item.health === 'overdue'
                            ? 'font-semibold text-rose-700'
                            : item.health === 'dueSoon'
                            ? 'font-medium text-amber-700'
                            : item.health === 'completed'
                            ? 'font-medium text-emerald-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {item.dueLabel}
                        {item.behindSchedule && item.health !== 'overdue' && (
                          <span className="ml-1 text-amber-700 font-medium">
                            · Chậm nhịp
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative h-4 flex-1 rounded-xs bg-slate-100 overflow-visible">
                        {/* Subtle Vertical Grid Ticks */}
                        {[25, 50, 75].map((tick) => (
                          <div
                            key={tick}
                            className="pointer-events-none absolute inset-y-0 w-px bg-slate-200/80"
                            style={{ left: `${tick}%` }}
                          />
                        ))}

                        {/* Stacked Status Bar scaled to 0–100% of project tasks */}
                        <div className="relative flex h-full w-full overflow-hidden rounded-xs">
                          {donePct > 0 && (
                            <div
                              className="h-full bg-emerald-600 transition-all duration-300"
                              style={{ width: `${donePct}%` }}
                            />
                          )}
                          {reviewPct > 0 && (
                            <div
                              className="h-full bg-amber-500 transition-all duration-300"
                              style={{ width: `${reviewPct}%` }}
                            />
                          )}
                          {inProgPct > 0 && (
                            <div
                              className="h-full bg-blue-600/85 transition-all duration-300"
                              style={{ width: `${inProgPct}%` }}
                            />
                          )}
                          {todoPct > 0 && (
                            <div
                              className="h-full bg-slate-300/75 transition-all duration-300"
                              style={{ width: `${todoPct}%` }}
                            />
                          )}
                        </div>

                        {/* Portfolio Average Dashed Benchmark */}
                        <div
                          className="pointer-events-none absolute -inset-y-1 w-px border-l border-dashed border-slate-500/80"
                          style={{ left: `${avgProgress}%` }}
                        />

                        {/* Project Elapsed Time Marker */}
                        {item.elapsedPct !== null && (
                          <div
                            className="pointer-events-none absolute -inset-y-0.5 w-0.5 rounded-full bg-slate-900"
                            style={{ left: `${item.elapsedPct}%` }}
                            title={`Thời gian đã trôi qua: ${item.elapsedPct}%`}
                          />
                        )}
                      </div>

                      <div className="w-[74px] shrink-0 text-right font-mono text-[11px] tabular-nums leading-none">
                        <span
                          className={`font-bold ${
                            item.health === 'overdue'
                              ? 'text-rose-700'
                              : item.percentage === 100
                              ? 'text-emerald-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {item.percentage}%
                        </span>{' '}
                        <span className="text-slate-400">
                          {item.doneCount}/{item.total}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Compact Legend */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-emerald-600" />
            Hoàn thành
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-amber-500" />
            Chờ duyệt
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-blue-600/85" />
            Đang làm
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-slate-300" />
            Cần làm
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-px border-l border-dashed border-slate-500" />
            TB ({avgProgress}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-0.5 rounded-full bg-slate-900" />
            TG đã qua
          </span>
        </div>
      </div>
    </section>
  );
};
