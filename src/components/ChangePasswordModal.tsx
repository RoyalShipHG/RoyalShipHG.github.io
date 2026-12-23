import React, { useEffect, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { MailCheck, Send, X } from 'lucide-react';
import { auth } from '../firebase';

interface ChangePasswordModalProps {
  open: boolean;
  userEmail: string;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  open,
  userEmail,
  onClose,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSent(false);
    setSubmitting(false);
  }, [open]);

  if (!open) return null;

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!userEmail) {
      setError('Không tìm thấy địa chỉ email tài khoản.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, userEmail);
      setSent(true);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/too-many-requests') {
        setError(
          'Bạn đã gửi yêu cầu quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.'
        );
      } else {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Không thể gửi email đổi mật khẩu. Vui lòng thử lại.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2
            id="change-password-title"
            className="text-base font-semibold text-slate-900"
          >
            Đổi mật khẩu &amp; Kích hoạt qua Email
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          {sent ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                <MailCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Đã gửi email kích hoạt đổi mật khẩu
                  </p>
                  <p className="leading-relaxed text-emerald-800">
                    Liên kết đặt và kích hoạt mật khẩu mới đã được gửi đến hộp
                    thư{' '}
                    <strong className="font-semibold">{userEmail}</strong>. Hãy
                    mở email (kiểm tra cả mục Thư rác/Spam) và bấm vào liên kết
                    để hoàn tất thay đổi mật khẩu.
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Đã hiểu
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSendResetEmail} className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 leading-relaxed space-y-1.5">
                <p>
                  Để đảm bảo bảo mật đa người dùng, mọi thay đổi mật khẩu đều
                  yêu cầu xác thực qua email kích hoạt của Firebase Authentication.
                </p>
                <p>
                  Hệ thống sẽ gửi liên kết đặt mật khẩu mới tới:{' '}
                  <strong className="font-semibold text-slate-900">
                    {userEmail}
                  </strong>
                </p>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {submitting
                      ? 'Đang gửi email...'
                      : 'Gửi email kích hoạt đổi mật khẩu'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
