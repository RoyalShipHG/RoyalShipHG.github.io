import React, { useMemo } from 'react';
import { ArrowLeft, Calendar, Pencil, Plus, Trash2 } from 'lucide-react';
import { Member, Project, Task, TaskStatus } from '../types';
import {
  calculateProjectProgress,
  formatDateVN,
  isTaskOverdue,
} from '../utils/formatters';
import { Avatar } from './Avatar';
import { TasksWorkspace } from './TasksWorkspace';

interface ProjectWorkspaceViewProps {
  project: Project;
  projects: Project[];
  members: Member[];
  tasks: Task[];
  canEdit?: boolean;
  canDelete?: boolean;
  onBack: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
  onChangeTaskStatus: (taskId: string, status: TaskStatus) => void;
  onEditTask: (task: Task) => void;
  onCreateTask: (defaults?: { projectId?: string; status?: TaskStatus }) => void;
  onExportNotify?: (text: string, type?: 'success' | 'error') => void;
}

export const ProjectWorkspaceView: React.FC<ProjectWorkspaceViewProps> = ({
  project,
  projects,
  members,
  tasks,
  canEdit = true,
  canDelete = true,
  onBack,
  onEditProject,
  onDeleteProject,
  onChangeTaskStatus,
  onEditTask,
  onCreateTask,
  onExportNotify,
}) => {
  const manager = useMemo(
    () => members.find((m) => m.id === project.managerId),
    [members, project.managerId]
  );

  const projectTasks = useMemo(
    () => tasks.filter((t) => t.projectId === project.id),
    [tasks, project.id]
  );

  const { total, completed, percentage } = calculateProjectProgress(
    project.id,
    tasks
  );
  const overdueCount = projectTasks.filter((t) => isTaskOverdue(t)).length;
  const activeCount = total - completed;

  return (
    <div className="space-y-6">
      {/* Back button */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay lại danh sách dự án</span>
        </button>
      </div>

      {/* Project Workspace Header Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            {project.code && (
              <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-bold text-blue-700">
                {project.code}
              </span>
            )}
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {project.name}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {project.description || 'Chưa có mô tả cho dự án này.'}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">Quản lý:</span>
                {manager ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                    <Avatar
                      name={manager.name}
                      color={manager.color}
                      size="xs"
                    />
                    <span>{manager.name}</span>
                  </span>
                ) : (
                  <span>Chưa chỉ định</span>
                )}
              </div>

              <div className="flex items-center gap-1.5 font-mono tabular-nums">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  {formatDateVN(project.startDate)} – {formatDateVN(project.endDate)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canEdit && (
              <button
                type="button"
                onClick={() => onEditProject(project)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Chỉnh sửa dự án</span>
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => onDeleteProject(project)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa</span>
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => onCreateTask({ projectId: project.id })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Thêm công việc</span>
              </button>
            )}
          </div>
        </div>

        {/* Auto-Calculated Progress & Project Stats */}
        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-slate-700">
                Tiến độ tổng thể (tự động tính từ công việc)
              </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {percentage}% ({completed}/{total} hoàn thành)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-wrap items-center justify-start lg:justify-end gap-6 text-xs">
            <div>
              <span className="block text-slate-500">Đang xử lý</span>
              <span className="text-base font-bold text-slate-900 tabular-nums">
                {activeCount}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Hoàn thành</span>
              <span className="text-base font-bold text-emerald-700 tabular-nums">
                {completed}
              </span>
            </div>
            <div>
              <span className="block text-slate-500">Quá hạn</span>
              <span
                className={`text-base font-bold tabular-nums ${
                  overdueCount > 0 ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {overdueCount}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Embedded Task Workspace locked to this project */}
      <TasksWorkspace
        tasks={tasks}
        projects={projects}
        members={members}
        lockedProjectId={project.id}
        readOnly={!canEdit}
        onChangeTaskStatus={onChangeTaskStatus}
        onEditTask={onEditTask}
        onCreateTask={onCreateTask}
        onExportNotify={onExportNotify}
      />
    </div>
  );
};
