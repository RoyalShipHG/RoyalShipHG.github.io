import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Plus,
  Shield,
  Trash2,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react';
import { AuthUser, UserRole } from '../types';
import { formatDateVN } from '../utils/formatters';
import { Avatar } from './Avatar';

interface AccountsViewProps {
  users: AuthUser[];
  currentUser: AuthUser;
  loading: boolean;
  onCreateUser: (payload: {
    name: string;
    email: string;
    role: UserRole;
    password: string;
    syncToTeam: boolean;
    jobTitle: string;
  }) => Promise<void>;
  onUpdateUser: (
    userId: string,
    payload: {
      name: string;
      role: UserRole;
      active: boolean;
    }
  ) => Promise<void>;
  onSendPasswordReset: (user: AuthUser) => Promise<void>;
  onDeleteUser: (user: AuthUser) => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Quản trị viên (Admin)',
  member: 'Thành viên (Chỉnh sửa công việc)',
  viewer: 'Người xem (Chỉ xem)',
};

export const AccountsView: React.FC<AccountsViewProps> = ({
  users,
  currentUser,
  loading,
  onCreateUser,
  onUpdateUser,
  onSendPasswordReset,
  onDeleteUser,
}) => {
  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);

  // Create form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('viewer');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [syncToTeam, setSyncToTeam] = useState(true);
  const [jobTitle, setJobTitle] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Edit form state
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('viewer');
  const [editError, setEditError] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  const openCreateModal = () => {
    setName('');
    setEmail('');
    setRole('viewer');
    setPassword('');
    setShowPassword(false);
    setSyncToTeam(true);
    setJobTitle('');
    setFormError('');
    setCreateOpen(true);
  };

  const openEditModal = (user: AuthUser) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditRole(user.role);
    setEditError('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !email.trim() || !email.includes('@')) {
      setFormError('Vui lòng nhập họ tên và địa chỉ email hợp lệ.');
      return;
    }
    if (password.length < 8) {
      setFormError('Mật khẩu tài khoản phải có ít nhất 8 ký tự.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateUser({
        name: name.trim(),
        email: email.trim(),
        role,
        password,
        syncToTeam,
        jobTitle: jobTitle.trim(),
      });
      setCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể tạo tài khoản mới.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError('');
    if (!editName.trim()) {
      setEditError('Tên tài khoản không được để trống.');
      return;
    }
    setSubmitting(true);
    try {
      await onUpdateUser(editingUser.id, {
        name: editName.trim(),
        role: editRole,
        active: editingUser.active,
      });
      setEditingUser(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'Không thể cập nhật tài khoản.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTriggerResetFromModal = async () => {
    if (!editingUser) return;
    setEditError('');
    setSendingReset(true);
    try {
      await onSendPasswordReset(editingUser);
    } catch (err) {
      setEditError(
        err instanceof Error
          ? err.message
          : 'Không thể gửi email đặt lại mật khẩu.'
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý tài khoản truy cập
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tạo tài khoản kèm mật khẩu, gửi email kích hoạt và phân quyền cho Quản trị viên, Thành viên hoặc Người xem.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Tạo tài khoản mới</span>
        </button>
      </div>

      {/* Role summary note */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Shield className="h-4 w-4 text-blue-600" />
            <span>Quản trị viên (Admin)</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            Toàn quyền quản lý dự án, công việc, nhân sự, tạo/khóa tài khoản và sao lưu dữ liệu.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <UserCheck className="h-4 w-4 text-emerald-600" />
            <span>Thành viên (Kỹ sư)</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            Xem toàn bộ dự án, tạo mới, cập nhật tiến độ công việc và kéo thả trên bảng Kanban.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Eye className="h-4 w-4 text-slate-600" />
            <span>Người xem (Chỉ xem)</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            Đăng nhập bằng mật khẩu để theo dõi tiến độ dự án và khối lượng nhân sự, không thể sửa dữ liệu.
          </p>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Đang tải danh sách tài khoản...
          </div>
        ) : users.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Chưa có tài khoản người dùng nào.
          </div>
        ) : (
          <>
            {/* Mobile Account Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = u.id === currentUser.id;
                return (
                  <div key={`mob-acc-${u.id}`} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          name={u.name}
                          color={u.role === 'admin' ? '#1E40AF' : '#334155'}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-slate-900">
                              {u.name}
                            </span>
                            {isSelf && (
                              <span className="text-xs font-medium text-blue-600 shrink-0">
                                (Bạn)
                              </span>
                            )}
                          </div>
                          <div className="truncate text-xs text-slate-500">
                            {u.email}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          u.active ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {u.active ? 'Hoạt động' : 'Tạm khóa'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                      <span className="font-medium text-slate-700 truncate">
                        {ROLE_LABELS[u.role]}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                        {formatDateVN(u.createdAt.slice(0, 10))}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="flex-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 active:bg-slate-50"
                      >
                        <KeyRound className="h-3.5 w-3.5 text-slate-500" />
                        <span>Sửa / Mật khẩu</span>
                      </button>
                      {!isSelf && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateUser(u.id, {
                                name: u.name,
                                role: u.role,
                                active: !u.active,
                              })
                            }
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 active:bg-slate-50"
                            aria-label={
                              u.active ? `Khóa ${u.name}` : `Mở khóa ${u.name}`
                            }
                          >
                            {u.active ? (
                              <Lock className="h-4 w-4" />
                            ) : (
                              <Unlock className="h-4 w-4 text-emerald-600" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteUser(u)}
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 active:bg-rose-50 active:text-rose-700"
                            aria-label={`Xóa tài khoản ${u.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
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
                    <th className="py-3 pl-5 pr-3">Tài khoản</th>
                    <th className="py-3 px-3">Email đăng nhập</th>
                    <th className="py-3 px-3">Phân quyền</th>
                    <th className="py-3 px-3">Trạng thái</th>
                    <th className="py-3 px-3 text-right tabular-nums">Ngày tạo</th>
                    <th className="py-3 pl-3 pr-5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-2.5 whitespace-nowrap">
                            <Avatar
                              name={u.name}
                              color={u.role === 'admin' ? '#1E40AF' : '#334155'}
                              size="sm"
                            />
                            <span className="font-semibold text-slate-900">
                              {u.name}
                            </span>
                            {isSelf && (
                              <span className="text-xs font-medium text-blue-600">
                                (Bạn)
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                          {u.email}
                        </td>

                        <td className="py-3.5 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                          {ROLE_LABELS[u.role]}
                        </td>

                        <td className="py-3.5 px-3 text-xs whitespace-nowrap">
                          {u.active ? (
                            <span className="font-medium text-emerald-700">
                              Đang hoạt động
                            </span>
                          ) : (
                            <span className="font-medium text-rose-700">
                              Đã tạm khóa
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateVN(u.createdAt.slice(0, 10))}
                        </td>

                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              title="Sửa quyền hoặc gửi email đặt lại mật khẩu"
                            >
                              <KeyRound className="h-3.5 w-3.5 text-slate-500" />
                              <span>Sửa / Mật khẩu</span>
                            </button>

                            {!isSelf && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateUser(u.id, {
                                      name: u.name,
                                      role: u.role,
                                      active: !u.active,
                                    })
                                  }
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                  title={
                                    u.active
                                      ? 'Tạm khóa tài khoản'
                                      : 'Mở khóa tài khoản'
                                  }
                                  aria-label={
                                    u.active ? `Khóa ${u.name}` : `Mở khóa ${u.name}`
                                  }
                                >
                                  {u.active ? (
                                    <Lock className="h-3.5 w-3.5" />
                                  ) : (
                                    <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteUser(u)}
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                                  title="Xóa tài khoản"
                                  aria-label={`Xóa tài khoản ${u.name}`}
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
          </>
        )}
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setCreateOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Tạo tài khoản người dùng mới
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Họ và tên <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ví dụ: Vũ Đức Long"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email đăng nhập <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="long.vu@hoanggia.vn"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Vai trò phân quyền
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="viewer">Người xem (Chỉ xem)</option>
                    <option value="member">Thành viên (Chỉnh sửa việc)</option>
                    <option value="admin">Quản trị viên (Admin)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mật khẩu cấp ban đầu <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Tối thiểu 8 ký tự"
                      className="h-10 w-full rounded-lg border border-slate-200 pl-3 pr-9 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Sau khi tạo, hệ thống sẽ tự động gửi email kích hoạt xác nhận địa chỉ email tới người dùng trước khi họ đăng nhập lần đầu.
              </p>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncToTeam}
                    onChange={(e) => setSyncToTeam(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>Thêm đồng thời vào danh sách Nhân sự để giao việc</span>
                </label>

                {syncToTeam && (
                  <input
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Chức vụ chuyên môn (VD: Kỹ sư Kết cấu Thân tàu)"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? 'Đang tạo...' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User / Password Reset Email Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setEditingUser(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900 truncate pr-3">
                Cập nhật: {editingUser.email}
              </h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-5 space-y-4">
              {editError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Họ và tên
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Vai trò phân quyền
                </label>
                <select
                  value={editRole}
                  disabled={editingUser.id === currentUser.id}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-blue-600 focus:outline-none"
                >
                  <option value="viewer">Người xem (Chỉ xem)</option>
                  <option value="member">Thành viên (Chỉnh sửa việc)</option>
                  <option value="admin">Quản trị viên (Admin)</option>
                </select>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <p className="text-xs font-medium text-slate-800">
                  Đặt lại / Kích hoạt mật khẩu qua Email
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Gửi liên kết đặt lại mật khẩu chính thức từ Firebase Auth tới{' '}
                  <strong className="text-slate-700">{editingUser.email}</strong>.
                </p>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={handleTriggerResetFromModal}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                >
                  <Mail className="h-3.5 w-3.5 text-blue-600" />
                  <span>
                    {sendingReset
                      ? 'Đang gửi email...'
                      : 'Gửi email đặt lại mật khẩu'}
                  </span>
                </button>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
