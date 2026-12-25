import React from 'react';
import {
  CalendarRange,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  Menu,
} from 'lucide-react';
import { NavSection, Task } from '../types';
import { isTaskOverdue } from '../utils/formatters';

interface MobileBottomNavProps {
  activeSection: NavSection;
  tasks: Task[];
  onNavigate: (section: NavSection, projectId?: string | null) => void;
  onOpenMoreMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeSection,
  tasks,
  onNavigate,
  onOpenMoreMenu,
}) => {
  const attentionTaskCount = tasks.filter(
    (t) => t.status === 'Chờ duyệt' || isTaskOverdue(t)
  ).length;
  const hasOverdueTasks = tasks.some((t) => isTaskOverdue(t));

  const isPlanActive =
    activeSection === 'general-plan' || activeSection === 'personal-plan';
  const isMoreActive =
    activeSection === 'catalog' ||
    activeSection === 'team' ||
    activeSection === 'accounts';

  const items: {
    id: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    active: boolean;
    badge?: number;
    badgeDanger?: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'overview',
      label: 'Tổng quan',
      icon: LayoutDashboard,
      active: activeSection === 'overview',
      onClick: () => onNavigate('overview', null),
    },
    {
      id: 'plan',
      label: 'Kế hoạch',
      icon: CalendarRange,
      active: isPlanActive,
      onClick: () =>
        onNavigate(
          activeSection === 'personal-plan' ? 'personal-plan' : 'general-plan',
          null
        ),
    },
    {
      id: 'tasks',
      label: 'Công việc',
      icon: CheckSquare,
      active: activeSection === 'tasks',
      badge: attentionTaskCount,
      badgeDanger: hasOverdueTasks,
      onClick: () => onNavigate('tasks', null),
    },
    {
      id: 'projects',
      label: 'Dự án',
      icon: FolderKanban,
      active: activeSection === 'projects',
      onClick: () => onNavigate('projects', null),
    },
    {
      id: 'more',
      label: 'Thêm',
      icon: Menu,
      active: isMoreActive,
      onClick: onOpenMoreMenu,
    },
  ];

  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid h-14 grid-cols-5 items-center">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex h-full flex-col items-center justify-center gap-0.5 px-1 transition-colors active:scale-95 ${
                item.active
                  ? 'text-blue-600'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon className="h-5 w-5" />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[9.5px] font-bold leading-none text-white ring-2 ring-white tabular-nums ${
                      item.badgeDanger ? 'bg-rose-600' : 'bg-amber-600'
                    }`}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[10.5px] leading-none tracking-tight whitespace-nowrap ${
                  item.active ? 'font-semibold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
