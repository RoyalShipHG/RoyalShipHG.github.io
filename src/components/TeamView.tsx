import React, { useMemo, useState } from 'react';
import {
  FileDown,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Member, Project, Task } from '../types';
import {
  formatMonthVN,
  getCurrentMonthISO,
  isTaskOverdue,
  matchesMonthFilter,
} from '../utils/formatters';
import {
  exportAllMembersPlansPdf,
  exportMemberPlanPdf,
} from '../utils/pdfExport';
import { Avatar } from './Avatar';
import { MonthFilterControl } from './MonthFilterControl';

interface TeamViewProps {
  members: Member[];
  projects: Project[];
  tasks: Task[];
  canManageTeam?: boolean;
  onAddMember: () => void;
  onEditMember: (member: Member) => void;
  onDeleteMember: (member: Member) => void;
  onViewMemberTasks: (memberId: string, monthFilter: string) => void;
  onExportNotify?: (text: string, type?: 'success' | 'error') => void;
}

export const TeamView: React.FC<TeamViewProps> = ({
  members,
  projects,
  tasks,
  canManageTeam = true,
  onAddMember,
  onEditMember,
  onDeleteMember,
  onViewMemberTasks,
  onExportNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>(() =>
    getCurrentMonthISO()
  );
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  const monthTasks = useMemo(
    () => tasks.filter((t) => matchesMonthFilter(t, monthFilter)),
    [tasks, monthFilter]
  );

  const handleExportMemberPdf = async (member: Member) => {
    if (exportingKey) return;
    setExportingKey(member.id);
    try {
      const fileName = await exportMemberPlanPdf({
        member,
        tasks,
        projects,
        monthFilter,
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
    if (exportingKey || filteredMembers.length === 0) return;
    setExportingKey('all');
    try {
      const fileName = await exportAllMembersPlansPdf({
        members: filteredMembers,
        tasks,
        projects,
        monthFilter,
      });
      onExportNotify?.(
        `Đã xuất kế hoạch PDF cho ${filteredMembers.length} nhân sự (${fileName}).`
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

  const periodLabel = formatMonthVN(monthFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý nhân sự
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Theo dõi khối lượng công việc trong {periodLabel} và xuất kế hoạch từng nhân sự ra file PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <MonthFilterControl value={monthFilter} onChange={setMonthFilter} />

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên, chức vụ, email..."
              className="h-9 w-full sm:w-56 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {filteredMembers.length > 0 && (
            <button
              type="button"
              onClick={handleExportAllPdf}
              disabled={exportingKey !== null}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {exportingKey === 'all' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              <span>Xuất PDF tất cả</span>
            </button>
          )}

          {canManageTeam && (
            <button
              type="button"
              onClick={onAddMember}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm mới</span>
            </button>
          )}
        </div>
      </div>

      {filteredMembers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-700">
            {members.length === 0
              ? 'Chưa có nhân sự nào trong danh sách.'
              : 'Không tìm thấy nhân sự phù hợp với từ khóa.'}
          </p>
          {members.length === 0 && canManageTeam && (
            <button
              type="button"
              onClick={onAddMember}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm nhân sự đầu tiên</span>
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">Thành viên</th>
                  <th className="py-3 px-3">Chức vụ / Vai trò</th>
                  <th className="py-3 px-3">Email</th>
                  <th className="py-3 px-3 text-right tabular-nums">Dự án QL</th>
                  <th className="py-3 px-3 text-right tabular-nums">Tổng việc</th>
                  <th className="py-3 px-3 text-right tabular-nums">Đang xử lý</th>
                  <th className="py-3 px-3 text-right tabular-nums">Hoàn thành</th>
                  <th className="py-3 px-3 text-right tabular-nums">Quá hạn</th>
                  <th className="py-3 pl-3 pr-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMembers.map((member) => {
                  const memberTasks = monthTasks.filter(
                    (t) => t.assigneeId === member.id
                  );
                  const activeCount = memberTasks.filter(
                    (t) => t.status !== 'Hoàn thành'
                  ).length;
                  const completedCount = memberTasks.filter(
                    (t) => t.status === 'Hoàn thành'
                  ).length;
                  const overdueCount = memberTasks.filter((t) =>
                    isTaskOverdue(t)
                  ).length;
                  const managedProjects = projects.filter(
                    (p) => p.managerId === member.id
                  ).length;
                  const isExportingRow = exportingKey === member.id;

                  return (
                    <tr
                      key={member.id}
                      onClick={() => onViewMemberTasks(member.id, monthFilter)}
                      className="cursor-pointer hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-3 whitespace-nowrap">
                          <Avatar name={member.name} color={member.color} size="md" />
                          <span className="font-semibold text-slate-900 hover:text-blue-600">
                            {member.name}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {member.role}
                      </td>

                      <td
                        className="py-3.5 px-3 text-xs text-slate-600 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <a
                          href={`mailto:${member.email}`}
                          className="inline-flex items-center gap-1.5 hover:text-blue-600"
                        >
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          <span>{member.email}</span>
                        </a>
                      </td>

                      <td className="py-3.5 px-3 text-right text-xs text-slate-700 tabular-nums">
                        {managedProjects}
                      </td>

                      <td className="py-3.5 px-3 text-right font-semibold text-slate-900 tabular-nums">
                        {memberTasks.length}
                      </td>

                      <td className="py-3.5 px-3 text-right font-medium text-blue-700 tabular-nums">
                        {activeCount}
                      </td>

                      <td className="py-3.5 px-3 text-right text-emerald-700 tabular-nums">
                        {completedCount}
                      </td>

                      <td className="py-3.5 px-3 text-right tabular-nums">
                        {overdueCount > 0 ? (
                          <span className="font-semibold text-rose-700">
                            {overdueCount}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>

                      <td
                        className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onViewMemberTasks(member.id, monthFilter)}
                            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            Xem việc
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportMemberPdf(member)}
                            disabled={exportingKey !== null}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 transition-colors"
                            title={`Xuất kế hoạch PDF của ${member.name} (${periodLabel})`}
                          >
                            {isExportingRow ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                            ) : (
                              <FileDown className="h-3.5 w-3.5 text-blue-600" />
                            )}
                            <span>Xuất PDF</span>
                          </button>
                          {canManageTeam && (
                            <>
                              <button
                                type="button"
                                onClick={() => onEditMember(member)}
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                                title="Chỉnh sửa nhân sự"
                                aria-label={`Chỉnh sửa ${member.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteMember(member)}
                                className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                                title="Xóa nhân sự"
                                aria-label={`Xóa ${member.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
