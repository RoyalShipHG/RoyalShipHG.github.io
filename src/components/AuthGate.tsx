import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';

export type AuthGateStatus =
  | 'loading'
  | 'signed_out'
  | 'unverified'
  | 'no_profile'
  | 'locked';

interface AuthGateProps {
  status: AuthGateStatus;
  firebaseEmail?: string | null;
  onReloadVerification: () => Promise<void>;
  onResendVerification: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email hoặc mật khẩu chưa chính xác.';
    case 'auth/invalid-email':
      return 'Địa chỉ email không đúng định dạng.';
    case 'auth/user-disabled':
      return 'Tài khoản này đã bị vô hiệu hóa trên hệ thống xác thực.';
    case 'auth/too-many-requests':
      return 'Thao tác quá nhiều lần liên tiếp. Vui lòng đợi ít phút rồi thử lại.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Cửa sổ đăng nhập Google đã được đóng trước khi hoàn tất.';
    case 'auth/popup-blocked':
      return 'Trình duyệt đang chặn cửa sổ bật lên (popup). Vui lòng cho phép popup để đăng nhập bằng Google.';
    case 'auth/operation-not-allowed':
      return 'Phương thức đăng nhập Email/Mật khẩu chưa được bật trong Firebase Console.';
    case 'auth/unauthorized-domain':
      return 'Tên miền hiện tại chưa được thêm vào Authorized Domains trong Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'Lỗi kết nối mạng. Vui lòng kiểm tra Internet và thử lại.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Không thể xác thực tài khoản. Vui lòng thử lại.';
  }
}

export const AuthGate: React.FC<AuthGateProps> = ({
  status,
  firebaseEmail,
  onReloadVerification,
  onResendVerification,
  onSignOut,
}) => {
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setInfoMessage('');
    setGoogleSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    if (!email.trim() || !email.includes('@')) {
      setError('Vui lòng nhập địa chỉ email tài khoản cần đặt lại mật khẩu.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMessage(
        `Đã gửi email đặt lại và kích hoạt mật khẩu mới tới ${email.trim()}. Vui lòng kiểm tra hộp thư đến (hoặc Spam) và bấm vào liên kết trong email.`
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReloadCheck = async () => {
    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      await onReloadVerification();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      await onResendVerification();
      setInfoMessage(
        `Đã gửi lại email kích hoạt tới ${firebaseEmail || 'địa chỉ email của bạn'}. Vui lòng kiểm tra hộp thư.`
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-6 text-center">
          <img
            src="/assets/aistudio/image_65c3a754.png"
            alt="Logo Công ty Hoàng Gia — Royal Design"
            className="mx-auto mb-3 h-20 w-auto object-contain"
          />
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Công ty Hoàng Gia
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Hệ thống Quản lý Dự án Thiết kế Tàu thủy
          </p>
        </div>

        {/* Main Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7">
          {status === 'loading' && (
            <div className="py-10 text-center">
              <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
              <p className="mt-3 text-xs text-slate-500">
                Đang kiểm tra trạng thái đăng nhập...
              </p>
            </div>
          )}

          {status === 'unverified' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                <Mail className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Cần xác nhận email để kích hoạt tài khoản
                  </p>
                  <p className="leading-relaxed text-amber-900">
                    Tài khoản{' '}
                    <strong className="font-semibold">{firebaseEmail}</strong>{' '}
                    chưa xác nhận địa chỉ email. Nếu bạn chưa nhận được thư, hãy bấm{' '}
                    <strong>Gửi email xác nhận kích hoạt</strong> bên dưới, mở hộp thư (bao gồm mục Spam) để bấm liên kết rồi quay lại nhấn xác nhận.
                  </p>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              {infoMessage && (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{infoMessage}</span>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleReloadCheck}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'Đang kiểm tra...'
                      : 'Tôi đã xác nhận email — Vào hệ thống'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleResend}
                  className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Gửi email xác nhận kích hoạt
                </button>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Đăng xuất / Đổi tài khoản</span>
                </button>
              </div>
            </div>
          )}

          {status === 'no_profile' && (
            <div className="space-y-4 text-center">
              <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-slate-900">
                  Tài khoản chưa được cấp quyền truy cập
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Email{' '}
                  <strong className="font-semibold text-slate-800">
                    {firebaseEmail}
                  </strong>{' '}
                  chưa có trong danh sách tài khoản được phép truy cập của Công
                  ty Hoàng Gia. Vui lòng liên hệ Quản trị viên ({BOOTSTRAPPED_ADMIN_EMAIL}) để được tạo tài khoản và phân quyền.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}

          {status === 'locked' && (
            <div className="space-y-4 text-center">
              <AlertCircle className="mx-auto h-10 w-10 text-rose-600" />
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-slate-900">
                  Tài khoản đang tạm khóa
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Tài khoản{' '}
                  <strong className="font-semibold text-slate-800">
                    {firebaseEmail}
                  </strong>{' '}
                  hiện đang bị Quản trị viên tạm khóa quyền truy cập. Vui lòng
                  liên hệ Quản trị viên để mở khóa.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}

          {status === 'signed_out' && mode === 'login' && (
            <div className="space-y-4">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <Lock className="h-4 w-4 text-slate-500" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Đăng nhập để xem dự án
                  </h2>
                </div>

                {error && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                {infoMessage && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    {infoMessage}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email tài khoản
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ten.nhanvien@hoanggia.vn"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    autoFocus
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Mật khẩu
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setInfoMessage('');
                        setMode('reset');
                      }}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Nhập mật khẩu đăng nhập"
                      className="h-10 w-full rounded-lg border border-slate-200 pl-3 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || googleSubmitting}
                  className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Đang xác thực...' : 'Đăng nhập bằng Mật khẩu'}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200" />
                <span className="mx-3 shrink-0 text-[11px] uppercase tracking-wide text-slate-400">
                  Hoặc
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <button
                type="button"
                disabled={submitting || googleSubmitting}
                onClick={handleGoogleLogin}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>
                  {googleSubmitting
                    ? 'Đang mở Google...'
                    : 'Đăng nhập bằng Google'}
                </span>
              </button>

              <p className="text-center text-xs text-slate-500 pt-1">
                Tài khoản và mật khẩu truy cập do Quản trị viên Công ty Hoàng Gia cấp.
              </p>
            </div>
          )}

          {status === 'signed_out' && mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <Mail className="h-4 w-4 text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  Đặt lại mật khẩu qua Email
                </h2>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Nhập email tài khoản của bạn. Hệ thống sẽ gửi liên kết đặt lại
                và kích hoạt mật khẩu mới tới hộp thư.
              </p>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              {infoMessage && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 leading-relaxed">
                  {infoMessage}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email tài khoản
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ten.nhanvien@hoanggia.vn"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'Đang gửi email...'
                  : 'Gửi email kích hoạt mật khẩu mới'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfoMessage('');
                  setMode('login');
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại đăng nhập</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
