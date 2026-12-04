import { useMemo, useState } from 'react';
import {
  BroadcastSegment,
  ClientDirectoryItem,
  deleteSalon,
  deleteStaffMember,
  deleteUserAccount,
  DirectoryResponse,
  DirectoryTab,
  formatNaira,
  formatShortDate,
  performSalonAction,
  SalonDirectoryItem,
  StaffDirectoryItem,
} from '../api/adminApi';
import { ChatTargetHint } from '../components/ChatDrawer';
import { FilterSelect } from '../components/FilterSelect';
import { ModalDialog } from '../components/ModalDialog';

interface UsersSalonsPageProps {
  data: DirectoryResponse | null;
  loading: boolean;
  tab: DirectoryTab;
  onTabChange: (tab: DirectoryTab) => void;
  statusFilter: string;
  onStatusFilterChange: (v: string) => void;
  bankFilter: string;
  onBankFilterChange: (v: string) => void;
  cityFilter: string;
  onCityFilterChange: (v: string) => void;
  onRefresh: () => void;
  onMessagePeer: (target: ChatTargetHint) => void;
  onOpenBroadcast: (segment?: BroadcastSegment) => void;
  onOpenUsers?: () => void;
  unreadByPeer?: Record<string, number>;
}

const PAGE_SIZE = 10;

const DORMANT_PREFILL =
  'Hi there! Welcome to TREND. We noticed your salon has not published any active services yet. Open your TREND Partner app to add your first service & portfolio photos so nearby clients can start booking you. Reply here if you need help!';

export function UsersSalonsPage({
  data,
  loading,
  tab,
  onTabChange,
  statusFilter,
  onStatusFilterChange,
  bankFilter,
  onBankFilterChange,
  cityFilter,
  onCityFilterChange,
  onRefresh,
  onMessagePeer,
  onOpenBroadcast,
  onOpenUsers,
  unreadByPeer = {},
}: UsersSalonsPageProps) {
  const [page, setPage] = useState(1);
  const [inspectSalon, setInspectSalon] = useState<SalonDirectoryItem | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{
    kind: 'salon' | 'user' | 'staff';
    id: string;
    name: string;
  } | null>(null);
  const [acting, setActing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isCurrentTabData = data?.tab === tab;
  const items = isCurrentTabData ? data?.items || [] : [];
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(
    () => items.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [items, safePage]
  );

  const counts = data?.counts || {
    clients: 0,
    salons: 0,
    open_salons: 0,
    staff: 0,
    onboarded_staff: 0,
    dormant_salons: 0,
  };

  const closedSalons = Math.max(0, counts.salons - counts.open_salons);
  const onboardedPct =
    counts.staff > 0 ? Math.round((counts.onboarded_staff / counts.staff) * 100) : 0;

  const cities = useMemo(() => {
    const set = new Set<string>(['Abuja', 'Lagos', 'Port Harcourt']);
    if (tab === 'salons' || tab === 'dormant') {
      (items as SalonDirectoryItem[]).forEach((s) => {
        if (s.city) set.add(s.city);
      });
    }
    return Array.from(set);
  }, [items, tab]);

  const handleSalonAction = async (
    salon: SalonDirectoryItem,
    action: 'verify' | 'unverify' | 'feature' | 'unfeature' | 'suspend' | 'unsuspend'
  ) => {
    setActing(true);
    setFeedback(null);
    try {
      await performSalonAction(salon.id, action);
      setFeedback({ type: 'ok', text: `Updated ${salon.name}: ${action}.` });
      setInspectSalon(null);
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action failed',
      });
    } finally {
      setActing(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    setActing(true);
    setFeedback(null);
    try {
      if (removeTarget.kind === 'salon') {
        await deleteSalon(removeTarget.id);
      } else if (removeTarget.kind === 'user') {
        await deleteUserAccount(removeTarget.id);
      } else {
        await deleteStaffMember(removeTarget.id);
      }
      setFeedback({
        type: 'ok',
        text: `Permanently removed ${removeTarget.kind} "${removeTarget.name}".`,
      });
      setRemoveTarget(null);
      setInspectSalon(null);
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to remove record',
      });
    } finally {
      setActing(false);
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

      {/* 1. TOP KPI ROW (4 Cards matching Stitch users.html) */}
      <section
        aria-label="Directory KPIs"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 2xl:grid-cols-4 gap-lg items-stretch"
      >
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">Total Clients</span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              Live D1
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {counts.clients.toLocaleString()}
          </p>
          {onOpenUsers ? (
            <button
              type="button"
              onClick={onOpenUsers}
              className="text-left font-label text-label-sm text-primary hover:underline"
            >
              View All Users →
            </button>
          ) : (
            <p className="font-body text-body-sm text-on-surface-variant">
              Registered customer accounts
            </p>
          )}
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Registered Salons
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              {counts.open_salons} Open
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {counts.salons.toLocaleString()}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {counts.open_salons} Open • {closedSalons} Closed
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Registered Staff
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm tabular-nums shrink-0">
              {onboardedPct}% onboarded
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {counts.staff.toLocaleString()}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {counts.onboarded_staff} Onboarded •{' '}
            {Math.max(0, counts.staff - counts.onboarded_staff)} Pending Code
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Dormant Salons
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums shrink-0">
              0 services
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {counts.dormant_salons.toLocaleString()}
          </p>
          <button
            type="button"
            onClick={() => {
              onTabChange('dormant');
              setPage(1);
            }}
            className="text-left font-label text-label-sm text-primary hover:underline"
          >
            Inspect Dormant →
          </button>
        </article>
      </section>

      {/* 2. MAIN DIRECTORY CARD */}
      <section>
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-md pb-md border-b border-outline">
            <div
              role="tablist"
              aria-label="Salon directory views"
              className="inline-flex flex-wrap items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs"
            >
              <button
                role="tab"
                type="button"
                aria-selected={tab === 'salons' && bankFilter !== 'missing'}
                onClick={() => {
                  onTabChange('salons');
                  if (bankFilter === 'missing') onBankFilterChange('all');
                  setPage(1);
                }}
                className={`px-md py-xs rounded-full font-label text-label-md transition-colors duration-state-change ${
                  tab === 'salons' && bankFilter !== 'missing'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                All Salons ({counts.salons})
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={tab === 'dormant'}
                onClick={() => {
                  onTabChange('dormant');
                  setPage(1);
                }}
                className={`px-md py-xs rounded-full font-label text-label-md transition-colors duration-state-change ${
                  tab === 'dormant'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Dormant Salons ({counts.dormant_salons})
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={tab === 'salons' && bankFilter === 'missing'}
                onClick={() => {
                  onTabChange('salons');
                  onBankFilterChange('missing');
                  setPage(1);
                }}
                className={`px-md py-xs rounded-full font-label text-label-md transition-colors duration-state-change ${
                  tab === 'salons' && bankFilter === 'missing'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Missing Payout Wallet
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-sm">
              {(tab === 'salons' || tab === 'dormant') && (
                <>
                  <FilterSelect
                    ariaLabel="Filter by status"
                    value={statusFilter}
                    onChange={(next) => {
                      onStatusFilterChange(next);
                      setPage(1);
                    }}
                    options={[
                      { value: 'all', label: 'Status: All' },
                      { value: 'open', label: 'Status: Open' },
                      { value: 'closed', label: 'Status: Closed' },
                      { value: 'suspended', label: 'Status: Suspended' },
                    ]}
                  />

                  <FilterSelect
                    ariaLabel="Filter by bank connection"
                    value={bankFilter}
                    onChange={(next) => {
                      onBankFilterChange(next);
                      setPage(1);
                    }}
                    options={[
                      { value: 'all', label: 'Bank: All' },
                      { value: 'connected', label: 'Bank: Connected' },
                      { value: 'missing', label: 'Bank: Missing' },
                    ]}
                  />

                  <FilterSelect
                    ariaLabel="Filter by city"
                    value={cityFilter}
                    onChange={(next) => {
                      onCityFilterChange(next);
                      setPage(1);
                    }}
                    options={[
                      { value: 'all', label: 'City: All' },
                      ...cities.map((c) => ({ value: c.toLowerCase(), label: c })),
                    ]}
                  />
                </>
              )}

              <button
                type="button"
                onClick={() =>
                  onOpenBroadcast(
                    tab === 'dormant'
                      ? 'dormant_salons'
                      : tab === 'clients'
                        ? 'all_clients'
                        : tab === 'staff'
                          ? 'all_staff'
                          : 'all_salons'
                  )
                }
                className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface-subtle border border-outline hover:bg-surface-muted font-label text-label-sm text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  campaign
                </span>
                <span>Broadcast</span>
              </button>
            </div>
          </header>

          {/* TABLE CONTENT */}
          <div tabIndex={0} role="region" aria-label="Users and salons directory table" className="table-scroll-region">
            {(!isCurrentTabData || (loading && items.length === 0)) ? (
              <div className="py-xl text-on-surface-variant font-body text-body-md">
                Loading {tab}…
              </div>
            ) : tab === 'clients' ? (
              <table className="w-full min-w-[1120px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline">
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Client Name
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Phone
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Email
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      OTP Status
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Bookings
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Total Spent
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Joined
                    </th>
                    <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline font-body text-body-md">
                  {pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-xl text-on-surface-variant">
                        No clients found.
                      </td>
                    </tr>
                  ) : (
                    (pagedItems as ClientDirectoryItem[]).map((c) => (
                      <tr key={c.id}>
                        <td className="py-md pr-lg font-medium text-on-surface whitespace-nowrap">
                          {c.name || 'Unnamed Client'}
                        </td>
                        <td className="py-md pr-lg text-on-surface tabular-nums whitespace-nowrap">
                          {c.phone || '—'}
                        </td>
                        <td className="py-md pr-lg text-body-sm text-on-surface-variant whitespace-nowrap">
                          {c.email || '—'}
                        </td>
                        <td className="py-md pr-lg whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm ${
                              c.verified
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-warning-container text-on-warning-container'
                            }`}
                          >
                            {c.verified ? 'Verified' : 'Unverified'}
                          </span>
                        </td>
                        <td className="py-md pr-lg text-right tabular-nums text-on-surface whitespace-nowrap">
                          {c.bookings_count}
                        </td>
                        <td className="py-md pr-lg text-right font-label text-label-md tabular-nums text-on-surface whitespace-nowrap">
                          {formatNaira(c.total_spent)}
                        </td>
                        <td className="py-md pr-lg text-right text-on-surface-variant tabular-nums whitespace-nowrap">
                          {formatShortDate(c.created_at)}
                        </td>
                        <td className="py-md text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-xs">
                            <button
                              type="button"
                              onClick={() =>
                                onMessagePeer({
                                  id: c.id,
                                  name: c.name || c.email || c.phone || 'Client',
                                  role: 'client',
                                })
                              }
                              className="relative inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted transition-colors"
                            >
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                chat_bubble
                              </span>
                              <span>Message</span>
                              {(unreadByPeer[c.id] || 0) > 0 && (
                                <span className="w-2 h-2 rounded-full bg-error shrink-0" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRemoveTarget({
                                  kind: 'user',
                                  id: c.id,
                                  name: c.name || c.email || c.phone || 'Client',
                                })
                              }
                              className="px-md py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm hover:opacity-90"
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : tab === 'staff' ? (
              <table className="w-full min-w-[1040px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline">
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Staff Member
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Salon &amp; City
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Login Code
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Onboarding
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Completed / Rating
                    </th>
                    <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline font-body text-body-md">
                  {pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-xl text-on-surface-variant">
                        No staff members registered yet.
                      </td>
                    </tr>
                  ) : (
                    (pagedItems as StaffDirectoryItem[]).map((st) => (
                      <tr key={st.id}>
                        <td className="py-md pr-lg whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-medium text-on-surface">{st.name}</span>
                            <span className="text-body-sm text-on-surface-variant">
                              {st.title || st.phone || 'Specialist'}
                            </span>
                          </div>
                        </td>
                        <td className="py-md pr-lg whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-on-surface">{st.business_name || '—'}</span>
                            <span className="text-body-sm text-on-surface-variant">
                              {st.city || 'Nigeria'}
                            </span>
                          </div>
                        </td>
                        <td className="py-md pr-lg font-mono text-[13px] font-semibold text-on-surface whitespace-nowrap">
                          {st.login_code || '—'}
                        </td>
                        <td className="py-md pr-lg whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm ${
                              st.onboarded
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-warning-container text-on-warning-container'
                            }`}
                          >
                            {st.onboarded ? 'Onboarded' : 'Pending Code'}
                          </span>
                        </td>
                        <td className="py-md pr-lg text-right tabular-nums whitespace-nowrap">
                          <div className="inline-flex items-center gap-sm">
                            <span className="font-label text-label-md text-on-surface">
                              {st.completed_bookings} jobs
                            </span>
                            {st.rating !== null && (
                              <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                                ★ {st.rating}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-md text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-xs">
                            <button
                              type="button"
                              onClick={() =>
                                onMessagePeer({
                                  id: st.id,
                                  name: st.name,
                                  role: 'staff',
                                })
                              }
                              className="relative inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted transition-colors"
                            >
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                chat_bubble
                              </span>
                              <span>Message</span>
                              {(unreadByPeer[st.id] || 0) > 0 && (
                                <span className="w-2 h-2 rounded-full bg-error shrink-0" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setRemoveTarget({ kind: 'staff', id: st.id, name: st.name })
                              }
                              className="px-md py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm hover:opacity-90"
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[1340px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline">
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Salon &amp; Location
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Owner
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Phone / Contact
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Live Status
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Services / Staff
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Bank Payout
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                      GMV
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Rating
                    </th>
                    <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline font-body text-body-md">
                  {pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-xl text-on-surface-variant">
                        No salons match your current filters.
                      </td>
                    </tr>
                  ) : (
                    (pagedItems as SalonDirectoryItem[]).map((salon) => {
                      const initials = (salon.name || 'S')
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase();
                      const liveState = salon.suspended
                        ? 'Suspended'
                        : salon.is_open
                          ? 'Open'
                          : 'Closed';
                      return (
                        <tr key={salon.id}>
                          <td className="py-md pr-lg min-w-[240px]">
                            <div className="flex items-center gap-md">
                              <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm shrink-0">
                                {initials}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="font-label text-label-md text-on-surface flex items-center gap-xs whitespace-nowrap">
                                  {salon.name}
                                  {salon.verified_badge ? (
                                    <span
                                      className="material-symbols-outlined text-[15px] text-success"
                                      title="Verified Salon"
                                    >
                                      verified
                                    </span>
                                  ) : null}
                                  {salon.featured ? (
                                    <span className="px-1.5 py-0.5 rounded-full bg-warning-container text-on-warning-container text-[10px]">
                                      Featured
                                    </span>
                                  ) : null}
                                </span>
                                <span className="font-body text-body-sm text-on-surface-variant truncate max-w-[230px]">
                                  {salon.address
                                    ? `${salon.address}, ${salon.city}`
                                    : salon.city || 'Nigeria'}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-md pr-lg text-on-surface font-medium whitespace-nowrap">
                            {salon.owner_name || '—'}
                          </td>
                          <td className="py-md pr-lg text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                            {salon.owner_phone || salon.owner_email || salon.phone || '—'}
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-label text-label-sm ${
                                liveState === 'Open'
                                  ? 'bg-success-container text-on-success-container'
                                  : liveState === 'Suspended'
                                    ? 'bg-error-container text-on-error-container'
                                    : 'bg-surface-muted text-on-surface-variant'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  liveState === 'Open'
                                    ? 'bg-success'
                                    : liveState === 'Suspended'
                                      ? 'bg-error'
                                      : 'bg-on-surface-variant'
                                }`}
                              />
                              {liveState}
                            </span>
                          </td>
                          <td className="py-md pr-lg text-on-surface-variant tabular-nums whitespace-nowrap">
                            {salon.services_count} services • {salon.staff_count} staff
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm ${
                                salon.bank_connected
                                  ? 'bg-success-container text-on-success-container'
                                  : 'bg-warning-container text-on-warning-container'
                              }`}
                            >
                              {salon.bank_connected ? 'Connected' : 'Not Connected'}
                            </span>
                          </td>
                          <td className="py-md pr-lg text-right font-label text-label-md text-on-surface tabular-nums whitespace-nowrap">
                            {formatNaira(salon.gmv)}
                          </td>
                          <td className="py-md pr-lg text-right tabular-nums whitespace-nowrap">
                            {salon.rating !== null ? (
                              <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                                ★ {salon.rating}
                              </span>
                            ) : (
                              <span className="text-on-surface-variant">—</span>
                            )}
                          </td>
                          <td className="py-md text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-xs">
                              {(salon.owner_phone || salon.phone) && (
                                <a
                                  href={`tel:${salon.owner_phone || salon.phone}`}
                                  title={`Call ${salon.name}`}
                                  aria-label={`Call ${salon.name}`}
                                  className="w-8 h-8 rounded-full border border-outline bg-surface hover:bg-surface-muted inline-flex items-center justify-center text-on-surface transition-colors"
                                >
                                  <span className="material-symbols-outlined text-[15px]">call</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onMessagePeer({
                                    id: salon.id,
                                    name: salon.name,
                                    role: 'business',
                                    prefill:
                                      tab === 'dormant' || salon.services_count === 0
                                        ? DORMANT_PREFILL
                                        : undefined,
                                  })
                                }
                                className="relative inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90 transition-opacity"
                              >
                                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                  chat_bubble
                                </span>
                                <span>Message</span>
                                {(unreadByPeer[salon.id] || 0) > 0 && (
                                  <span className="w-2 h-2 rounded-full bg-error shrink-0" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setInspectSalon(salon)}
                                className="px-md py-xs rounded-full bg-surface border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted transition-colors"
                              >
                                Inspect
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination Bar */}
          <footer className="pt-md border-t border-outline flex flex-wrap items-center justify-between gap-md">
            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              Showing {items.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, items.length)} of {items.length} {tab}
            </span>
            <div className="inline-flex items-center gap-xs">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-md py-xs rounded-full border border-outline bg-surface text-on-surface-variant font-label text-label-sm hover:bg-surface-muted disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-md py-xs rounded-full bg-primary text-on-primary font-label text-label-sm tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-md py-xs rounded-full border border-outline bg-surface text-on-surface font-label text-label-sm hover:bg-surface-muted disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </footer>
        </article>
      </section>

      {/* 3. DORMANT SALONS ALERT SUMMARY STRIP */}
      {counts.dormant_salons > 0 && (
        <section>
          <article className="bg-surface text-on-surface border border-outline rounded-card p-xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-wrap items-center justify-between gap-md">
            <div className="flex items-center gap-md">
              <div className="w-10 h-10 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  notifications_active
                </span>
              </div>
              <div className="flex flex-col">
                <h2 className="font-title text-title-md text-on-surface">Dormant Salons Alert</h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {counts.dormant_salons} registered salon
                  {counts.dormant_salons === 1 ? '' : 's'} haven&apos;t published an active service
                  yet.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-sm shrink-0">
              <button
                type="button"
                onClick={() => onOpenBroadcast('dormant_salons')}
                className="inline-flex items-center justify-center gap-sm px-xl py-sm rounded-full bg-surface border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  campaign
                </span>
                <span>Message All Dormant</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onTabChange('dormant');
                  setPage(1);
                }}
                className="inline-flex items-center justify-center gap-sm px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-opacity"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  visibility
                </span>
                <span>View Dormant Salons</span>
              </button>
            </div>
          </article>
        </section>
      )}

      {/* SALON INSPECTOR MODAL DIALOG */}
      <ModalDialog
        open={Boolean(inspectSalon)}
        onClose={() => setInspectSalon(null)}
        title={inspectSalon?.name || 'Salon Details'}
        subtitle={
          inspectSalon
            ? `${inspectSalon.category || 'Beauty & Grooming'} • ${inspectSalon.city || 'Nigeria'}`
            : undefined
        }
      >
        {inspectSalon && (
          <div className="flex flex-col gap-lg">
            {inspectSalon.photos.length > 0 && (
              <div className="grid grid-cols-3 gap-sm">
                {inspectSalon.photos.slice(0, 3).map((src, i) => (
                  <a
                    key={i}
                    href={src}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-md border border-outline bg-surface-subtle overflow-hidden h-28"
                  >
                    <img
                      src={src}
                      alt={`${inspectSalon.name} photo ${i + 1}`}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-full h-28 object-cover"
                    />
                  </a>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-md p-lg rounded-md bg-surface-subtle border border-outline font-body text-body-md">
              <div>
                <p className="text-body-sm text-on-surface-variant">Owner</p>
                <p className="font-medium text-on-surface">{inspectSalon.owner_name || '—'}</p>
                <p className="text-body-sm text-on-surface-variant">
                  {inspectSalon.owner_phone || inspectSalon.owner_email || '—'}
                </p>
              </div>
              <div>
                <p className="text-body-sm text-on-surface-variant">Performance</p>
                <p className="font-medium text-on-surface tabular-nums">
                  {formatNaira(inspectSalon.gmv)} GMV
                </p>
                <p className="text-body-sm text-on-surface-variant tabular-nums">
                  {inspectSalon.bookings_count} bookings • {inspectSalon.services_count} services •{' '}
                  {inspectSalon.staff_count} staff
                </p>
              </div>
              <div>
                <p className="text-body-sm text-on-surface-variant">Address</p>
                <p className="text-on-surface">{inspectSalon.address || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-body-sm text-on-surface-variant">Bank Payout</p>
                <p className="font-label text-label-md text-on-surface">
                  {inspectSalon.bank_connected ? 'Bank Connected' : 'Missing Bank Account'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-sm pt-md border-t border-outline">
              <button
                type="button"
                disabled={acting}
                onClick={() =>
                  setRemoveTarget({
                    kind: 'salon',
                    id: inspectSalon.id,
                    name: inspectSalon.name,
                  })
                }
                className="px-lg py-sm rounded-full bg-error-container text-on-error-container font-label text-label-md hover:opacity-90 disabled:opacity-50"
              >
                Delete Salon
              </button>

              <div className="flex flex-wrap items-center gap-sm">
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => {
                    const targetSalon = inspectSalon;
                    setInspectSalon(null);
                    onMessagePeer({
                      id: targetSalon.id,
                      name: targetSalon.name,
                      role: 'business',
                      prefill: targetSalon.services_count === 0 ? DORMANT_PREFILL : undefined,
                    });
                  }}
                  className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    chat_bubble
                  </span>
                  <span>Message Salon</span>
                </button>

                <button
                  type="button"
                  disabled={acting}
                  onClick={() =>
                    handleSalonAction(
                      inspectSalon,
                      inspectSalon.verified_badge ? 'unverify' : 'verify'
                    )
                  }
                  className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted disabled:opacity-50"
                >
                  {inspectSalon.verified_badge ? 'Remove Verification' : 'Verify Salon'}
                </button>

                <button
                  type="button"
                  disabled={acting}
                  onClick={() =>
                    handleSalonAction(inspectSalon, inspectSalon.featured ? 'unfeature' : 'feature')
                  }
                  className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted disabled:opacity-50"
                >
                  {inspectSalon.featured ? 'Unfeature' : 'Feature Salon'}
                </button>

                <button
                  type="button"
                  disabled={acting}
                  onClick={() =>
                    handleSalonAction(
                      inspectSalon,
                      inspectSalon.suspended ? 'unsuspend' : 'suspend'
                    )
                  }
                  className={`px-xl py-sm rounded-full font-label text-label-md hover:opacity-90 disabled:opacity-50 ${
                    inspectSalon.suspended
                      ? 'bg-success text-on-success'
                      : 'bg-error text-on-error'
                  }`}
                >
                  {inspectSalon.suspended ? 'Unsuspend Salon' : 'Suspend Salon'}
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* CONFIRM PERMANENT REMOVAL DIALOG */}
      <ModalDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title={
          removeTarget?.kind === 'salon'
            ? 'Delete Salon Permanently?'
            : removeTarget?.kind === 'staff'
              ? 'Remove Staff Member?'
              : 'Remove User Account?'
        }
        subtitle={removeTarget?.name}
      >
        <div className="flex flex-col gap-lg">
          <p className="font-body text-body-md text-on-surface-variant">
            {removeTarget?.kind === 'salon'
              ? 'This permanently removes this salon along with its services, add-ons, staff roster, and payout details. This action cannot be undone.'
              : removeTarget?.kind === 'staff'
                ? 'This permanently removes this staff member and immediately revokes their staff login session.'
                : 'This permanently deletes this user account and their associated data. This action cannot be undone.'}
          </p>
          <div className="flex items-center justify-end gap-sm pt-md border-t border-outline">
            <button
              type="button"
              autoFocus
              onClick={() => setRemoveTarget(null)}
              className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={acting}
              onClick={() => void handleConfirmRemove()}
              className="px-xl py-sm rounded-full bg-error text-on-error font-label text-label-md hover:opacity-90 disabled:opacity-50"
            >
              {acting ? 'Removing…' : 'Confirm Remove'}
            </button>
          </div>
        </div>
      </ModalDialog>
    </>
  );
}
