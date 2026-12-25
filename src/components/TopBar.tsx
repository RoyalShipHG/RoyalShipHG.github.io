import React from 'react';
import { ArrowLeft, ChevronRight, Menu, Plus } from 'lucide-react';
import {
  ActivityNotification,
  NavSection,
  Project,
  UserRole,
} from '../types';
import { NotificationBell } from './NotificationBell';

interface TopBarProps {
  userRole: UserRole;
  activeSection: NavSection;
  selectedProject: Project | null;
  notifications: ActivityNotification[];
  notificationLastSeenAt: string | null;
  markingNotifications?: boolean;
  onSelectNotification: (notification: ActivityNotification) => void;
  onMarkAllNotificationsRead: () => void;
  onOpenMobileMenu: () => void;
  onNavigate: (section: NavSection, projectId?: string | null) => void;
  onPrimaryAction: () => void;
}

const SECTION_LABELS: Record<NavSection, string> = {
  overview: 'Tổng quan',
  'general-plan': 'Kế hoạch chung',
  'personal-plan': 'Kế hoạch cá nhân',
  tasks: 'Quản lý công việc',
  projects: 'Danh sách dự án',
  team: 'Nhân sự',
  catalog: 'Danh mục công việc',
  accounts: 'Tài khoản truy cập',
};

export const TopBar: React.FC<TopBarProps> = ({
  userRole,
  activeSection,
  selectedProject,
  notifications,
  notificationLastSeenAt,
  markingNotifications = false,
  onSelectNotification,
  onMarkAllNotificationsRead,
  onOpenMobileMenu,
  onNavigate,
  onPrimaryAction,
}) => {
  const canCreate =
    userRole === 'admin' ||
    (userRole === 'member' &&
      activeSection !== 'team' &&
      activeSection !== 'accounts');

  const primaryActionLabel =
    activeSection === 'projects' && !selectedProject
      ? 'Tạo dự án'
      : activeSection === 'team'
      ? 'Thêm nhân sự'
      : activeSection === 'catalog'
      ? 'Thêm mã việc'
      : 'Tạo công việc';

  const mobileTitle =
    activeSection === 'projects' && selectedProject
      ? selectedProject.name
      : SECTION_LABELS[activeSection];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      {/* Mobile Native-App Bar (< lg) */}
      <div className="flex h-13 items-center justify-between gap-2 px-2.5 lg:hidden">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors active:scale-95 ${
              activeSection === 'catalog' ||
              activeSection === 'team' ||
              activeSection === 'accounts'
                ? 'bg-blue-50 text-blue-600'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            aria-label="Mở menu thêm"
            title="Thêm"
          >
            <Menu className="h-5 w-5" />
          </button>

          {activeSection === 'projects' && selectedProject ? (
            <button
              type="button"
              onClick={() => onNavigate('projects', null)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 active:scale-95"
              aria-label="Quay lại danh sách dự án"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('overview', null)}
              className="inline-flex h-10 items-center justify-center rounded-xl px-1 active:scale-95"
              aria-label="Về trang Tổng quan Hoàng Gia"
            >
              <img
                src="/assets/aistudio/image_65c3a754.png"
                alt="Logo Hoàng Gia"
                className="h-6.5 w-auto object-contain"
              />
            </button>
          )}
        </div>

        <h2 className="flex-1 truncate text-center text-sm font-bold tracking-tight text-slate-900">
          {mobileTitle}
        </h2>

        <div className="flex items-center justify-end gap-1 shrink-0 min-w-[76px]">
          <NotificationBell
            notifications={notifications}
            lastSeenAt={notificationLastSeenAt}
            markingAll={markingNotifications}
            onSelectNotification={onSelectNotification}
            onMarkAllRead={onMarkAllNotificationsRead}
          />
          {activeSection !== 'accounts' && canCreate && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 active:scale-95 transition-transform"
              aria-label={primaryActionLabel}
              title={primaryActionLabel}
            >
              <Plus className="h-4.5 w-4.5" />
            </button>
          )}
        </div>
      </div>

      {/* Desktop Top Bar (lg+) */}
      <div className="hidden lg:flex h-15 items-center justify-between gap-4 px-8">
        <nav aria-label="Đường dẫn" className="flex min-w-0 items-center gap-1.5 text-sm">
          <button
            type="button"
            onClick={() => onNavigate('overview', null)}
            className="text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Công ty Hoàng Gia
          </button>
          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />

          {activeSection === 'projects' && selectedProject ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate('projects', null)}
                className="text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Dự án
              </button>
              <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
              <span className="truncate font-semibold text-slate-900 max-w-[360px]">
                {selectedProject.name}
              </span>
            </>
          ) : (
            <span className="truncate font-semibold text-slate-900">
              {SECTION_LABELS[activeSection]}
            </span>
          )}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <NotificationBell
            notifications={notifications}
            lastSeenAt={notificationLastSeenAt}
            markingAll={markingNotifications}
            onSelectNotification={onSelectNotification}
            onMarkAllRead={onMarkAllNotificationsRead}
          />

          {activeSection !== 'accounts' && canCreate ? (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>{primaryActionLabel}</span>
            </button>
          ) : userRole === 'viewer' ? (
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Chế độ chỉ xem
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
};

