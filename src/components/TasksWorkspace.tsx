import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Columns3,
  Copy,
  ExternalLink,
  FileDown,
  FolderOpen,
  LayoutList,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  MatrixGroupBy,
  Member,
  Project,
  Task,
  TaskStatus,
  TaskViewMode,
} from '../types';
import {
  calculateProjectProgress,
  formatDateVN,
  formatMonthVN,
  getCurrentMonthISO,
  isTaskOverdue,
  matchesMonthFilter,
  PRIORITIES,
  sortProjectsOverdueAndRecency,
  sortTasksOverdueAndRecency,
  TASK_STATUSES,
} from '../utils/formatters';
import { exportMemberPlanPdf } from '../utils/pdfExport';
import { Avatar } from './Avatar';
import { MonthFilterControl } from './MonthFilterControl';
import {
  InlineStatusSelect,
  OverdueTag,
  PriorityLabel,
  STATUS_CONFIG,
} from './StatusControl';

interface TasksWorkspaceProps {
  tasks: Task[];
  projects: Project[];
  members: Member[];
  lockedProjectId?: string | null;
  initialAssigneeFilter?: string;
  initialStatusFilter?: string;
  initialMonthFilter?: string;
  initialViewMode?: TaskViewMode;
  readOnly?: boolean;
  onChangeTaskStatus: (taskId: string, status: TaskStatus) => void;
  onEditTask: (task: Task) => void;
  onCreateTask: (defaults?: { projectId?: string; status?: TaskStatus }) => void;
  onOpenProject?: (projectId: string) => void;
  onExportNotify?: (text: string, type?: 'success' | 'error') => void;
}

export const TasksWorkspace: React.FC<TasksWorkspaceProps> = ({
  tasks,
  projects,
  members,
  lockedProjectId = null,
  initialAssigneeFilter = 'all',
  initialStatusFilter = 'all',
  initialMonthFilter,
  initialViewMode = 'kanban',
  readOnly = false,
  onChangeTaskStatus,
  onEditTask,
  onCreateTask,
  onOpenProject,
  onExportNotify,
}) => {
  const currentMonth = getCurrentMonthISO();
  const [viewMode, setViewMode] = useState<TaskViewMode>(initialViewMode);
  const [groupBy, setGroupBy] = useState<MatrixGroupBy>(
    lockedProjectId ? 'assignee' : 'project'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>(
    initialMonthFilter || currentMonth
  );
  const [projectFilter, setProjectFilter] = useState<string>(
    lockedProjectId || 'all'
  );
  const [assigneeFilter, setAssigneeFilter] = useState<string>(
    initialAssigneeFilter
  );
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [exportingMemberId, setExportingMemberId] = useState<string | null>(null);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [copiedTaskId, setCopiedTaskId] = useState<string | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [mobileKanbanStatus, setMobileKanbanStatus] = useState<TaskStatus>('Cần làm');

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

  const effectiveProjectFilter = lockedProjectId || projectFilter;
  const selectedAssignee =
    assigneeFilter !== 'all' ? memberMap.get(assigneeFilter) : undefined;

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (!matchesMonthFilter(t, monthFilter)) return false;
      if (effectiveProjectFilter !== 'all' && t.projectId !== effectiveProjectFilter)
        return false;
      if (assigneeFilter !== 'all' && t.assigneeId !== assigneeFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (q) {
        const matchCode = (t.taskCode || '').toLowerCase().includes(q);
        const matchDossier = (t.dossierCode || '').toLowerCase().includes(q);
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchNotes = t.notes.toLowerCase().includes(q);
        if (!matchCode && !matchDossier && !matchTitle && !matchNotes) return false;
      }
      return true;
    });
    return sortTasksOverdueAndRecency(list);
  }, [
    tasks,
    monthFilter,
    effectiveProjectFilter,
    assigneeFilter,
    priorityFilter,
    statusFilter,
    searchQuery,
  ]);

  const hasActiveFilters =
    monthFilter !== currentMonth ||
    searchQuery.trim() !== '' ||
    (!lockedProjectId && projectFilter !== 'all') ||
    assigneeFilter !== 'all' ||
    priorityFilter !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setMonthFilter(currentMonth);
    setSearchQuery('');
    if (!lockedProjectId) setProjectFilter('all');
    setAssigneeFilter('all');
    setPriorityFilter('all');
    setStatusFilter('all');
  };

  const handleExportMemberPdf = async (member: Member) => {
    if (exportingMemberId) return;
    setExportingMemberId(member.id);
    try {
      const relevantProjects = lockedProjectId
        ? projects.filter((p) => p.id === lockedProjectId)
        : projects;
      const relevantTasks = lockedProjectId
        ? tasks.filter((t) => t.projectId === lockedProjectId)
        : tasks;
      const fileName = await exportMemberPlanPdf({
        member,
        tasks: relevantTasks,
        projects: relevantProjects,
        monthFilter,
      });
      onExportNotify?.(`Đã xuất PDF kế hoạch cho ${member.name} (${fileName}).`);
    } catch (err) {
      onExportNotify?.(
        err instanceof Error ? err.message : 'Không thể xuất tệp PDF.',
        'error'
      );
    } finally {
      setExportingMemberId(null);
    }
  };

  // Grouping logic for Manager Matrix / List View
  const groupedSections = useMemo(() => {
    type GroupedSection = {
      id: string;
      title: string;
      subtitle: string;
      tasks: Task[];
      member?: Member;
      project?: Project;
    };

    if (groupBy === 'none') {
      return [
        {
          id: 'all',
          title: 'Tất cả công việc',
          subtitle: `${filteredTasks.length} đầu việc · ${formatMonthVN(monthFilter)}`,
          tasks: filteredTasks,
        },
      ] as GroupedSection[];
    }

    if (groupBy === 'project') {
      const rawProjects = lockedProjectId
        ? projects.filter((p) => p.id === lockedProjectId)
        : effectiveProjectFilter !== 'all'
        ? projects.filter((p) => p.id === effectiveProjectFilter)
        : projects;
      const targetProjects = sortProjectsOverdueAndRecency(rawProjects, tasks);

      const sections: GroupedSection[] = targetProjects
        .map((proj): GroupedSection => {
          const projTasks = filteredTasks.filter((t) => t.projectId === proj.id);
          const manager = memberMap.get(proj.managerId);
          const { percentage, completed, total } = calculateProjectProgress(
            proj.id,
            tasks
          );
          return {
            id: proj.id,
            title: proj.name,
            subtitle: `QL: ${manager?.name || 'Chưa phân công'} · Tiến độ chung ${percentage}% (${completed}/${total})`,
            tasks: projTasks,
            project: proj,
          };
        })
        .filter((sec) => sec.tasks.length > 0 || !hasActiveFilters);

      const unassignedProjectTasks = filteredTasks.filter(
        (t) => !projectMap.has(t.projectId)
      );
      if (unassignedProjectTasks.length > 0) {
        sections.push({
          id: 'unassigned-project',
          title: 'Chưa gắn dự án',
          subtitle: `${unassignedProjectTasks.length} đầu việc`,
          tasks: unassignedProjectTasks,
        });
      }
      return sections;
    }

    // Group by Assignee
    const targetMembers =
      assigneeFilter !== 'all'
        ? members.filter((m) => m.id === assigneeFilter)
        : members;

    const sections: GroupedSection[] = targetMembers
      .map((mem): GroupedSection => {
        const memTasks = filteredTasks.filter((t) => t.assigneeId === mem.id);
        const overdueCount = memTasks.filter((t) => isTaskOverdue(t)).length;
        return {
          id: mem.id,
          title: mem.name,
          subtitle: `${mem.role} · ${memTasks.length} việc (${formatMonthVN(
            monthFilter
          )})${overdueCount > 0 ? ` · ${overdueCount} quá hạn` : ''}`,
          tasks: memTasks,
          member: mem,
        };
      })
      .filter((sec) => sec.tasks.length > 0 || !hasActiveFilters);

    const unassignedTasks = filteredTasks.filter(
      (t) => !t.assigneeId || !memberMap.has(t.assigneeId)
    );
    if (unassignedTasks.length > 0) {
      sections.push({
        id: 'unassigned-member',
        title: 'Chưa phân công người thực hiện',
        subtitle: `${unassignedTasks.length} đầu việc`,
        tasks: unassignedTasks,
      });
    }

    return sections;
  }, [
    groupBy,
    filteredTasks,
    monthFilter,
    projects,
    members,
    tasks,
    lockedProjectId,
    effectiveProjectFilter,
    assigneeFilter,
    hasActiveFilters,
    memberMap,
    projectMap,
  ]);

  // Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOverColumn = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== status) {
      setDragOverColumn(status);
    }
  };

  const handleDropOnColumn = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (taskId) {
      onChangeTaskStatus(taskId, status);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const periodLabel = formatMonthVN(monthFilter);
  const mobileActiveFilterCount =
    (monthFilter !== currentMonth ? 1 : 0) +
    (!lockedProjectId && projectFilter !== 'all' ? 1 : 0) +
    (assigneeFilter !== 'all' ? 1 : 0) +
    (priorityFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Toolbar: View Switcher + Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Segmented View Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Chế độ hiển thị công việc"
              className="inline-flex items-center rounded-lg bg-slate-100 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'kanban'}
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'kanban'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span>Bảng Kanban</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'matrix'}
                onClick={() => setViewMode('matrix')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'matrix'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                <span>Ma trận / Danh sách</span>
              </button>
            </div>

            {viewMode === 'matrix' && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
                <span className="px-2 text-[11px] font-medium text-slate-500">
                  Nhóm theo:
                </span>
                {!lockedProjectId && (
                  <button
                    type="button"
                    onClick={() => setGroupBy('project')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      groupBy === 'project'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Dự án
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setGroupBy('assignee')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    groupBy === 'assignee'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Nhân sự
                </button>
                <button
                  type="button"
                  onClick={() => setGroupBy('none')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    groupBy === 'none'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Không nhóm
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {selectedAssignee && (
              <button
                type="button"
                onClick={() => handleExportMemberPdf(selectedAssignee)}
                disabled={exportingMemberId !== null}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap"
              >
                {exportingMemberId === selectedAssignee.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" />
                )}
                <span>Xuất PDF ({selectedAssignee.name})</span>
              </button>
            )}

            {/* Search Box + Mobile Filter Trigger */}
            <div className="flex flex-1 items-center gap-2 sm:flex-initial">
              <div className="relative flex-1 sm:w-64 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm mã, tên việc, ghi chú..."
                  className="h-10 sm:h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className={`inline-flex md:hidden h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  mobileActiveFilterCount > 0
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Lọc</span>
                {mobileActiveFilterCount > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                    {mobileActiveFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Compact Period & Count Summary */}
        <div className="flex md:hidden items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
          <span>
            <strong className="font-semibold text-slate-900">
              {filteredTasks.length}
            </strong>{' '}
            công việc · {periodLabel}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Đặt lại
            </button>
          )}
        </div>

        {/* Desktop Filter Row */}
        <div className="hidden md:flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <MonthFilterControl
              value={monthFilter}
              onChange={setMonthFilter}
              compact
            />

            {!lockedProjectId && (
              <select
                aria-label="Lọc theo dự án"
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="h-8 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                <option value="all">Tất cả dự án</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code ? `[${p.code}] ` : ''}
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Lọc theo người thực hiện"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-8 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">Tất cả nhân sự</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo độ ưu tiên"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-8 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">Mọi độ ưu tiên</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  Ưu tiên: {p}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">Tất cả trạng thái</option>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>

          <span className="text-xs text-slate-500 tabular-nums">
            <strong className="font-semibold text-slate-900">{filteredTasks.length}</strong>{' '}
            công việc ({periodLabel})
          </span>
        </div>
      </div>

      {/* Helpful empty-month hint in Kanban mode */}
      {viewMode === 'kanban' && filteredTasks.length === 0 && monthFilter !== 'all' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
          <span>
            Không có công việc nào có hạn hoàn thành trong{' '}
            <strong>{periodLabel}</strong> phù hợp với bộ lọc hiện tại.
          </span>
          <button
            type="button"
            onClick={() => setMonthFilter('all')}
            className="rounded-md bg-white px-3 py-1.5 font-semibold text-blue-700 shadow-2xs ring-1 ring-blue-200 hover:bg-blue-100"
          >
            Xem tất cả các tháng
          </button>
        </div>
      )}

      {/* View 1: Kanban Board */}
      {viewMode === 'kanban' ? (
        <div className="space-y-3">
          {/* Mobile Kanban Status Tabs (< md) */}
          <div
            role="tablist"
            aria-label="Cột trạng thái Kanban"
            className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 md:hidden"
          >
            {TASK_STATUSES.map((status) => {
              const count = filteredTasks.filter((t) => t.status === status).length;
              const isSelected = mobileKanbanStatus === status;
              const shortLabel =
                status === 'Đang thực hiện' ? 'Đang làm' : status;
              return (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setMobileKanbanStatus(status)}
                  className={`flex flex-col items-center justify-center rounded-lg px-1 py-2 text-[11px] leading-tight transition-colors ${
                    isSelected
                      ? 'bg-white font-semibold text-blue-700 shadow-2xs'
                      : 'font-medium text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate max-w-full">{shortLabel}</span>
                  <span className="mt-0.5 font-mono text-[10px] tabular-nums opacity-80">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 items-start">
            {TASK_STATUSES.map((status) => {
              const colTasks = filteredTasks.filter((t) => t.status === status);
              const cfg = STATUS_CONFIG[status];
              const StatusIcon = cfg.icon;
              const isDropTarget = dragOverColumn === status;
              const isMobileActive = mobileKanbanStatus === status;

              return (
                <div
                  key={status}
                  onDragOver={(e) => handleDragOverColumn(e, status)}
                  onDragLeave={() => setDragOverColumn(null)}
                  onDrop={(e) => handleDropOnColumn(e, status)}
                  className={`${
                    isMobileActive ? 'flex' : 'hidden md:flex'
                  } flex-col rounded-xl border transition-colors min-h-[220px] md:min-h-[260px] ${
                    isDropTarget
                      ? 'border-blue-500 bg-blue-50/40'
                      : 'border-slate-200 bg-slate-100/65'
                  }`}
                >
                {/* Column Header */}
                <div className="flex items-center justify-between px-3.5 py-3 border-b border-slate-200/80">
                  <div className="flex items-center gap-2">
                    <StatusIcon className={`h-4 w-4 ${cfg.textClass}`} />
                    <h3 className="text-xs font-semibold text-slate-900">
                      {status}
                    </h3>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {colTasks.length}
                    </span>
                  </div>

                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateTask({
                          projectId: lockedProjectId || undefined,
                          status,
                        })
                      }
                      className="rounded-md p-1 text-slate-500 hover:bg-white hover:text-slate-900 transition-colors"
                      title={`Thêm việc vào cột ${status}`}
                      aria-label={`Thêm việc vào cột ${status}`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Column Cards */}
                <div className="flex-1 space-y-2.5 p-2.5">
                  {colTasks.length === 0 ? (
                    <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-300/80 px-3 text-center text-xs text-slate-400">
                      Kéo thẻ vào đây hoặc bấm + để thêm việc
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const project = projectMap.get(task.projectId);
                      const assignee = memberMap.get(task.assigneeId);
                      const overdue = isTaskOverdue(task);
                      const isDragging = draggedTaskId === task.id;

                      return (
                        <article
                          key={task.id}
                          draggable={!readOnly}
                          onDragStart={(e) => !readOnly && handleDragStart(e, task.id)}
                          onDragEnd={handleDragEnd}
                          onClick={() => onEditTask(task)}
                          className={`group cursor-pointer rounded-lg border border-slate-200 bg-white p-3.5 transition-all hover:border-slate-300 ${
                            isDragging ? 'opacity-50' : ''
                          }`}
                        >
                          {/* Unboxed Metadata Line */}
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="truncate font-medium">
                              {!lockedProjectId && project
                                ? project.name
                                : formatDateVN(task.dueDate)}
                            </span>
                            <PriorityLabel priority={task.priority} />
                          </div>

                          {/* Task Code + Dossier Code + Title */}
                          {(task.taskCode || task.dossierCode) && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1">
                              {task.taskCode && (
                                <span className="inline-flex items-center rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                                  {task.taskCode}
                                </span>
                              )}
                              {task.dossierCode && (
                                <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                                  HS: {task.dossierCode}
                                </span>
                              )}
                            </div>
                          )}
                          <h4
                            className={`${
                              task.taskCode || task.dossierCode ? 'mt-1' : 'mt-1.5'
                            } text-sm font-semibold text-slate-900 group-hover:text-blue-700 leading-snug`}
                          >
                            {task.title}
                          </h4>

                          {/* Brief Note */}
                          {task.notes && (
                            <p className="mt-1.5 line-clamp-2 text-xs text-slate-500 leading-relaxed">
                              {task.notes}
                            </p>
                          )}

                          {/* Dossier Path / Pending Review Hint */}
                          {task.dossierPath ? (
                            <div
                              className="mt-2 flex items-center justify-between gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <FolderOpen className="h-3 w-3 shrink-0 text-blue-600" />
                                {/^https?:\/\//i.test(task.dossierPath) ? (
                                  <a
                                    href={task.dossierPath}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="truncate font-mono text-blue-700 hover:underline"
                                    title={task.dossierPath}
                                  >
                                    {task.dossierPath}
                                  </a>
                                ) : (
                                  <span
                                    className="truncate font-mono text-slate-700"
                                    title={task.dossierPath}
                                  >
                                    {task.dossierPath}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {/^https?:\/\//i.test(task.dossierPath) && (
                                  <a
                                    href={task.dossierPath}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded p-0.5 text-blue-600 hover:bg-blue-100"
                                    title="Mở liên kết hồ sơ"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    handleCopyPath(e, task.id, task.dossierPath!)
                                  }
                                  className="rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                                  title="Sao chép đường dẫn"
                                >
                                  {copiedTaskId === task.id ? (
                                    <span className="text-[10px] font-semibold text-emerald-700">
                                      Đã chép
                                    </span>
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </button>
                              </div>
                            </div>
                          ) : (
                            task.status === 'Chờ duyệt' && (
                              <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">
                                Cần bổ sung đường dẫn file/thư mục hồ sơ
                              </div>
                            )
                          )}

                          {/* Footer: Assignee + Due Date */}
                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {assignee ? (
                                <>
                                  <Avatar
                                    name={assignee.name}
                                    color={assignee.color}
                                    size="xs"
                                  />
                                  <span className="truncate text-xs text-slate-700">
                                    {assignee.name}
                                  </span>
                                </>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  Chưa giao
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {overdue ? (
                                <OverdueTag label={formatDateVN(task.dueDate)} />
                              ) : (
                                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 tabular-nums">
                                  <Calendar className="h-3 w-3 text-slate-400" />
                                  {formatDateVN(task.dueDate)}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Quick Inline Status Selector */}
                          <div
                            className="mt-2.5 flex items-center justify-between gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="text-[11px] text-slate-400">
                              {readOnly ? 'Trạng thái:' : 'Chuyển nhanh:'}
                            </span>
                            <InlineStatusSelect
                              value={task.status}
                              disabled={readOnly}
                              onChange={(nextStatus) =>
                                onChangeTaskStatus(task.id, nextStatus)
                              }
                            />
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* View 2: Manager Matrix / Grouped List View */
        <div className="space-y-4">
          {groupedSections.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700">
                Không có công việc nào trong {periodLabel} khớp với bộ lọc hiện tại.
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {monthFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setMonthFilter('all')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100"
                  >
                    Xem tất cả các tháng
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    hasActiveFilters
                      ? resetFilters()
                      : onCreateTask({ projectId: lockedProjectId || undefined })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  {hasActiveFilters ? 'Đặt lại bộ lọc' : 'Tạo công việc mới'}
                </button>
              </div>
            </div>
          ) : (
            groupedSections.map((section) => (
              <section
                key={section.id}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                {/* Group Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {section.member && (
                      <Avatar
                        name={section.member.name}
                        color={section.member.color}
                        size="md"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {section.project?.code && (
                          <span className="shrink-0 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-700">
                            {section.project.code}
                          </span>
                        )}
                        {section.project && onOpenProject ? (
                          <button
                            type="button"
                            onClick={() => onOpenProject(section.project!.id)}
                            className="truncate text-sm font-semibold text-slate-900 hover:text-blue-600 text-left"
                          >
                            {section.title}
                          </button>
                        ) : (
                          <h3 className="truncate text-sm font-semibold text-slate-900">
                            {section.title}
                          </h3>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {section.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {section.member && (
                      <button
                        type="button"
                        onClick={() => handleExportMemberPdf(section.member!)}
                        disabled={exportingMemberId !== null}
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap"
                      >
                        {exportingMemberId === section.member.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FileDown className="h-3.5 w-3.5" />
                        )}
                        <span>Xuất PDF</span>
                      </button>
                    )}

                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() =>
                          onCreateTask({
                            projectId: section.project?.id || lockedProjectId || undefined,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Thêm việc</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Group Table (Desktop) & Cards (Mobile) */}
                {section.tasks.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-slate-400">
                    Chưa có công việc nào trong {periodLabel} thuộc nhóm này.
                  </div>
                ) : (
                  <>
                    {/* Mobile Card List (< md) */}
                    <div className="divide-y divide-slate-100 md:hidden">
                      {section.tasks.map((task) => {
                        const project = projectMap.get(task.projectId);
                        const assignee = memberMap.get(task.assigneeId);
                        const overdue = isTaskOverdue(task);
                        return (
                          <div
                            key={task.id}
                            onClick={() => onEditTask(task)}
                            className="p-4 active:bg-slate-50 transition-colors space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {task.taskCode && (
                                    <span className="font-mono text-[11px] font-semibold text-blue-700">
                                      {task.taskCode}
                                    </span>
                                  )}
                                  {task.dossierCode && (
                                    <span className="font-mono text-[11px] text-slate-500">
                                      HS: {task.dossierCode}
                                    </span>
                                  )}
                                </div>
                                <h4 className="mt-0.5 text-sm font-semibold text-slate-900 leading-snug">
                                  {task.title}
                                </h4>
                              </div>
                              <PriorityLabel priority={task.priority} />
                            </div>

                            {task.notes && (
                              <p className="text-xs text-slate-500 line-clamp-2">
                                {task.notes}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                              <div className="flex items-center gap-2 min-w-0">
                                {groupBy !== 'assignee' &&
                                  (assignee ? (
                                    <span className="inline-flex items-center gap-1.5 truncate">
                                      <Avatar
                                        name={assignee.name}
                                        color={assignee.color}
                                        size="xs"
                                      />
                                      <span className="truncate font-medium text-slate-700">
                                        {assignee.name}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">Chưa giao</span>
                                  ))}
                                {groupBy !== 'project' && !lockedProjectId && project && (
                                  <span className="truncate text-slate-500">
                                    · {project.code || project.name}
                                  </span>
                                )}
                              </div>

                              <span
                                className={`font-mono text-[11px] tabular-nums ${
                                  overdue
                                    ? 'font-semibold text-rose-700'
                                    : 'text-slate-500'
                                }`}
                              >
                                {formatDateVN(task.dueDate)}
                                {overdue ? ' · Quá hạn' : ''}
                              </span>
                            </div>

                            <div
                              className="flex items-center justify-between gap-2 pt-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {task.dossierPath ? (
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    handleCopyPath(e, task.id, task.dossierPath!)
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600 max-w-[55%]"
                                >
                                  <FolderOpen className="h-3 w-3 shrink-0 text-blue-600" />
                                  <span className="truncate font-mono">
                                    {copiedTaskId === task.id
                                      ? 'Đã chép đường dẫn'
                                      : task.dossierPath}
                                  </span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  Trạng thái:
                                </span>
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

                    {/* Desktop Table (md+) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                          <th className="py-2 pl-5 pr-3">Tên công việc &amp; Ghi chú</th>
                          <th className="py-2 px-3 whitespace-nowrap">Mã hồ sơ</th>
                          {groupBy !== 'project' && !lockedProjectId && (
                            <th className="py-2 px-3">Dự án</th>
                          )}
                          {groupBy !== 'assignee' && (
                            <th className="py-2 px-3">Người thực hiện</th>
                          )}
                          <th className="py-2 px-3">Ưu tiên</th>
                          <th className="py-2 px-3">Trạng thái</th>
                          <th className="py-2 pl-3 pr-5 text-right">Hạn chót</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {section.tasks.map((task) => {
                          const project = projectMap.get(task.projectId);
                          const assignee = memberMap.get(task.assigneeId);
                          const overdue = isTaskOverdue(task);

                          return (
                            <tr
                              key={task.id}
                              onClick={() => onEditTask(task)}
                              className="cursor-pointer transition-colors hover:bg-slate-50"
                            >
                              <td className="py-3 pl-5 pr-3 max-w-[360px]">
                                <div className="flex items-start gap-1.5 font-medium text-slate-900">
                                  {task.taskCode && (
                                    <span className="mt-0.5 shrink-0 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                                      {task.taskCode}
                                    </span>
                                  )}
                                  <span>{task.title}</span>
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

                              {groupBy !== 'project' && !lockedProjectId && (
                                <td className="py-3 px-3 text-xs text-slate-600 max-w-[200px] truncate">
                                  {project?.name || '—'}
                                </td>
                              )}

                              {groupBy !== 'assignee' && (
                                <td className="py-3 px-3 whitespace-nowrap">
                                  {assignee ? (
                                    <div className="flex items-center gap-2">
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
                                    <span className="text-xs text-slate-400">
                                      Chưa phân công
                                    </span>
                                  )}
                                </td>
                              )}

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
            ))
          )}
        </div>
      )}

      {/* Mobile Filter Bottom Sheet (< md) */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setMobileFilterOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Bộ lọc công việc"
            className="relative z-10 w-full max-h-[85vh] flex flex-col rounded-t-3xl bg-white shadow-2xl pb-[env(safe-area-inset-bottom)]"
          >
            <div className="mx-auto my-2.5 h-1.5 w-10 rounded-full bg-slate-300 shrink-0" />
            <div className="flex items-center justify-between border-b border-slate-100 px-5 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Lọc công việc
              </h3>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Đóng bộ lọc"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tháng / Kỳ hạn
                </label>
                <MonthFilterControl value={monthFilter} onChange={setMonthFilter} />
              </div>

              {!lockedProjectId && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Dự án
                  </label>
                  <select
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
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
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Người thực hiện
                </label>
                <select
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="all">Tất cả nhân sự</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Độ ưu tiên
                  </label>
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="all">Mọi ưu tiên</option>
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Trạng thái
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="all">Tất cả</option>
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-slate-200 px-5 py-3.5 bg-slate-50/70">
              <button
                type="button"
                onClick={() => {
                  resetFilters();
                  setMobileFilterOpen(false);
                }}
                className="flex-1 h-11 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Đặt lại
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 h-11 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Xem {filteredTasks.length} việc
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
