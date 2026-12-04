import { AuditLogsResponse, formatShortDate } from '../api/adminApi';

interface AuditLogPageProps {
  data: AuditLogsResponse | null;
  loading: boolean;
}

export function AuditLogPage({ data, loading }: AuditLogPageProps) {
  const items = data?.items || [];

  const badgeTone = (action: string) => {
    if (action.includes('delete') || action.includes('suspend') || action.includes('cancel')) {
      return 'bg-error-container text-on-error-container';
    }
    if (action.includes('payout') || action.includes('verified') || action.includes('created')) {
      return 'bg-success-container text-on-success-container';
    }
    return 'bg-surface-muted text-on-surface';
  };

  return (
    <section>
      <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
        <header className="flex flex-wrap items-center justify-between gap-md pb-md border-b border-outline">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Admin Action Audit Log
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Immutable accountability trail of every payment verification, payout, moderation,
              removal, and admin-access change
            </p>
          </div>
          <span className="inline-flex items-center px-md py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm tabular-nums">
            {items.length} recent event{items.length === 1 ? '' : 's'}
          </span>
        </header>

        <div tabIndex={0} role="region" aria-label="Admin audit logs table" className="table-scroll-region">
          <table className="w-full min-w-[920px] text-left border-collapse">
            <thead>
              <tr className="border-b border-outline">
                <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                  Timestamp
                </th>
                <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                  Admin
                </th>
                <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                  Action
                </th>
                <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                  Target
                </th>
                <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline font-body text-body-md">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-xl text-on-surface-variant">
                    Loading audit log…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-xl text-on-surface-variant">
                    No admin actions logged yet. Financial, moderation, removal, and access changes
                    appear here automatically.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id}>
                    <td className="py-md pr-lg text-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatShortDate(row.created_at)}
                    </td>
                    <td className="py-md pr-lg font-label text-label-md text-on-surface whitespace-nowrap">
                      {row.admin_email}
                    </td>
                    <td className="py-md pr-lg whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm ${badgeTone(
                          row.action
                        )}`}
                      >
                        {row.action.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-md pr-lg text-on-surface-variant font-mono text-[12px] whitespace-nowrap">
                      {row.target_type ? `${row.target_type}:${row.target_id.slice(0, 8)}` : '—'}
                    </td>
                    <td className="py-md text-on-surface min-w-[260px]">{row.details || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
