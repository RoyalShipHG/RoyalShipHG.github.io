import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  FileDown,
  FolderKanban,
  FolderOpen,
  Layers,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { Member, Project, Task, TaskStatus } from '../types';
import {
  calculateProjectProgress,
  formatDateVN,
  formatMonthVN,
  getCurrentMonthISO,
  isProjectOverdue,
  isTaskOverdue,
  matchesMonthFilter,
  sortProjectsOverdueAndRecency,
  sortTasksOverdueAndRecency,
  TASK_STATUSES,
} from '../utils/formatters';
import {
  exportAllMembersPlansPdf,
  exportMemberPlanPdf,
} from '../utils/pdfExport';
import { Avatar } from './Avatar';
import { MonthFilterControl } from './MonthFilterControl';
import {
  InlineStatusSelect,
  OverdueTag,
  PriorityLabel,
  STATUS_CONFIG,
} from './StatusControl';

interface DashboardViewProps {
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

export const DashboardView: React.FC<DashboardViewProps> = ({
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
  const [filterMonth, setFilterMonth] = useState<string>(currentMonth);
  const [filterProjectId, setFilterProjectId] = useState<string>('all');
  const [filterAssigneeId, setFilterAssigneeId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [copiedTaskId, setCopiedTaskId] = useState<string | null>(null);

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

  const monthTasks = useMemo(
    () => tasks.filter((t) => matchesMonthFilter(t, filterMonth)),
    [tasks, filterMonth]
  );

  const filteredTasks = useMemo(() => {
    return monthTasks.filter((task) => {
      if (filterProjectId !== 'all' && task.projectId !== filterProjectId) return false;
      if (filterAssigneeId !== 'all' && task.assigneeId !== filterAssigneeId) return false;
      if (filterStatus !== 'all' && task.status !== filterStatus) return false;
      return true;
    });
  }, [monthTasks, filterProjectId, filterAssigneeId, filterStatus]);

  const kpis = useMemo(() => {
    const activeTasks = monthTasks.filter((t) => t.status !== 'Hoàn thành');
    const completedTasks = monthTasks.filter((t) => t.status === 'Hoàn thành');
    const overdueTasks = monthTasks.filter((t) => isTaskOverdue(t));
    const inProgressCount = monthTasks.filter(
      (t) => t.status === 'Đang thực hiện'
    ).length;
    const reviewCount = monthTasks.filter((t) => t.status === 'Chờ duyệt').length;
    const completionRate =
      monthTasks.length > 0
        ? Math.round((completedTasks.length / monthTasks.length) * 100)
        : 0;

    return {
      totalProjects: projects.length,
      monthTotal: monthTasks.length,
      activeCount: activeTasks.length,
      inProgressCount,
      reviewCount,
      completedCount: completedTasks.length,
      completionRate,
      overdueCount: overdueTasks.length,
    };
  }, [projects, monthTasks]);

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

  const sortedProjects = useMemo(
    () => sortProjectsOverdueAndRecency(projects, tasks),
    [projects, tasks]
  );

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

  return (
    <div className="space-y-6">
      {/* Page Intro */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tổng quan điều hành
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Theo dõi tiến độ dự án, công việc theo tháng và phân bổ khối lượng từng nhân sự.
          </p>
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          Kỳ đang xem: <strong className="text-slate-800">{periodLabel}</strong> · Cập nhật{' '}
          {formatDateVN(new Date().toISOString().slice(0, 10))}
        </div>
      </div>

      {/* KPI Strip */}
      <section
        aria-label="Chỉ số tổng quan"
        className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4"
      >
        <button
          type="button"
          onClick={onOpenProjects}
          className="group p-5 text-left transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="group-hover:text-blue-600 transition-colors">
              Tổng số dự án
            </span>
            <FolderKanban className="h-4 w-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {kpis.totalProjects}
            </span>
            <span className="text-xs text-slate-500">dự án</span>
          </div>
          <p className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
            <span>
              {kpis.monthTotal} việc trong {periodLabel}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenTasks('all', filterMonth)}
          className="group p-5 text-left sm:border-t lg:border-t-0 border-slate-200 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="group-hover:text-blue-600 transition-colors">
              Công việc đang xử lý
            </span>
            <Layers className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {kpis.activeCount}
            </span>
            <span className="text-xs text-slate-500">chưa xong</span>
          </div>
          <p className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
            <span>
              {kpis.inProgressCount} đang thực hiện · {kpis.reviewCount} chờ duyệt
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenTasks('Hoàn thành', filterMonth)}
          className="group p-5 text-left sm:border-t lg:border-t-0 border-slate-200 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="group-hover:text-blue-600 transition-colors">
              Đã hoàn thành
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-emerald-700 tabular-nums">
              {kpis.completedCount}
            </span>
            <span className="text-xs font-medium text-emerald-700 tabular-nums">
              ({kpis.completionRate}%)
            </span>
          </div>
          <p className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>Tỉ lệ hoàn thành trong {periodLabel}</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenTasks('all', filterMonth)}
          className="group p-5 text-left sm:border-t lg:border-t-0 border-slate-200 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="group-hover:text-blue-600 transition-colors">
              Công việc quá hạn
            </span>
            <AlertTriangle
              className={`h-4 w-4 ${
                kpis.overdueCount > 0 ? 'text-rose-600' : 'text-slate-400'
              }`}
            />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              className={`text-3xl font-bold tracking-tight tabular-nums ${
                kpis.overdueCount > 0 ? 'text-rose-700' : 'text-slate-900'
              }`}
            >
              {kpis.overdueCount}
            </span>
            <span className="text-xs text-slate-500">việc</span>
          </div>
          <p className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {kpis.overdueCount > 0
                ? 'Cần ưu tiên xử lý hoặc dời hạn'
                : 'Đúng tiến độ trong kỳ này'}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600 transition-colors" />
          </p>
        </button>
      </section>

      {/* Quick Filter Bar */}
      <section
        aria-label="Bộ lọc nhanh"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-slate-600 mr-0.5">
            Lọc theo tháng &amp; tiêu chí:
          </span>

          <MonthFilterControl value={filterMonth} onChange={setFilterMonth} />

          <select
            aria-label="Lọc theo dự án"
            value={filterProjectId}
            onChange={(e) => setFilterProjectId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
          >
            <option value="all">Tất cả dự án</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo người thực hiện"
            value={filterAssigneeId}
            onChange={(e) => setFilterAssigneeId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
          >
            <option value="all">Tất cả nhân sự</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo trạng thái"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
          >
            <option value="all">Tất cả trạng thái</option>
            {TASK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Đặt lại mặc định</span>
            </button>
          )}
        </div>

        <div className="text-xs text-slate-500 tabular-nums">
          Hiển thị{' '}
          <span className="font-semibold text-slate-900">{filteredTasks.length}</span> /{' '}
          {monthTasks.length} việc ({periodLabel})
        </div>
      </section>

      {/* Main 2-Column Executive Grid: Workload + Project Health */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Workload by Member */}
        <section className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Công việc theo nhân sự ({periodLabel})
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
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pl-5 pr-3">Nhân sự</th>
                    <th className="py-2.5 px-3 w-40">Phân bổ trạng thái</th>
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
          )}
        </section>

        {/* Project Progress Summary */}
        <section className="xl:col-span-4 rounded-xl border border-slate-200 bg-white flex flex-col">
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Tiến độ dự án
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tự động tính theo tỉ lệ đầu việc hoàn thành
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenProjects}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0 mt-0.5"
            >
              <span>Xem tất cả</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {sortedProjects.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                Chưa có dự án nào.
              </div>
            ) : (
              sortedProjects.map((proj) => {
                const { total, completed, percentage } = calculateProjectProgress(
                  proj.id,
                  tasks
                );
                const manager = memberMap.get(proj.managerId);
                const projectOverdue = isProjectOverdue(proj, tasks);

                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => onOpenProject(proj.id)}
                    className="block w-full px-5 py-4 text-left hover:bg-slate-50 transition-colors group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2 min-w-0">
                        {proj.code && (
                          <span className="mt-0.5 shrink-0 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                            {proj.code}
                          </span>
                        )}
                        <span className="text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                          {proj.name}
                        </span>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-blue-600" />
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>QL: {manager?.name || 'Chưa phân công'}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`tabular-nums ${
                          projectOverdue ? 'font-semibold text-rose-700' : ''
                        }`}
                      >
                        Hạn {formatDateVN(proj.endDate)}
                        {projectOverdue ? ' (Quá hạn)' : ''}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all duration-300"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <span className="w-20 text-right font-mono text-xs font-medium text-slate-700 tabular-nums">
                        {percentage}% ({completed}/{total})
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Filtered Tasks Overview Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Danh sách công việc ({periodLabel})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ưu tiên hiển thị việc quá hạn, mới tạo và mới cập nhật lên đầu
            </p>
          </div>
          {filterAssigneeId !== 'all' && (
            <button
              type="button"
              onClick={() =>
                onJumpToTasksWithMember(filterAssigneeId, filterMonth)
              }
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Mở trong bảng Công việc &rarr;
            </button>
          )}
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
          <div className="overflow-x-auto">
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
                            <span className="shrink-0 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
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
                            <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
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
        )}
      </section>
    </div>
  );
};
