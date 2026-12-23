import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Member, Project, Task } from '../types';
import {
  calculateProjectProgress,
  formatDateVN,
  isProjectOverdue,
  isTaskOverdue,
  sortProjectsOverdueAndRecency,
} from '../utils/formatters';
import { Avatar } from './Avatar';

interface ProjectsViewProps {
  projects: Project[];
  members: Member[];
  tasks: Task[];
  canEdit?: boolean;
  canDelete?: boolean;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
  onOpenProject: (projectId: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  members,
  tasks,
  canEdit = true,
  canDelete = true,
  onCreateProject,
  onEditProject,
  onDeleteProject,
  onOpenProject,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = !q
      ? projects
      : projects.filter(
          (p) =>
            (p.code || '').toLowerCase().includes(q) ||
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        );
    return sortProjectsOverdueAndRecency(list, tasks);
  }, [projects, tasks, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý dự án
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Nhấn vào từng dự án để mở không gian làm việc riêng, bảng Kanban và phân công nhân sự.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên dự án..."
              className="h-9 w-full sm:w-60 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tạo dự án</span>
            </button>
          )}
        </div>
      </div>

      {filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-700">
            {projects.length === 0
              ? 'Chưa có dự án nào được tạo.'
              : 'Không tìm thấy dự án phù hợp.'}
          </p>
          {projects.length === 0 && canEdit && (
            <button
              type="button"
              onClick={onCreateProject}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo dự án đầu tiên</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => {
            const manager = memberMap.get(project.managerId);
            const projTasks = tasks.filter((t) => t.projectId === project.id);
            const { total, completed, percentage } = calculateProjectProgress(
              project.id,
              tasks
            );
            const overdueCount = projTasks.filter((t) => isTaskOverdue(t)).length;
            const projectOverdue = isProjectOverdue(project, tasks);

            // Unique participants in this project
            const participantIds = Array.from(
              new Set(projTasks.map((t) => t.assigneeId).filter(Boolean))
            );

            return (
              <article
                key={project.id}
                onClick={() => onOpenProject(project.id)}
                className="group cursor-pointer flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-all hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {project.code && (
                        <span className="mb-1.5 inline-flex items-center rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-700">
                          {project.code}
                        </span>
                      )}
                      <h2 className="text-base font-semibold text-slate-900 group-hover:text-blue-600 transition-colors leading-snug">
                        {project.name}
                      </h2>
                    </div>

                    {(canEdit || canDelete) && (
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onEditProject(project)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                            title="Chỉnh sửa dự án"
                            aria-label={`Chỉnh sửa ${project.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteProject(project)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                            title="Xóa dự án"
                            aria-label={`Xóa ${project.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs text-slate-500 leading-relaxed">
                    {project.description || 'Chưa có mô tả chi tiết cho dự án này.'}
                  </p>

                  {/* Timeline & Manager metadata */}
                  <div className="mt-4 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Quản lý dự án</span>
                      {manager ? (
                        <div className="flex items-center gap-1.5 font-medium text-slate-900">
                          <Avatar
                            name={manager.name}
                            color={manager.color}
                            size="xs"
                          />
                          <span>{manager.name}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">Chưa chỉ định</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Thời gian</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-700 tabular-nums">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {formatDateVN(project.startDate)} – {formatDateVN(project.endDate)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress & Footer */}
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700">
                      Tiến độ hoàn thành
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {percentage}% · {completed}/{total} việc
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-300"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>

                  <div className="mt-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      {participantIds.slice(0, 4).map((uid) => {
                        const m = memberMap.get(uid);
                        if (!m) return null;
                        return (
                          <Avatar
                            key={uid}
                            name={m.name}
                            color={m.color}
                            size="xs"
                          />
                        );
                      })}
                      {participantIds.length > 4 && (
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                          +{participantIds.length - 4}
                        </span>
                      )}
                      {overdueCount > 0 ? (
                        <span className="ml-1 text-[11px] font-semibold text-rose-700 tabular-nums">
                          · {overdueCount} quá hạn
                        </span>
                      ) : projectOverdue ? (
                        <span className="ml-1 text-[11px] font-semibold text-rose-700">
                          · Quá hạn
                        </span>
                      ) : null}
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 group-hover:text-blue-700">
                      <span>Mở không gian</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
