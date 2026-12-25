import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  FileDown,
  FolderKanban,
  FolderOpen,
  Layers,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ActivityNotification,
  AuthUser,
  Member,
  Project,
  Task,
  TaskStatus,
} from '../types';
import {
  formatDateVN,
  formatMonthVN,
  getCurrentMonthISO,
  getTodayISO,
  isTaskOverdue,
  matchesMonthFilter,
  sortTasksOverdueAndRecency,
  TASK_STATUSES,
} from '../utils/formatters';
import {
  exportAllMembersPlansPdf,
  exportMemberPlanPdf,
} from '../utils/pdfExport';
import { Avatar } from './Avatar';
import { MonthFilterControl } from './MonthFilterControl';
import { ProjectProgressCharts } from './ProjectProgressCharts';
import {
  InlineStatusSelect,
  OverdueTag,
  PriorityLabel,
  STATUS_CONFIG,
} from './StatusControl';

interface DashboardViewProps {
  currentUser?: AuthUser | null;
  notifications?: ActivityNotification[];
  projects: Project[];
  members: Member[];
  tasks: Task[];
  readOnly?: boolean;
  onChangeTaskStatus: (taskId: string, status: TaskStatus) => void;
  onEditTask: (task: Task) => void;
  onCreateTask: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenProjects: () => void;
  onOpenTeam: () => void;
  onOpenTasks: (statusFilter?: string, monthFilter?: string) => void;
  onJumpToTasksWithMember: (memberId: string, monthFilter?: string) => void;
  onExportNotify?: (text: string, type?: 'success' | 'error') => void;
}

const DONUT_COLORS: Record<TaskStatus, string> = {
  'Hoàn thành': '#059669', // emerald-600
  'Đang thực hiện': '#2563EB', // blue-600
  'Chờ duyệt': '#D97706', // amber-600
  'Cần làm': '#94A3B8', // slate-400
};

const DONUT_ORDER: TaskStatus[] = [
  'Hoàn thành',
  'Đang thực hiện',
  'Chờ duyệt',
  'Cần làm',
];

function formatDayMonthBlock(isoDate: string): { day: string; month: string } {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { day: '--', month: '--' };
  }
  const [, mm, dd] = isoDate.split('-');
  return { day: dd, month: `T${Number(mm)}` };
}

function formatRelativeTimeVN(iso?: string): string {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return formatDateVN(iso.slice(0, 10));
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  currentUser = null,
  notifications = [],
  projects,
  members,
  tasks,
  readOnly = false,
  onChangeTaskStatus,
  onEditTask,
  onCreateTask,
  onOpenProject,
  onOpenProjects,
  onOpenTeam,
  onOpenTasks,
  onJumpToTasksWithMember,
  onExportNotify,
}) => {
  const currentMonth = getCurrentMonthISO();
  const todayISO = getTodayISO();

  const [filterMonth, setFilterMonth] = useState<string>(currentMonth);
  const [filterProjectId, setFilterProjectId] = useState<string>('all');
  const [filterAssigneeId, setFilterAssigneeId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [hoveredStatus, setHoveredStatus] = useState<TaskStatus | null>(null);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [copiedTaskId, setCopiedTaskId] = useState<string | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const handleCopyPath = async (
    e: React.MouseEvent,
    taskId: string,
    path: string
  ) => {
    e.stopPropagation();
    if (!path || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(path);
      setCopiedTaskId(taskId);
      window.setTimeout(() => {
        setCopiedTaskId((cur) => (cur === taskId ? null : cur));
      }, 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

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

  const currentMember = useMemo(() => {
    if (!currentUser?.email) return undefined;
    const emailLower = currentUser.email.trim().toLowerCase();
    return members.find((m) => m.email.trim().toLowerCase() === emailLower);
  }, [members, currentUser]);

  const monthTasks = useMemo(
    () => tasks.filter((t) => matchesMonthFilter(t, filterMonth)),
    [tasks, filterMonth]
  );

  // Scope tasks for KPIs / Donut / Overview breakdown respecting project & assignee filters
  const scopedTasks = useMemo(() => {
    return monthTasks.filter((task) => {
      if (filterProjectId !== 'all' && task.projectId !== filterProjectId) return false;
      if (filterAssigneeId !== 'all' && task.assigneeId !== filterAssigneeId) return false;
      return true;
    });
  }, [monthTasks, filterProjectId, filterAssigneeId]);

  const filteredTasks = useMemo(() => {
    return scopedTasks.filter((task) => {
      if (filterStatus !== 'all' && task.status !== filterStatus) return false;
      return true;
    });
  }, [scopedTasks, filterStatus]);

  const kpis = useMemo(() => {
    const activeTasks = scopedTasks.filter((t) => t.status !== 'Hoàn thành');
    const completedTasks = scopedTasks.filter((t) => t.status === 'Hoàn thành');
    const overdueTasks = scopedTasks.filter((t) => isTaskOverdue(t));
    const inProgressCount = scopedTasks.filter(
      (t) => t.status === 'Đang thực hiện'
    ).length;
    const reviewCount = scopedTasks.filter((t) => t.status === 'Chờ duyệt').length;
    const todoCount = scopedTasks.filter((t) => t.status === 'Cần làm').length;
    const completionRate =
      scopedTasks.length > 0
        ? Math.round((completedTasks.length / scopedTasks.length) * 100)
        : 0;

    return {
      totalProjects: projects.length,
      monthTotal: scopedTasks.length,
      activeCount: activeTasks.length,
      todoCount,
      inProgressCount,
      reviewCount,
      completedCount: completedTasks.length,
      completionRate,
      overdueCount: overdueTasks.length,
    };
  }, [projects, scopedTasks]);

  // Donut chart geometry (SVG stroke-dasharray arcs)
  const donutSegments = useMemo(() => {
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    const counts: Record<TaskStatus, number> = {
      'Hoàn thành': kpis.completedCount,
      'Đang thực hiện': kpis.inProgressCount,
      'Chờ duyệt': kpis.reviewCount,
      'Cần làm': kpis.todoCount,
    };
    const total = kpis.monthTotal;
    let offset = 0;

    return DONUT_ORDER.map((status) => {
      const count = counts[status];
      const ratio = total > 0 ? count / total : 0;
      const pct = total > 0 ? Math.round(ratio * 100) : 0;
      const dashLength = ratio * circumference;
      const segment = {
        status,
        count,
        pct,
        color: DONUT_COLORS[status],
        strokeDasharray: `${dashLength} ${Math.max(0, circumference - dashLength)}`,
        strokeDashoffset: -offset,
      };
      offset += dashLength;
      return segment;
    });
  }, [kpis]);

  // Role & focus breakdown inspired by the reference's role split
  const roleBreakdown = useMemo(() => {
    const buildStats = (
      id: string,
      label: string,
      sublabel: string,
      list: Task[],
      onClick: () => void
    ) => {
      const done = list.filter((t) => t.status === 'Hoàn thành').length;
      const inProgress = list.filter((t) => t.status === 'Đang thực hiện').length;
      const review = list.filter((t) => t.status === 'Chờ duyệt').length;
      const todo = list.filter((t) => t.status === 'Cần làm').length;
      const overdue = list.filter((t) => isTaskOverdue(t)).length;
      return {
        id,
        label,
        sublabel,
        total: list.length,
        done,
        inProgress,
        review,
        todo,
        overdue,
        onClick,
      };
    };

    const assignedToMe = currentMember
      ? scopedTasks.filter((t) => t.assigneeId === currentMember.id)
      : [];
    const createdByMe = currentUser
      ? scopedTasks.filter((t) => t.createdBy === currentUser.id)
      : [];
    const pendingReview = scopedTasks.filter((t) => t.status === 'Chờ duyệt');
    const overdueList = scopedTasks.filter((t) => isTaskOverdue(t));

    return [
      buildStats(
        'assigned',
        'Được giao cho tôi',
        currentMember
          ? currentMember.name
          : 'Chưa gắn email nhân sự tương ứng',
        assignedToMe,
        () => {
          if (currentMember) {
            onJumpToTasksWithMember(currentMember.id, filterMonth);
          } else {
            onOpenTasks('all', filterMonth);
          }
        }
      ),
      buildStats(
        'created',
        'Tôi đã tạo / giao',
        currentUser?.name || 'Tài khoản hiện tại',
        createdByMe,
        () => onOpenTasks('all', filterMonth)
      ),
      buildStats(
        'review',
        'Cần kiểm tra / duyệt',
        'Ưu tiên rà soát hồ sơ',
        pendingReview,
        () => onOpenTasks('Chờ duyệt', filterMonth)
      ),
      buildStats(
        'overdue',
        'Đang quá hạn',
        'Cần đôn đốc hoặc dời hạn',
        overdueList,
        () => onOpenTasks('all', filterMonth)
      ),
    ];
  }, [
    scopedTasks,
    currentMember,
    currentUser,
    filterMonth,
    onJumpToTasksWithMember,
    onOpenTasks,
  ]);

  // Tier 3 — Column 1: Actionable focus tasks (overdue + due today + high priority active)
  const focusTasks = useMemo(() => {
    const active = tasks.filter(
      (t) =>
        t.status !== 'Hoàn thành' &&
        (filterProjectId === 'all' || t.projectId === filterProjectId) &&
        (filterAssigneeId === 'all' || t.assigneeId === filterAssigneeId)
    );
    return active
      .sort((a, b) => {
        const aOverdue = isTaskOverdue(a) ? 1 : 0;
        const bOverdue = isTaskOverdue(b) ? 1 : 0;
        if (aOverdue !== bOverdue) return bOverdue - aOverdue;
        const aToday = a.dueDate === todayISO ? 1 : 0;
        const bToday = b.dueDate === todayISO ? 1 : 0;
        if (aToday !== bToday) return bToday - aToday;
        const prioRank = { Cao: 3, 'Trung bình': 2, Thấp: 1 };
        const diffPrio = prioRank[b.priority] - prioRank[a.priority];
        if (diffPrio !== 0) return diffPrio;
        return (a.dueDate || '9999-99-99').localeCompare(
          b.dueDate || '9999-99-99'
        );
      })
      .slice(0, 6);
  }, [tasks, filterProjectId, filterAssigneeId, todayISO]);

  // Tier 3 — Column 2: Upcoming chronological deadline schedule (with date blocks)
  const scheduleTasks = useMemo(() => {
    const active = tasks.filter(
      (t) =>
        t.status !== 'Hoàn thành' &&
        Boolean(t.dueDate) &&
        (filterProjectId === 'all' || t.projectId === filterProjectId) &&
        (filterAssigneeId === 'all' || t.assigneeId === filterAssigneeId)
    );
    return active
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6);
  }, [tasks, filterProjectId, filterAssigneeId]);

  // Tier 3 — Column 3: Pending review queue + recent activity feed
  const reviewQueue = useMemo(() => {
    return sortTasksOverdueAndRecency(
      tasks.filter(
        (t) =>
          t.status === 'Chờ duyệt' &&
          (filterProjectId === 'all' || t.projectId === filterProjectId) &&
          (filterAssigneeId === 'all' || t.assigneeId === filterAssigneeId)
      )
    ).slice(0, 4);
  }, [tasks, filterProjectId, filterAssigneeId]);

  const recentFeed = useMemo(() => {
    return notifications.slice(0, 4);
  }, [notifications]);

  const workloadRows = useMemo(() => {
    const baseTasks = monthTasks.filter((t) => {
      if (filterProjectId !== 'all' && t.projectId !== filterProjectId) return false;
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
      return true;
    });

    return members
      .map((member) => {
        const assigned = baseTasks.filter((t) => t.assigneeId === member.id);
        const todo = assigned.filter((t) => t.status === 'Cần làm').length;
        const inProgress = assigned.filter((t) => t.status === 'Đang thực hiện').length;
        const review = assigned.filter((t) => t.status === 'Chờ duyệt').length;
        const done = assigned.filter((t) => t.status === 'Hoàn thành').length;
        const overdue = assigned.filter((t) => isTaskOverdue(t)).length;

        return {
          member,
          total: assigned.length,
          todo,
          inProgress,
          review,
          done,
          overdue,
          active: todo + inProgress + review,
        };
      })
      .sort((a, b) => b.active - a.active || b.total - a.total);
  }, [members, monthTasks, filterProjectId, filterStatus]);

  const hasFilters =
    filterMonth !== currentMonth ||
    filterProjectId !== 'all' ||
    filterAssigneeId !== 'all' ||
    filterStatus !== 'all';

  const resetFilters = () => {
    setFilterMonth(currentMonth);
    setFilterProjectId('all');
    setFilterAssigneeId('all');
    setFilterStatus('all');
  };

  const sortedFilteredTasks = useMemo(
    () => sortTasksOverdueAndRecency(filteredTasks),
    [filteredTasks]
  );

  const handleExportMemberPdf = async (
    e: React.MouseEvent,
    member: Member
  ) => {
    e.stopPropagation();
    if (exportingKey) return;
    setExportingKey(member.id);
    try {
      const fileName = await exportMemberPlanPdf({
        member,
        tasks,
        projects,
        monthFilter: filterMonth,
      });
      onExportNotify?.(`Đã xuất PDF kế hoạch cho ${member.name} (${fileName}).`);
    } catch (err) {
      onExportNotify?.(
        err instanceof Error ? err.message : 'Không thể xuất tệp PDF.',
        'error'
      );
    } finally {
      setExportingKey(null);
    }
  };

  const handleExportAllPdf = async () => {
    if (exportingKey || members.length === 0) return;
    setExportingKey('all');
    try {
      const fileName = await exportAllMembersPlansPdf({
        members,
        tasks,
        projects,
        monthFilter: filterMonth,
      });
      onExportNotify?.(
        `Đã xuất kế hoạch PDF cho ${members.length} nhân sự (${fileName}).`
      );
    } catch (err) {
      onExportNotify?.(
        err instanceof Error ? err.message : 'Không thể xuất tệp PDF.',
        'error'
      );
    } finally {
      setExportingKey(null);
    }
  };

  const periodLabel = formatMonthVN(filterMonth);
  const selectedProject =
    filterProjectId !== 'all' ? projectMap.get(filterProjectId) : undefined;
  const selectedAssignee =
    filterAssigneeId !== 'all' ? memberMap.get(filterAssigneeId) : undefined;
  const scopeLabel = [
    periodLabel,
    selectedProject
      ? selectedProject.code || selectedProject.name
      : undefined,
    selectedAssignee?.name,
  ]
    .filter(Boolean)
    .join(' · ');
  const activeDonutSegment = hoveredStatus
    ? donutSegments.find((s) => s.status === hoveredStatus)
    : undefined;

  const activeFilterCount =
    (filterMonth !== currentMonth ? 1 : 0) +
    (filterProjectId !== 'all' ? 1 : 0) +
    (filterAssigneeId !== 'all' ? 1 : 0) +
    (filterStatus !== 'all' ? 1 : 0);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Intro & Quick Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Tổng quan điều hành
          </h1>
          <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-slate-500">
            Nắm nhanh chỉ số, tỷ trọng công việc và các đầu việc cần xử lý trong {periodLabel}.
          </p>
        </div>

        {/* Mobile Compact Filter Trigger */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className={`inline-flex flex-1 min-w-0 min-h-[42px] items-center justify-between gap-2 rounded-xl border px-3.5 text-xs font-medium transition-colors ${
              activeFilterCount > 0
                ? 'border-blue-200 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{scopeLabel}</span>
            </span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white tabular-nums shrink-0">
                {activeFilterCount}
              </span>
            )}
          </button>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              aria-label="Đặt lại bộ lọc"
              className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 active:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Desktop Filter Bar */}
        <div className="hidden md:flex flex-wrap items-center gap-2">
          <MonthFilterControl
            value={filterMonth}
            onChange={setFilterMonth}
            compact
          />

          <select
            aria-label="Lọc theo dự án"
            value={filterProjectId}
            onChange={(e) => setFilterProjectId(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">Tất cả dự án</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code ? `[${p.code}] ` : ''}
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo người thực hiện"
            value={filterAssigneeId}
            onChange={(e) => setFilterAssigneeId(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">Tất cả nhân sự</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Đặt lại</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileFilterOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Bộ lọc tổng quan"
            className="relative z-10 w-full rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="h-1 w-10 rounded-full bg-slate-300" />
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <h2 className="text-base font-bold text-slate-900">
                Lọc dữ liệu tổng quan
              </h2>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 active:bg-slate-100"
                aria-label="Đóng bộ lọc"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-4 max-h-[70vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kỳ thống kê theo tháng
                </label>
                <MonthFilterControl
                  value={filterMonth}
                  onChange={setFilterMonth}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Dự án
                </label>
                <select
                  value={filterProjectId}
                  onChange={(e) => setFilterProjectId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">Tất cả dự án</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code ? `[${p.code}] ` : ''}
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Người thực hiện
                </label>
                <select
                  value={filterAssigneeId}
                  onChange={(e) => setFilterAssigneeId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">Tất cả nhân sự</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Trạng thái bảng công việc
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">Tất cả trạng thái</option>
                  {TASK_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2.5 border-t border-slate-100 px-5 py-3.5">
              <button
                type="button"
                onClick={() => {
                  resetFilters();
                  setMobileFilterOpen(false);
                }}
                className="flex-1 h-11 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 active:bg-slate-50"
              >
                Đặt lại
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 h-11 rounded-xl bg-blue-600 text-sm font-semibold text-white active:bg-blue-700"
              >
                Áp dụng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tier 1: 4 Semantically Clear KPI Cards (2x2 compact on mobile) */}
      <section
        aria-label="Chỉ số tổng quan"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <button
          type="button"
          onClick={() => onOpenTasks('all', filterMonth)}
          className="group rounded-xl border border-slate-200 bg-white p-3.5 sm:p-5 text-left transition-colors hover:border-blue-300 active:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="block text-[11px] sm:text-xs font-medium text-slate-500">
                Tổng công việc
              </span>
              <span className="mt-1.5 sm:mt-2 block text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {kpis.monthTotal}
              </span>
            </div>
            <span className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
              <FolderKanban className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
          </div>
          <p className="mt-2 sm:mt-3 flex items-center justify-between text-[11px] sm:text-xs text-slate-500 tabular-nums">
            <span className="truncate">{kpis.totalProjects} dự án · {periodLabel}</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenTasks('Đang thực hiện', filterMonth)}
          className="group rounded-xl border border-slate-200 bg-white p-3.5 sm:p-5 text-left transition-colors hover:border-blue-300 active:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="block text-[11px] sm:text-xs font-medium text-slate-500">
                Đang xử lý
              </span>
              <span className="mt-1.5 sm:mt-2 block text-2xl sm:text-3xl font-bold tracking-tight text-blue-700 tabular-nums">
                {kpis.activeCount}
              </span>
            </div>
            <span className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Layers className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
          </div>
          <p className="mt-2 sm:mt-3 flex items-center justify-between text-[11px] sm:text-xs text-slate-500 tabular-nums">
            <span className="truncate">
              {kpis.inProgressCount} đang làm · {kpis.reviewCount} duyệt
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenTasks('Hoàn thành', filterMonth)}
          className="group rounded-xl border border-slate-200 bg-white p-3.5 sm:p-5 text-left transition-colors hover:border-emerald-300 active:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="block text-[11px] sm:text-xs font-medium text-slate-500">
                Hoàn thành
              </span>
              <div className="mt-1.5 sm:mt-2 flex items-baseline gap-1.5 sm:gap-2">
                <span className="text-2xl sm:text-3xl font-bold tracking-tight text-emerald-700 tabular-nums">
                  {kpis.completedCount}
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-emerald-700 tabular-nums">
                  {kpis.completionRate}%
                </span>
              </div>
            </div>
            <span className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
          </div>
          <p className="mt-2 sm:mt-3 flex items-center justify-between text-[11px] sm:text-xs text-slate-500 tabular-nums">
            <span className="truncate">Tỉ lệ xong {periodLabel}</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-emerald-600 transition-colors" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenTasks('all', filterMonth)}
          className="group rounded-xl border border-slate-200 bg-white p-3.5 sm:p-5 text-left transition-colors hover:border-rose-300 active:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="block text-[11px] sm:text-xs font-medium text-slate-500">
                Quá hạn
              </span>
              <span
                className={`mt-1.5 sm:mt-2 block text-2xl sm:text-3xl font-bold tracking-tight tabular-nums ${
                  kpis.overdueCount > 0 ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {kpis.overdueCount}
              </span>
            </div>
            <span
              className={`flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg ${
                kpis.overdueCount > 0
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-slate-100 text-slate-400'
              }`}
            >
              <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
          </div>
          <p className="mt-2 sm:mt-3 flex items-center justify-between text-[11px] sm:text-xs text-slate-500">
            <span className="truncate">
              {kpis.overdueCount > 0
                ? 'Cần ưu tiên xử lý'
                : 'Đúng tiến độ kỳ này'}
            </span>
            <ArrowUpRight
              className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                kpis.overdueCount > 0
                  ? 'text-rose-400 group-hover:text-rose-600'
                  : 'text-slate-400 group-hover:text-slate-700'
              }`}
            />
          </p>
        </button>
      </section>

      {/* Tier 1.5: Portfolio Project Progress Charts (Health Donut + 0-100% Bars) */}
      <ProjectProgressCharts
        projects={projects}
        tasks={tasks}
        members={members}
        onOpenProject={onOpenProject}
        onOpenProjects={onOpenProjects}
      />

      {/* Tier 2: Donut Status Distribution + Role/Focus Progress Breakdown */}
      <section
        aria-label="Biểu đồ phân bổ công việc"
        className="grid grid-cols-1 gap-5 lg:grid-cols-12"
      >
        {/* Left: Interactive Status Donut Chart */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Tỷ trọng trạng thái
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {scopeLabel} · bấm vào trạng thái để lọc nhanh bảng bên dưới
              </p>
            </div>
            {filterStatus !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterStatus('all')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
              >
                Hiện tất cả
              </button>
            )}
          </div>

          <div className="mt-5 flex-1 flex flex-col sm:flex-row items-center gap-6">
            {/* SVG Donut */}
            <div className="relative h-40 w-40 shrink-0">
              <svg
                viewBox="0 0 148 148"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label="Biểu đồ tròn phân bổ trạng thái công việc"
              >
                <circle
                  cx="74"
                  cy="74"
                  r="58"
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="18"
                />
                {kpis.monthTotal > 0 &&
                  donutSegments.map((seg) => {
                    if (seg.count === 0) return null;
                    const isActive =
                      filterStatus === seg.status || hoveredStatus === seg.status;
                    const isDimmed =
                      (filterStatus !== 'all' && filterStatus !== seg.status) ||
                      (hoveredStatus !== null && hoveredStatus !== seg.status);
                    return (
                      <circle
                        key={seg.status}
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
                        onMouseEnter={() => setHoveredStatus(seg.status)}
                        onMouseLeave={() => setHoveredStatus(null)}
                        onClick={() =>
                          setFilterStatus((prev) =>
                            prev === seg.status ? 'all' : seg.status
                          )
                        }
                      />
                    );
                  })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums leading-none">
                  {activeDonutSegment ? activeDonutSegment.count : kpis.monthTotal}
                </span>
                <span className="mt-1 text-[11px] font-medium text-slate-500">
                  {activeDonutSegment
                    ? `${activeDonutSegment.pct}% · ${activeDonutSegment.status}`
                    : 'Tổng việc'}
                </span>
              </div>
            </div>

            {/* Interactive Legend */}
            <div className="flex-1 w-full space-y-1.5">
              {donutSegments.map((seg) => {
                const isSelected = filterStatus === seg.status;
                return (
                  <button
                    key={seg.status}
                    type="button"
                    onMouseEnter={() => setHoveredStatus(seg.status)}
                    onMouseLeave={() => setHoveredStatus(null)}
                    onClick={() =>
                      setFilterStatus((prev) =>
                        prev === seg.status ? 'all' : seg.status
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
                      <span className="truncate">{seg.status}</span>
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

        {/* Right: Role & Attention Breakdown (inspired by Được giao / Đã giao / Phối hợp / Theo dõi) */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Góc nhìn công việc
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {scopeLabel} · tách việc được giao, tự tạo, chờ duyệt và quá hạn
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenTasks('all', filterMonth)}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <span>Bảng Kanban</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 flex-1 divide-y divide-slate-100">
            {roleBreakdown.map((item) => {
              const total = item.total;
              const isOverdueRow = item.id === 'overdue';
              const isReviewRow = item.id === 'review';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="group flex w-full flex-col gap-2 py-3.5 first:pt-1 last:pb-1 text-left transition-colors hover:bg-slate-50/70 -mx-2 px-2 rounded-lg"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                        {item.label}
                      </span>
                      <span className="ml-2 text-xs text-slate-400">
                        {item.sublabel}
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                      <strong
                        className={`text-sm font-bold ${
                          isOverdueRow && item.total > 0
                            ? 'text-rose-700'
                            : isReviewRow && item.total > 0
                            ? 'text-amber-700'
                            : 'text-slate-900'
                        }`}
                      >
                        {item.total}
                      </strong>{' '}
                      việc
                      {!isOverdueRow && item.overdue > 0 && (
                        <span className="ml-1.5 font-semibold text-rose-600">
                          · {item.overdue} quá hạn
                        </span>
                      )}
                    </span>
                  </div>

                  {/* Clean Horizontal Stacked Bar */}
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    {total > 0 && (
                      <div className="flex h-full w-full">
                        {isOverdueRow ? (
                          <div
                            className="h-full bg-rose-500"
                            style={{
                              width: `${Math.min(
                                100,
                                kpis.monthTotal > 0
                                  ? (item.total / kpis.monthTotal) * 100
                                  : 0
                              )}%`,
                            }}
                          />
                        ) : isReviewRow ? (
                          <div
                            className="h-full bg-amber-500"
                            style={{
                              width: `${Math.min(
                                100,
                                kpis.monthTotal > 0
                                  ? (item.total / kpis.monthTotal) * 100
                                  : 0
                              )}%`,
                            }}
                          />
                        ) : (
                          <>
                            {item.done > 0 && (
                              <div
                                className="h-full bg-emerald-600"
                                style={{ width: `${(item.done / total) * 100}%` }}
                              />
                            )}
                            {item.inProgress > 0 && (
                              <div
                                className="h-full bg-blue-600"
                                style={{
                                  width: `${(item.inProgress / total) * 100}%`,
                                }}
                              />
                            )}
                            {item.review > 0 && (
                              <div
                                className="h-full bg-amber-500"
                                style={{ width: `${(item.review / total) * 100}%` }}
                              />
                            )}
                            {item.todo > 0 && (
                              <div
                                className="h-full bg-slate-400"
                                style={{ width: `${(item.todo / total) * 100}%` }}
                              />
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {!isOverdueRow && !isReviewRow && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                      <span>{item.done} xong</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.inProgress} đang làm</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.review} chờ duyệt</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.todo} cần làm</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tier 3: 3 Actionable Daily Columns (Priority Today / Deadline Schedule / Review & Updates) */}
      <section
        aria-label="Hành động trong ngày và cập nhật"
        className="grid grid-cols-1 gap-5 xl:grid-cols-3"
      >
        {/* Column 1: Focus Tasks Today / Overdue */}
        <div className="rounded-xl border border-slate-200 bg-white flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="h-4 w-4 shrink-0 text-blue-600" />
              <h2 className="truncate text-sm font-semibold text-slate-900">
                Ưu tiên xử lý ngay
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
              {focusTasks.length}
            </span>
          </div>

          <div className="flex-1 divide-y divide-slate-100">
            {focusTasks.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                Không còn công việc tồn đọng cần xử lý gấp.
              </div>
            ) : (
              focusTasks.map((task) => {
                const proj = projectMap.get(task.projectId);
                const assignee = memberMap.get(task.assigneeId);
                const overdue = isTaskOverdue(task);
                const isDueToday = task.dueDate === todayISO;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="group flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        overdue
                          ? 'bg-rose-50 text-rose-600'
                          : isDueToday
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-blue-50 text-blue-600'
                      }`}
                    >
                      {overdue ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900 group-hover:text-blue-600 transition-colors">
                        {task.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 tabular-nums">
                        <span className="truncate max-w-[140px]">
                          {proj?.code || proj?.name || 'Dự án'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{assignee?.name || 'Chưa giao'}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            overdue
                              ? 'font-semibold text-rose-700'
                              : isDueToday
                              ? 'font-semibold text-amber-700'
                              : ''
                          }
                        >
                          {isDueToday ? 'Hôm nay' : formatDateVN(task.dueDate)}
                        </span>
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Column 2: Upcoming Deadline Schedule (Reference-style Date Blocks) */}
        <div className="rounded-xl border border-slate-200 bg-white flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarClock className="h-4 w-4 shrink-0 text-slate-500" />
              <h2 className="truncate text-sm font-semibold text-slate-900">
                Lịch hạn chót sắp tới
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
              {scheduleTasks.length}
            </span>
          </div>

          <div className="flex-1 divide-y divide-slate-100">
            {scheduleTasks.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                Chưa có công việc nào gắn hạn chót.
              </div>
            ) : (
              scheduleTasks.map((task) => {
                const proj = projectMap.get(task.projectId);
                const overdue = isTaskOverdue(task);
                const isDueToday = task.dueDate === todayISO;
                const { day, month } = formatDayMonthBlock(task.dueDate);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="group flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-slate-50"
                  >
                    <div
                      className={`flex h-11 w-12 shrink-0 flex-col items-center justify-center rounded-lg font-mono leading-tight tabular-nums ${
                        overdue
                          ? 'bg-rose-600 text-white'
                          : isDueToday
                          ? 'bg-amber-500 text-white'
                          : 'bg-blue-600 text-white'
                      }`}
                    >
                      <span className="text-sm font-bold">{day}</span>
                      <span className="text-[10px] opacity-90">{month}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900 group-hover:text-blue-600 transition-colors">
                        {task.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500">
                        <span className="truncate max-w-[140px]">
                          {proj?.code || proj?.name || 'Dự án'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.status}</span>
                        {overdue && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-rose-700">
                              Quá hạn
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Column 3: Pending Review & Recent Updates */}
        <div className="rounded-xl border border-slate-200 bg-white flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2 min-w-0">
              <ClipboardCheck className="h-4 w-4 shrink-0 text-amber-600" />
              <h2 className="truncate text-sm font-semibold text-slate-900">
                Chờ duyệt &amp; Cập nhật mới
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
              {reviewQueue.length + recentFeed.length}
            </span>
          </div>

          <div className="flex-1 divide-y divide-slate-100">
            {reviewQueue.length === 0 && recentFeed.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                Chưa có hồ sơ chờ duyệt hoặc thông báo mới.
              </div>
            ) : (
              <>
                {reviewQueue.map((task) => {
                  const proj = projectMap.get(task.projectId);
                  const missingPath = !task.dossierPath?.trim();
                  return (
                    <button
                      key={`rev-${task.id}`}
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="group flex w-full items-start gap-3 px-5 py-3 text-left transition-colors hover:bg-slate-50"
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700">
                        <FolderOpen className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900 group-hover:text-blue-600 transition-colors">
                          {task.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 truncate">
                          Chờ duyệt · {proj?.code || proj?.name || 'Dự án'}
                          {missingPath && (
                            <span className="ml-1.5 font-medium text-amber-700">
                              · Thiếu đường dẫn hồ sơ
                            </span>
                          )}
                        </p>
                      </div>
                    </button>
                  );
                })}

                {recentFeed.map((notif) => (
                  <button
                    key={`notif-${notif.id}`}
                    type="button"
                    onClick={() => {
                      if (notif.kind === 'project' && notif.projectId) {
                        onOpenProject(notif.projectId);
                      } else {
                        const target = tasks.find((t) => t.id === notif.targetId);
                        if (target) onEditTask(target);
                        else onOpenTasks('all', filterMonth);
                      }
                    }}
                    className="group flex w-full items-start gap-3 px-5 py-3 text-left transition-colors hover:bg-slate-50"
                  >
                    <Avatar
                      name={notif.actorName || 'Thành viên'}
                      color="#475569"
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-800 group-hover:text-blue-600 transition-colors">
                        {notif.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 truncate tabular-nums">
                        {notif.actorName} · {formatRelativeTimeVN(notif.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Workload by Member (Full Width) */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Công việc theo nhân sự ({periodLabel}
                {selectedProject
                  ? ` · ${selectedProject.code || selectedProject.name}`
                  : ''}
                )
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Bấm vào nhân sự để xem việc trong kỳ hoặc xuất kế hoạch cá nhân ra PDF
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              {TASK_STATUSES.map((status) => (
                <span key={status} className="inline-flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-xs ${STATUS_CONFIG[status].barClass}`}
                    aria-hidden="true"
                  />
                  <span>{status}</span>
                </span>
              ))}
              {members.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportAllPdf}
                  disabled={exportingKey !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                >
                  {exportingKey === 'all' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  ) : (
                    <FileDown className="h-3.5 w-3.5 text-blue-600" />
                  )}
                  <span>Xuất PDF tất cả</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenTeam}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                <span>Quản lý nhân sự</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {workloadRows.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              Chưa có nhân sự nào trong hệ thống.
            </div>
          ) : (
            <>
              {/* Mobile Workload Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {workloadRows.map((row) => {
                  const isSelected = filterAssigneeId === row.member.id;
                  const isExportingRow = exportingKey === row.member.id;
                  return (
                    <div
                      key={`mob-wl-${row.member.id}`}
                      onClick={() =>
                        onJumpToTasksWithMember(row.member.id, filterMonth)
                      }
                      className={`p-3.5 space-y-2.5 cursor-pointer active:bg-slate-50 transition-colors ${
                        isSelected ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar
                            name={row.member.name}
                            color={row.member.color}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-slate-900">
                              {row.member.name}
                            </div>
                            <div className="truncate text-xs text-slate-500">
                              {row.member.role}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleExportMemberPdf(e, row.member)}
                          disabled={exportingKey !== null}
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 active:bg-blue-50 disabled:opacity-50"
                        >
                          {isExportingRow ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                          ) : (
                            <FileDown className="h-3.5 w-3.5 text-blue-600" />
                          )}
                          <span>PDF</span>
                        </button>
                      </div>

                      {row.total === 0 ? (
                        <div className="h-2 w-full rounded-full bg-slate-100" />
                      ) : (
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          {row.done > 0 && (
                            <div
                              className="bg-emerald-600"
                              style={{ width: `${(row.done / row.total) * 100}%` }}
                            />
                          )}
                          {row.review > 0 && (
                            <div
                              className="bg-amber-500"
                              style={{ width: `${(row.review / row.total) * 100}%` }}
                            />
                          )}
                          {row.inProgress > 0 && (
                            <div
                              className="bg-blue-600"
                              style={{ width: `${(row.inProgress / row.total) * 100}%` }}
                            />
                          )}
                          {row.todo > 0 && (
                            <div
                              className="bg-slate-400"
                              style={{ width: `${(row.todo / row.total) * 100}%` }}
                            />
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-4 gap-2 text-center text-[11px] tabular-nums">
                        <div className="rounded-lg bg-slate-50 py-1.5 px-1">
                          <div className="text-slate-400">Tổng</div>
                          <div className="font-bold text-slate-900">{row.total}</div>
                        </div>
                        <div className="rounded-lg bg-blue-50/60 py-1.5 px-1">
                          <div className="text-blue-600/80">Đang xử lý</div>
                          <div className="font-bold text-blue-700">{row.active}</div>
                        </div>
                        <div className="rounded-lg bg-emerald-50/60 py-1.5 px-1">
                          <div className="text-emerald-600/80">Xong</div>
                          <div className="font-bold text-emerald-700">{row.done}</div>
                        </div>
                        <div
                          className={`rounded-lg py-1.5 px-1 ${
                            row.overdue > 0 ? 'bg-rose-50' : 'bg-slate-50'
                          }`}
                        >
                          <div
                            className={
                              row.overdue > 0 ? 'text-rose-600' : 'text-slate-400'
                            }
                          >
                            Quá hạn
                          </div>
                          <div
                            className={`font-bold ${
                              row.overdue > 0 ? 'text-rose-700' : 'text-slate-500'
                            }`}
                          >
                            {row.overdue}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pl-5 pr-3">Nhân sự</th>
                      <th className="py-2.5 px-3 w-36">Phân bổ</th>
                      <th className="py-2.5 px-2.5 text-right tabular-nums">Tổng</th>
                      <th className="py-2.5 px-2.5 text-right tabular-nums">Cần làm</th>
                      <th className="py-2.5 px-2.5 text-right tabular-nums">Đang làm</th>
                      <th className="py-2.5 px-2.5 text-right tabular-nums">Chờ duyệt</th>
                      <th className="py-2.5 px-2.5 text-right tabular-nums">Xong</th>
                      <th className="py-2.5 px-2.5 text-right tabular-nums">Quá hạn</th>
                      <th className="py-2.5 pl-2.5 pr-5 text-right">Kế hoạch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {workloadRows.map((row) => {
                      const isSelected = filterAssigneeId === row.member.id;
                      const isExportingRow = exportingKey === row.member.id;
                      return (
                        <tr
                          key={row.member.id}
                          onClick={() =>
                            onJumpToTasksWithMember(row.member.id, filterMonth)
                          }
                          className={`group cursor-pointer transition-colors hover:bg-slate-50 ${
                            isSelected ? 'bg-blue-50/50' : ''
                          }`}
                          title={`Xem danh sách công việc của ${row.member.name} trong ${periodLabel}`}
                        >
                          <td className="py-3 pl-5 pr-3">
                            <div className="flex items-center gap-2.5 min-w-[170px]">
                              <Avatar
                                name={row.member.name}
                                color={row.member.color}
                                size="md"
                              />
                              <div className="min-w-0">
                                <span className="flex items-center gap-1 truncate font-medium text-slate-900 group-hover:text-blue-600 transition-colors">
                                  <span className="truncate">{row.member.name}</span>
                                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-blue-600 transition-colors" />
                                </span>
                                <span className="block truncate text-xs text-slate-500">
                                  {row.member.role}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-3">
                            {row.total === 0 ? (
                              <div className="h-2 w-full rounded-full bg-slate-100" />
                            ) : (
                              <div
                                className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100"
                                title={`Cần làm: ${row.todo}, Đang thực hiện: ${row.inProgress}, Chờ duyệt: ${row.review}, Hoàn thành: ${row.done}`}
                              >
                                {row.done > 0 && (
                                  <div
                                    className="bg-emerald-600"
                                    style={{ width: `${(row.done / row.total) * 100}%` }}
                                  />
                                )}
                                {row.review > 0 && (
                                  <div
                                    className="bg-amber-500"
                                    style={{ width: `${(row.review / row.total) * 100}%` }}
                                  />
                                )}
                                {row.inProgress > 0 && (
                                  <div
                                    className="bg-blue-600"
                                    style={{ width: `${(row.inProgress / row.total) * 100}%` }}
                                  />
                                )}
                                {row.todo > 0 && (
                                  <div
                                    className="bg-slate-400"
                                    style={{ width: `${(row.todo / row.total) * 100}%` }}
                                  />
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-2.5 text-right font-semibold text-slate-900 tabular-nums">
                            {row.total}
                          </td>
                          <td className="py-3 px-2.5 text-right text-slate-600 tabular-nums">
                            {row.todo}
                          </td>
                          <td className="py-3 px-2.5 text-right font-medium text-blue-700 tabular-nums">
                            {row.inProgress}
                          </td>
                          <td className="py-3 px-2.5 text-right text-amber-700 tabular-nums">
                            {row.review}
                          </td>
                          <td className="py-3 px-2.5 text-right text-emerald-700 tabular-nums">
                            {row.done}
                          </td>
                          <td className="py-3 px-2.5 text-right tabular-nums">
                            {row.overdue > 0 ? (
                              <span className="font-semibold text-rose-700">
                                {row.overdue}
                              </span>
                            ) : (
                              <span className="text-slate-400">0</span>
                            )}
                          </td>
                          <td
                            className="py-3 pl-2.5 pr-5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => handleExportMemberPdf(e, row.member)}
                              disabled={exportingKey !== null}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 transition-colors"
                              title={`Xuất kế hoạch PDF của ${row.member.name}`}
                            >
                              {isExportingRow ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                              ) : (
                                <FileDown className="h-3.5 w-3.5 text-blue-600" />
                              )}
                              <span>PDF</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
      </section>

      {/* Filtered Tasks Overview Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Danh sách công việc ({periodLabel})
              {filterStatus !== 'all' ? ` · ${filterStatus}` : ''}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ưu tiên hiển thị việc quá hạn, mới tạo và mới cập nhật lên đầu
            </p>
          </div>
          <div className="flex items-center gap-3">
            <select
              aria-label="Lọc theo trạng thái"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">Tất cả trạng thái</option>
              {TASK_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            {filterAssigneeId !== 'all' && (
              <button
                type="button"
                onClick={() =>
                  onJumpToTasksWithMember(filterAssigneeId, filterMonth)
                }
                className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
              >
                Mở bảng Công việc &rarr;
              </button>
            )}
          </div>
        </div>

        {sortedFilteredTasks.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Không tìm thấy công việc phù hợp trong {periodLabel}.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {filterMonth !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterMonth('all')}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100"
                >
                  Xem tất cả các tháng
                </button>
              )}
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Đặt lại bộ lọc
                </button>
              ) : !readOnly ? (
                <button
                  type="button"
                  onClick={onCreateTask}
                  className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Tạo công việc mới
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            {/* Mobile Task Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {sortedFilteredTasks.map((task) => {
                const project = projectMap.get(task.projectId);
                const assignee = memberMap.get(task.assigneeId);
                const overdue = isTaskOverdue(task);

                return (
                  <div
                    key={`mob-ov-${task.id}`}
                    onClick={() => onEditTask(task)}
                    className="p-3.5 space-y-2.5 cursor-pointer active:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {task.taskCode && (
                            <span className="font-mono text-[11px] font-semibold text-blue-700">
                              {task.taskCode}
                            </span>
                          )}
                          {task.dossierCode && (
                            <span className="font-mono text-[11px] text-slate-500">
                              · {task.dossierCode}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 leading-snug">
                          {task.title}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <div
                          className={`font-mono text-xs tabular-nums ${
                            overdue
                              ? 'font-semibold text-rose-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {formatDateVN(task.dueDate)}
                        </div>
                        {overdue && <OverdueTag />}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="truncate max-w-[160px] font-medium text-slate-700">
                        {project?.name || '—'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <PriorityLabel priority={task.priority} />
                      {task.dossierPath && (
                        <button
                          type="button"
                          onClick={(e) =>
                            handleCopyPath(e, task.id, task.dossierPath!)
                          }
                          className="inline-flex items-center gap-1 text-blue-600 font-medium"
                        >
                          {copiedTaskId === task.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              <span className="text-emerald-700">Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Đường dẫn</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div
                      className="flex items-center justify-between gap-2 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {assignee ? (
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar
                            name={assignee.name}
                            color={assignee.color}
                            size="xs"
                          />
                          <span className="truncate text-xs font-medium text-slate-700">
                            {assignee.name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Chưa giao</span>
                      )}

                      <InlineStatusSelect
                        value={task.status}
                        disabled={readOnly}
                        onChange={(nextStatus) =>
                          onChangeTaskStatus(task.id, nextStatus)
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pl-5 pr-3">Công việc</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Mã hồ sơ</th>
                    <th className="py-2.5 px-3">Dự án</th>
                    <th className="py-2.5 px-3">Người thực hiện</th>
                    <th className="py-2.5 px-3">Ưu tiên</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Hạn chót</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {sortedFilteredTasks.map((task) => {
                    const project = projectMap.get(task.projectId);
                    const assignee = memberMap.get(task.assigneeId);
                    const overdue = isTaskOverdue(task);

                    return (
                      <tr
                        key={task.id}
                        onClick={() => onEditTask(task)}
                        className="cursor-pointer transition-colors hover:bg-slate-50"
                      >
                        <td className="py-3 pl-5 pr-3 max-w-[340px]">
                          <div className="flex items-center gap-1.5 font-medium text-slate-900 min-w-0">
                            {task.taskCode && (
                              <span className="shrink-0 font-mono text-[11px] font-semibold text-blue-700">
                                {task.taskCode}
                              </span>
                            )}
                            <span className="truncate">{task.title}</span>
                          </div>
                          {task.notes && (
                            <div className="text-xs text-slate-500 truncate mt-0.5">
                              {task.notes}
                            </div>
                          )}
                        </td>

                        <td
                          className="py-3 px-3 whitespace-nowrap max-w-[220px]"
                          onClick={(e) =>
                            task.dossierPath ? e.stopPropagation() : undefined
                          }
                        >
                          <div className="space-y-1">
                            {task.dossierCode ? (
                              <span className="font-mono text-xs text-slate-700">
                                {task.dossierCode}
                              </span>
                            ) : (
                              !task.dossierPath &&
                              task.status !== 'Chờ duyệt' && (
                                <span className="text-xs text-slate-400">—</span>
                              )
                            )}
                            {task.dossierPath ? (
                              <div className="flex items-center gap-1 text-[11px]">
                                <FolderOpen className="h-3 w-3 shrink-0 text-blue-600" />
                                {/^https?:\/\//i.test(task.dossierPath) ? (
                                  <a
                                    href={task.dossierPath}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="truncate max-w-[160px] font-mono text-blue-700 hover:underline"
                                    title={task.dossierPath}
                                  >
                                    {task.dossierPath}
                                  </a>
                                ) : (
                                  <span
                                    className="truncate max-w-[160px] font-mono text-slate-600"
                                    title={task.dossierPath}
                                  >
                                    {task.dossierPath}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    handleCopyPath(e, task.id, task.dossierPath!)
                                  }
                                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-900 shrink-0"
                                  title="Sao chép đường dẫn"
                                >
                                  {copiedTaskId === task.id ? (
                                    <span className="text-[10px] font-semibold text-emerald-700">
                                      ✓
                                    </span>
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </button>
                              </div>
                            ) : (
                              task.status === 'Chờ duyệt' && (
                                <div className="text-[11px] font-medium text-amber-700">
                                  Thiếu đường dẫn hồ sơ
                                </div>
                              )
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-xs text-slate-600 max-w-[200px] truncate">
                          {project?.name || '—'}
                        </td>

                        <td className="py-3 px-3">
                          {assignee ? (
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              <Avatar
                                name={assignee.name}
                                color={assignee.color}
                                size="xs"
                              />
                              <span className="text-xs font-medium text-slate-700">
                                {assignee.name}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Chưa giao</span>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <PriorityLabel priority={task.priority} />
                        </td>

                        <td
                          className="py-3 px-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <InlineStatusSelect
                            value={task.status}
                            disabled={readOnly}
                            onChange={(nextStatus) =>
                              onChangeTaskStatus(task.id, nextStatus)
                            }
                          />
                        </td>

                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex flex-col items-end">
                            <span
                              className={`font-mono text-xs tabular-nums ${
                                overdue
                                  ? 'font-semibold text-rose-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              {formatDateVN(task.dueDate)}
                            </span>
                            {overdue && <OverdueTag />}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
