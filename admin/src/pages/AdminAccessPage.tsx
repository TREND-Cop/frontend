import React, { useState } from 'react';
import {
  AdminAccountRow,
  AdminsListResponse,
  createAdmin,
  deleteAdmin,
  formatShortDate,
  resetAdminPassword,
  toggleAdminStatus,
} from '../api/adminApi';
import { ModalDialog } from '../components/ModalDialog';

interface AdminAccessPageProps {
  data: AdminsListResponse | null;
  loading: boolean;
  onRefresh: () => void;
}

function generateStrongPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$!';
  const arr = new Uint32Array(12);
  crypto.getRandomValues(arr);
  return 'Trend#' + Array.from(arr, (n) => chars[n % chars.length]).join('');
}

export function AdminAccessPage({ data, loading, onRefresh }: AdminAccessPageProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showAddPw, setShowAddPw] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [resetTarget, setResetTarget] = useState<AdminAccountRow | null>(null);
  const [resetPw, setResetPw] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<AdminAccountRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [createdBanner, setCreatedBanner] = useState<{
    email: string;
    password: string;
    copied: boolean;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const admins = data?.admins || [];
  const activeCount = admins.filter((a) => a.active).length;
  const suspendedCount = admins.filter((a) => !a.active).length;

  const openAddModal = () => {
    setName('');
    setEmail('');
    setPassword(generateStrongPassword());
    setShowAddPw(true);
    setFeedback(null);
    setAddOpen(true);
  };

  const handleCreateAdmin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await createAdmin({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setCreatedBanner({
        email: res.admin.email,
        password,
        copied: false,
      });
      setAddOpen(false);
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to add admin',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await resetAdminPassword(resetTarget.id, {
        password: resetPw,
      });
      setCreatedBanner({
        email: resetTarget.email,
        password: resetPw,
        copied: false,
      });
      setResetTarget(null);
      setFeedback({ type: 'ok', text: `Password updated for ${resetTarget.email}.` });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to reset password',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (row: AdminAccountRow) => {
    setBusyId(row.id);
    setFeedback(null);
    try {
      const res = await toggleAdminStatus(row.id);
      setFeedback({
        type: 'ok',
        text: res.active
          ? `${row.email} reactivated.`
          : `${row.email} suspended — active sessions revoked immediately.`,
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update admin status',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setFeedback(null);
    try {
      await deleteAdmin(deleteTarget.id);
      setFeedback({ type: 'ok', text: `Removed admin ${deleteTarget.email}.` });
      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to delete admin',
      });
    } finally {
      setBusyId(null);
    }
  };

  const copyCredentials = async () => {
    if (!createdBanner) return;
    const text = `TREND Admin Console\nURL: https://trend-admin-console.trend-api.workers.dev\nEmail: ${createdBanner.email}\nPassword: ${createdBanner.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCreatedBanner((b) => (b ? { ...b, copied: true } : null));
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <>
      {feedback && (
        <div
          role="status"
          className={`px-lg py-md rounded-md font-label text-label-md flex items-center justify-between gap-md ${
            feedback.type === 'ok'
              ? 'bg-success-container text-on-success-container'
              : 'bg-error-container text-on-error-container'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="text-current opacity-75 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {createdBanner && (
        <div
          role="status"
          className="p-xl rounded-card bg-success-container border border-success/30 text-on-success-container flex flex-wrap items-center justify-between gap-md"
        >
          <div className="flex flex-col gap-xs">
            <span className="font-title text-title-md">Admin Credentials Ready</span>
            <p className="font-body text-body-md">
              Email: <strong>{createdBanner.email}</strong> • Password:{' '}
              <code className="px-xs py-0.5 rounded bg-surface/80 font-mono text-[12px]">
                {createdBanner.password}
              </code>
            </p>
            <span className="font-body text-body-sm opacity-80">
              Share securely — login URL: https://trend-admin-console.trend-api.workers.dev
            </span>
          </div>
          <div className="flex items-center gap-sm">
            <button
              type="button"
              onClick={() => void copyCredentials()}
              className="px-lg py-sm rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
            >
              {createdBanner.copied ? 'Copied!' : 'Copy Credentials'}
            </button>
            <button
              type="button"
              onClick={() => setCreatedBanner(null)}
              className="px-md py-sm rounded-full bg-surface text-on-surface border border-outline font-label text-label-sm"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* KPI ROW */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-lg items-stretch">
        <article className="bg-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">Total Admins</span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-primary-tint text-on-primary-tint font-label text-label-sm">
              Main Only
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">{admins.length}</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            1 Main Admin + {Math.max(0, admins.length - 1)} Added Admin
            {admins.length - 1 === 1 ? '' : 's'}
          </p>
        </article>

        <article className="bg-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">Active Admins</span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm">
              Active
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">{activeCount}</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Full operational console access
          </p>
        </article>

        <article className="bg-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Suspended Admins
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm">
              Revoked
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">{suspendedCount}</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Blocked immediately from all APIs
          </p>
        </article>
      </section>

      {/* MAIN ADMIN MANAGEMENT CARD */}
      <section>
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-md pb-md border-b border-outline">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Admin Team &amp; Access Control
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Only <strong>{data?.main_admin_email || 'gchigozie335@gmail.com'}</strong> can see
                this section. Added admins have full access to all other tabs &amp; actions, but
                cannot add or manage admins.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center justify-center gap-sm px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-opacity shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                person_add
              </span>
              <span>Add Admin</span>
            </button>
          </header>

          <div
            tabIndex={0}
            role="region"
            aria-label="Admin accounts table"
            className="table-scroll-region"
          >
            <table className="w-full min-w-[1000px] text-left border-collapse">
              <thead>
                <tr className="border-b border-outline">
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Admin Name &amp; Email
                  </th>
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Access Level
                  </th>
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Status
                  </th>
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Last Login
                  </th>
                  <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                    Added
                  </th>
                  <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline font-body text-body-md">
                {loading && admins.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-xl text-on-surface-variant">
                      Loading admin accounts…
                    </td>
                  </tr>
                ) : (
                  admins.map((row) => {
                    const initials = (row.name || row.email)
                      .split(/\s+/)
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <tr key={row.id}>
                        <td className="py-md pr-md">
                          <div className="flex items-center gap-md">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-label text-label-sm shrink-0 ${
                                row.is_main_admin
                                  ? 'bg-primary text-on-primary'
                                  : 'bg-surface-muted text-on-surface'
                              }`}
                            >
                              {initials}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-label text-label-md text-on-surface">
                                {row.name}
                              </span>
                              <span className="font-body text-body-sm text-on-surface-variant">
                                {row.email}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-md pr-md">
                          {row.is_main_admin ? (
                            <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-primary text-on-primary font-label text-label-sm">
                              Main Admin
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm">
                              Sub-Admin (Full Ops)
                            </span>
                          )}
                        </td>
                        <td className="py-md pr-md">
                          <span
                            className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-label text-label-sm ${
                              row.active
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-error-container text-on-error-container'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                row.active ? 'bg-success' : 'bg-error'
                              }`}
                            />
                            {row.active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-md pr-md text-on-surface-variant tabular-nums whitespace-nowrap">
                          {row.last_login_at ? formatShortDate(row.last_login_at) : 'Never'}
                        </td>
                        <td className="py-md pr-md text-on-surface-variant tabular-nums whitespace-nowrap">
                          {formatShortDate(row.created_at)}
                        </td>
                        <td className="py-md text-right whitespace-nowrap">
                          {row.is_main_admin ? (
                            <span className="font-label text-label-sm text-on-surface-variant">
                              Owner Protected
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-xs">
                              <button
                                type="button"
                                disabled={busyId === row.id}
                                onClick={() => {
                                  setResetTarget(row);
                                  setResetPw(generateStrongPassword());
                                }}
                                className="px-md py-xs rounded-full border border-outline bg-surface text-on-surface font-label text-label-sm hover:bg-surface-muted disabled:opacity-40"
                              >
                                Reset Password
                              </button>
                              <button
                                type="button"
                                disabled={busyId === row.id}
                                onClick={() => void handleToggleStatus(row)}
                                className={`px-md py-xs rounded-full font-label text-label-sm disabled:opacity-40 ${
                                  row.active
                                    ? 'bg-warning-container text-on-warning-container hover:opacity-90'
                                    : 'bg-success-container text-on-success-container hover:opacity-90'
                                }`}
                              >
                                {row.active ? 'Suspend' : 'Reactivate'}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === row.id}
                                onClick={() => setDeleteTarget(row)}
                                className="px-md py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm hover:opacity-90 disabled:opacity-40"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {/* ADD ADMIN MODAL */}
      <ModalDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Admin"
        subtitle="They will have full operational access to all tabs except Admin Access."
      >
        <form onSubmit={handleCreateAdmin} className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <label htmlFor="new-admin-name" className="font-label text-label-md text-on-surface">
              Full Name
            </label>
            <input
              id="new-admin-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Chinedu Okafor"
              className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
            />
          </div>

          <div className="flex flex-col gap-xs">
            <label htmlFor="new-admin-email" className="font-label text-label-md text-on-surface">
              Email Address
            </label>
            <input
              id="new-admin-email"
              type="email"
              required
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@trend.org.ng"
              className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
            />
          </div>

          <div className="flex flex-col gap-xs">
            <div className="flex items-center justify-between gap-sm">
              <label
                htmlFor="new-admin-password"
                className="font-label text-label-md text-on-surface"
              >
                Initial Password
              </label>
              <div className="flex items-center gap-md">
                <button
                  type="button"
                  onClick={() => setPassword(generateStrongPassword())}
                  className="font-label text-label-sm text-primary hover:underline"
                >
                  Generate Strong Password
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddPw((v) => !v)}
                  className="font-label text-label-sm text-on-surface-variant hover:text-primary"
                >
                  {showAddPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <input
              id="new-admin-password"
              type={showAddPw ? 'text' : 'password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-mono text-[13px] text-on-surface focus:border-primary focus:ring-0"
            />
          </div>

          <div className="flex items-center justify-end gap-sm pt-md border-t border-outline">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? 'Creating…' : 'Create Admin'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* RESET PASSWORD MODAL */}
      <ModalDialog
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset Admin Password"
        subtitle={resetTarget ? `${resetTarget.name} (${resetTarget.email})` : undefined}
      >
        <form onSubmit={handleResetPassword} className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="reset-admin-pw" className="font-label text-label-md text-on-surface">
                New Password
              </label>
              <button
                type="button"
                onClick={() => setResetPw(generateStrongPassword())}
                className="font-label text-label-sm text-primary hover:underline"
              >
                Generate Strong Password
              </button>
            </div>
            <input
              id="reset-admin-pw"
              type="text"
              required
              minLength={6}
              value={resetPw}
              onChange={(e) => setResetPw(e.target.value)}
              className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-mono text-[13px] text-on-surface focus:border-primary focus:ring-0"
            />
          </div>

          <div className="flex items-center justify-end gap-sm pt-md border-t border-outline">
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* CONFIRM DELETE ADMIN MODAL */}
      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Admin Account?"
        subtitle={deleteTarget ? `${deleteTarget.name} (${deleteTarget.email})` : undefined}
      >
        <div className="flex flex-col gap-lg">
          <p className="font-body text-body-md text-on-surface-variant">
            This permanently deletes their Admin Console account and immediately revokes any active
            sessions. Their regular TREND customer/business app account (if any) will not be
            affected.
          </p>
          <div className="flex items-center justify-end gap-sm pt-md border-t border-outline">
            <button
              type="button"
              autoFocus
              onClick={() => setDeleteTarget(null)}
              className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(busyId)}
              onClick={() => void handleConfirmDelete()}
              className="px-xl py-sm rounded-full bg-error text-on-error font-label text-label-md hover:opacity-90 disabled:opacity-50"
            >
              {busyId ? 'Deleting…' : 'Delete Admin'}
            </button>
          </div>
        </div>
      </ModalDialog>
    </>
  );
}
