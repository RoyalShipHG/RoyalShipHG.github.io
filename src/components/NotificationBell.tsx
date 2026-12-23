import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ClipboardList,
  FolderKanban,
} from 'lucide-react';
import { ActivityNotification } from '../types';
import { formatRelativeDateTimeVN } from '../utils/formatters';

interface NotificationBellProps {
  notifications: ActivityNotification[];
  lastSeenAt: string | null;
  markingAll?: boolean;
  onSelectNotification: (notification: ActivityNotification) => void;
  onMarkAllRead: () => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  notifications,
  lastSeenAt,
  markingAll = false,
  onSelectNotification,
  onMarkAllRead,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleItemClick = (item: ActivityNotification) => {
    setOpen(false);
    onSelectNotification(item);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={
          unreadCount > 0
            ? `Thông báo (${unreadCount} hoạt động mới)`
            : 'Thông báo hoạt động'
        }
        title="Thông báo dự án & công việc mới từ thành viên khác"
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          open
            ? 'border-blue-200 bg-blue-50 text-blue-700'
            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Danh sách thông báo hoạt động"
          className="fixed inset-x-4 top-16 z-50 rounded-xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Thông báo mới
                </h3>
                {unreadCount > 0 && (
                  <span className="inline-flex items-center rounded-md bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 tabular-nums">
                    {unreadCount} chưa đọc
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {lastSeenAt
                  ? `Cập nhật từ ${formatRelativeDateTimeVN(lastSeenAt)}`
                  : 'Dự án & công việc mới từ người khác'}
              </p>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                disabled={markingAll}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-700 disabled:opacity-50 transition-colors"
              >
                <CheckCheck className="h-3.5 w-3.5 text-blue-600" />
                <span>Đánh dấu đã đọc</span>
              </button>
            )}
          </div>

          {/* Notification List */}
          <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Bell className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xs font-medium text-slate-700">
                  Chưa có thông báo mới
                </p>
                <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">
                  Chưa có dự án hay công việc mới nào do thành viên khác tạo kể từ lần đăng nhập gần nhất.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isProject = item.kind === 'project';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                      item.unread ? 'bg-blue-50/45' : 'bg-white'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isProject
                          ? 'bg-indigo-50 text-indigo-600'
                          : 'bg-blue-50 text-blue-600'
                      }`}
                    >
                      {isProject ? (
                        <FolderKanban className="h-4 w-4" />
                      ) : (
                        <ClipboardList className="h-4 w-4" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs text-slate-600 leading-snug">
                          <span className="font-semibold text-slate-900">
                            {item.actorName}
                          </span>{' '}
                          {isProject
                            ? 'đã tạo dự án mới'
                            : 'đã thêm công việc mới'}
                        </p>
                        {item.unread && (
                          <span
                            className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600"
                            title="Chưa đọc"
                          />
                        )}
                      </div>

                      <p className="mt-1 line-clamp-2 text-xs font-semibold text-slate-900 leading-snug">
                        {item.title}
                      </p>

                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="truncate">{item.subtitle}</span>
                        <span className="shrink-0 tabular-nums">
                          {formatRelativeDateTimeVN(item.createdAt)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
