import { useMemo, useState } from 'react';
import {
  BroadcastSegment,
  deleteStaffMember,
  deleteUserAccount,
  formatNaira,
  formatRelativeTime,
  formatShortDate,
  LeadsResponse,
  markLeadContacted,
  sendLeadSmsNudge,
  SignupLeadRow,
  UnifiedUserItem,
  UnifiedUsersResponse,
} from '../api/adminApi';
import { ChatTargetHint } from '../components/ChatDrawer';
import { ModalDialog } from '../components/ModalDialog';

export type UsersPageTab = 'all' | 'client' | 'business' | 'staff' | 'dropped';

interface UsersPageProps {
  usersData: UnifiedUsersResponse | null;
  leadsData: LeadsResponse | null;
  loading: boolean;
  tab: UsersPageTab;
  onTabChange: (tab: UsersPageTab) => void;
  leadStatus: 'open' | 'dropped' | 'contacted' | 'converted' | 'all';
  onLeadStatusChange: (s: 'open' | 'dropped' | 'contacted' | 'converted' | 'all') => void;
  onRefresh: () => void;
  onMessagePeer: (target: ChatTargetHint) => void;
  onOpenBroadcast: (segment?: BroadcastSegment) => void;
  unreadByPeer?: Record<string, number>;
}

const PAGE_SIZE = 12;

function roleBadge(role: string) {
  if (role === 'business') {
    return { label: 'Business Owner', cls: 'bg-primary-tint text-on-primary-tint' };
  }
  if (role === 'staff') {
    return { label: 'Staff', cls: 'bg-surface-muted text-on-surface' };
  }
  return { label: 'Client', cls: 'bg-success-container text-on-success-container' };
}

function initialsOf(name: string): string {
  const parts = String(name || 'TR').trim().split(/\s+/);
  return ((parts[0]?.[0] || 'T') + (parts[1]?.[0] || parts[0]?.[1] || 'R')).toUpperCase();
}

function toWhatsAppUrl(phone: string, role: string): string {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  const normalized = digits.startsWith('0') && digits.length === 11 ? `234${digits.slice(1)}` : digits;
  const text =
    role === 'business'
      ? 'Hi from TREND! We noticed you started registering your salon on TREND Partner. Need any help finishing setup? Launch is 0% commission for your first month!'
      : 'Hi from TREND! We noticed you started creating your TREND account. Need any help finishing signup?';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function UsersPage({
  usersData,
  leadsData,
  loading,
  tab,
  onTabChange,
  leadStatus,
  onLeadStatusChange,
  onRefresh,
  onMessagePeer,
  onOpenBroadcast,
  unreadByPeer = {},
}: UsersPageProps) {
  const [page, setPage] = useState(1);
  const [inspectUser, setInspectUser] = useState<UnifiedUserItem | null>(null);
  const [removeTarget, setRemoveTarget] = useState<UnifiedUserItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const counts = usersData?.counts || {
    total: 0,
    clients: 0,
    business_owners: 0,
    staff: 0,
    dropped_leads: leadsData?.summary.total_open || 0,
  };

  const userItems = usersData?.items || [];
  const leadItems = leadsData?.items || [];

  const totalCount = tab === 'dropped' ? leadItems.length : userItems.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pagedUsers = useMemo(
    () => userItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [userItems, safePage]
  );
  const pagedLeads = useMemo(
    () => leadItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [leadItems, safePage]
  );

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    setBusyId(removeTarget.id);
    setFeedback(null);
    try {
      if (removeTarget.kind === 'staff') {
        await deleteStaffMember(removeTarget.id);
      } else {
        await deleteUserAccount(removeTarget.id);
      }
      setFeedback({ type: 'ok', text: `${removeTarget.name} permanently removed.` });
      setRemoveTarget(null);
      if (inspectUser?.id === removeTarget.id) setInspectUser(null);
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to remove account',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleLeadContacted = async (lead: SignupLeadRow) => {
    setBusyId(lead.id);
    setFeedback(null);
    try {
      const next = lead.status === 'contacted' ? 'dropped' : 'contacted';
      await markLeadContacted(lead.id, next);
      setFeedback({
        type: 'ok',
        text: next === 'contacted' ? `Marked ${lead.phone || lead.email} as contacted.` : 'Reset lead to dropped.',
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update lead status',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleLeadSmsNudge = async (lead: SignupLeadRow) => {
    setBusyId(lead.id);
    setFeedback(null);
    try {
      const res = await sendLeadSmsNudge(lead.id);
      setFeedback({
        type: 'ok',
        text: `Recovery SMS sent to ${lead.phone} (status: ${res.delivery}).`,
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to send SMS nudge',
      });
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !usersData && !leadsData) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-lg">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-surface border border-outline rounded-card p-lg h-32 animate-pulse" />
        ))}
      </div>
    );
  }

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
            aria-label="Dismiss message"
            className="text-current opacity-75 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. TOP KPI ROW (5 Clickable Summary Cards) */}
      <section
        aria-label="User counts"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-lg items-stretch"
      >
        {(
          [
            {
              id: 'all' as UsersPageTab,
              title: 'All Users',
              value: counts.total,
              badge: 'Platform Total',
              badgeCls: 'bg-surface-muted text-on-surface',
              sub: 'Clients, Business Owners & Staff',
            },
            {
              id: 'client' as UsersPageTab,
              title: 'Clients',
              value: counts.clients,
              badge: 'Customers',
              badgeCls: 'bg-success-container text-on-success-container',
              sub: 'View all client profiles →',
            },
            {
              id: 'business' as UsersPageTab,
              title: 'Business Owners',
              value: counts.business_owners,
              badge: 'Salon Admins',
              badgeCls: 'bg-primary-tint text-on-primary-tint',
              sub: 'Salon owner accounts →',
            },
            {
              id: 'staff' as UsersPageTab,
              title: 'Staff',
              value: counts.staff,
              badge: 'Specialists',
              badgeCls: 'bg-surface-muted text-on-surface',
              sub: 'Salon team members →',
            },
            {
              id: 'dropped' as UsersPageTab,
              title: 'Dropped Signups',
              value: counts.dropped_leads,
              badge: 'Call Recovery',
              badgeCls: 'bg-warning-container text-on-warning-container',
              sub: 'Passed Step 1 then dropped →',
            },
          ]
        ).map((card) => {
          const active = tab === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                onTabChange(card.id);
                setPage(1);
              }}
              className={`text-left bg-surface text-on-surface border rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full transition-colors ${
                active ? 'border-primary ring-1 ring-primary' : 'border-outline hover:border-outline-strong'
              }`}
            >
              <div className="flex items-center justify-between gap-xs w-full">
                <span className="font-label text-label-sm text-on-surface-variant">
                  {card.title}
                </span>
                <span className={`inline-flex items-center px-sm py-xs rounded-full font-label text-[10px] shrink-0 ${card.badgeCls}`}>
                  {card.badge}
                </span>
              </div>
              <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
                {card.value.toLocaleString()}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">{card.sub}</p>
            </button>
          );
        })}
      </section>

      {/* 2. MAIN USERS & DROPPED LEADS TABLE CARD */}
      <section>
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-md pb-md border-b border-outline">
            <div
              role="tablist"
              aria-label="Filter users by role"
              className="inline-flex flex-wrap items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs"
            >
              {(
                [
                  { id: 'all', label: `All Users (${counts.total})` },
                  { id: 'client', label: `Clients (${counts.clients})` },
                  { id: 'business', label: `Business Owners (${counts.business_owners})` },
                  { id: 'staff', label: `Staff (${counts.staff})` },
                  { id: 'dropped', label: `Dropped Signups (${counts.dropped_leads})` },
                ] as Array<{ id: UsersPageTab; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  aria-selected={tab === t.id}
                  onClick={() => {
                    onTabChange(t.id);
                    setPage(1);
                  }}
                  className={`px-md py-xs rounded-full font-label text-label-md transition-colors ${
                    tab === t.id
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-sm">
              {tab === 'dropped' ? (
                <div className="inline-flex items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs">
                  {(['open', 'dropped', 'contacted', 'converted', 'all'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        onLeadStatusChange(s);
                        setPage(1);
                      }}
                      className={`px-sm py-xs rounded-full font-label text-[11px] capitalize transition-colors ${
                        leadStatus === s
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onOpenBroadcast(
                      tab === 'business'
                        ? 'all_salons'
                        : tab === 'staff'
                          ? 'all_staff'
                          : 'all_clients'
                    )
                  }
                  className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface-subtle border border-outline hover:bg-surface-muted font-label text-label-sm text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    campaign
                  </span>
                  <span>Broadcast</span>
                </button>
              )}
            </div>
          </header>

          {/* TABLE BODY */}
          <div tabIndex={0} role="region" aria-label="All users directory table" className="table-scroll-region">
            {tab === 'dropped' ? (
              <table className="w-full min-w-[1160px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline">
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Lead &amp; Role
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Phone
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Email
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Dropped At Step
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Status
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Last Seen
                    </th>
                    <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Direct Recovery Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline font-body text-body-md">
                  {pagedLeads.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-xl text-on-surface-variant">
                        No dropped signup leads in this filter. Whenever someone passes phone &amp; password on signup and drops off before completing onboarding, their contact appears here automatically.
                      </td>
                    </tr>
                  ) : (
                    pagedLeads.map((lead) => {
                      const badge = roleBadge(lead.role);
                      return (
                        <tr key={lead.id}>
                          <td className="py-md pr-lg whitespace-nowrap">
                            <div className="flex items-center gap-xs">
                              <span className="font-medium text-on-surface">
                                {lead.name || 'Incomplete Signup'}
                              </span>
                              <span className={`px-sm py-[2px] rounded-full font-label text-[10px] ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </div>
                          </td>
                          <td className="py-md pr-lg font-mono text-[13px] font-medium text-on-surface tabular-nums whitespace-nowrap">
                            {lead.phone || '—'}
                          </td>
                          <td className="py-md pr-lg text-body-sm text-on-surface-variant whitespace-nowrap">
                            {lead.email || '—'}
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm capitalize">
                              {lead.last_step.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm capitalize ${
                                lead.status === 'converted'
                                  ? 'bg-success-container text-on-success-container'
                                  : lead.status === 'contacted'
                                    ? 'bg-primary-tint text-on-primary-tint'
                                    : 'bg-warning-container text-on-warning-container'
                              }`}
                            >
                              {lead.status}
                            </span>
                          </td>
                          <td className="py-md pr-lg text-on-surface-variant whitespace-nowrap tabular-nums">
                            {formatRelativeTime(lead.updated_at)}
                          </td>
                          <td className="py-md text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-xs">
                              {lead.phone && (
                                <>
                                  <a
                                    href={`tel:${lead.phone}`}
                                    className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">call</span>
                                    <span>Call</span>
                                  </a>
                                  <a
                                    href={toWhatsAppUrl(lead.phone, lead.role)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm hover:opacity-90"
                                  >
                                    <span>WhatsApp</span>
                                  </a>
                                  <button
                                    type="button"
                                    disabled={busyId === lead.id}
                                    onClick={() => void handleLeadSmsNudge(lead)}
                                    className="px-sm py-xs rounded-full border border-outline bg-surface font-label text-label-sm text-on-surface hover:bg-surface-muted disabled:opacity-40"
                                  >
                                    SMS Nudge
                                  </button>
                                </>
                              )}
                              {lead.status !== 'converted' && (
                                <button
                                  type="button"
                                  disabled={busyId === lead.id}
                                  onClick={() => void handleLeadContacted(lead)}
                                  className="px-sm py-xs rounded-full border border-outline bg-surface-subtle font-label text-label-sm text-on-surface hover:bg-surface-muted disabled:opacity-40"
                                >
                                  {lead.status === 'contacted' ? 'Unmark' : 'Mark Contacted'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[1260px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline">
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      User &amp; Role
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Phone
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Email
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Location / Salon
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Status
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Activity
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
                  {pagedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-xl text-on-surface-variant">
                        No users match this filter.
                      </td>
                    </tr>
                  ) : (
                    pagedUsers.map((u) => {
                      const badge = roleBadge(u.role);
                      const locationLabel =
                        u.salon_name
                          ? [u.salon_name, u.city].filter(Boolean).join(' • ')
                          : [u.state, u.country].filter(Boolean).join(', ') || u.city || '—';
                      return (
                        <tr key={`${u.kind}-${u.id}`}>
                          <td className="py-md pr-lg min-w-[210px]">
                            <div className="flex items-center gap-sm">
                              <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm shrink-0 overflow-hidden">
                                {u.image ? (
                                  <img src={u.image} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  initialsOf(u.name)
                                )}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-xs">
                                  <span className="font-medium text-on-surface whitespace-nowrap">
                                    {u.name}
                                  </span>
                                  <span className={`px-sm py-[2px] rounded-full font-label text-[10px] shrink-0 ${badge.cls}`}>
                                    {badge.label}
                                  </span>
                                </div>
                                {u.gender && (
                                  <span className="text-body-sm text-on-surface-variant capitalize">
                                    {u.gender}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-md pr-lg text-on-surface tabular-nums whitespace-nowrap">
                            {u.phone || '—'}
                          </td>
                          <td className="py-md pr-lg text-body-sm text-on-surface-variant whitespace-nowrap">
                            {u.email || '—'}
                          </td>
                          <td className="py-md pr-lg min-w-[200px]">
                            <div className="flex flex-col">
                              <span className="text-on-surface whitespace-nowrap">{locationLabel}</span>
                              {u.address && (
                                <span className="text-body-sm text-on-surface-variant truncate max-w-[220px]">
                                  {u.address}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm ${
                                u.verified
                                  ? 'bg-success-container text-on-success-container'
                                  : 'bg-warning-container text-on-warning-container'
                              }`}
                            >
                              {u.role === 'staff'
                                ? u.onboarded
                                  ? 'Onboarded'
                                  : 'Pending Code'
                                : u.verified
                                  ? 'Verified'
                                  : 'Unverified'}
                            </span>
                          </td>
                          <td className="py-md pr-lg text-right tabular-nums whitespace-nowrap">
                            <div className="flex flex-col items-end">
                              <span className="font-label text-label-md text-on-surface">
                                {u.bookings_count} {u.role === 'staff' ? 'jobs' : 'bookings'}
                              </span>
                              {u.role !== 'staff' && (
                                <span className="text-body-sm text-on-surface-variant">
                                  {formatNaira(u.total_amount)} {u.role === 'business' ? 'GMV' : 'spent'}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-md pr-lg text-right text-on-surface-variant tabular-nums whitespace-nowrap">
                            {u.created_at ? formatShortDate(u.created_at) : '—'}
                          </td>
                          <td className="py-md text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-xs">
                              <button
                                type="button"
                                onClick={() => setInspectUser(u)}
                                className="px-md py-xs rounded-full bg-surface border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted transition-colors"
                              >
                                Inspect
                              </button>
                              {u.phone && (
                                <a
                                  href={`tel:${u.phone}`}
                                  title={`Call ${u.name}`}
                                  aria-label={`Call ${u.name}`}
                                  className="w-8 h-8 rounded-full border border-outline bg-surface hover:bg-surface-muted inline-flex items-center justify-center text-on-surface transition-colors"
                                >
                                  <span className="material-symbols-outlined text-[15px]">call</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onMessagePeer({
                                    id: u.id,
                                    name: u.salon_name || u.name,
                                    role: u.role,
                                  })
                                }
                                className="relative inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90 transition-opacity"
                              >
                                <span className="material-symbols-outlined text-[14px]">chat_bubble</span>
                                <span>Message</span>
                                {(unreadByPeer[u.id] || 0) > 0 && (
                                  <span className="w-2 h-2 rounded-full bg-error shrink-0" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setRemoveTarget(u)}
                                className="px-sm py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm hover:opacity-90"
                              >
                                Remove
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

          {/* Pagination */}
          <footer className="pt-md border-t border-outline flex flex-wrap items-center justify-between gap-md">
            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              Showing {totalCount === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, totalCount)} of {totalCount}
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

      {/* FULL USER PROFILE INSPECTOR MODAL */}
      <ModalDialog
        open={Boolean(inspectUser)}
        onClose={() => setInspectUser(null)}
        title={inspectUser?.name || 'User Profile'}
        subtitle={
          inspectUser
            ? `${roleBadge(inspectUser.role).label}${inspectUser.salon_name ? ` • ${inspectUser.salon_name}` : ''}`
            : undefined
        }
      >
        {inspectUser && (
          <div className="flex flex-col gap-lg">
            <div className="flex items-center gap-md">
              <div className="w-16 h-16 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline text-headline-md shrink-0 overflow-hidden">
                {inspectUser.image ? (
                  <img src={inspectUser.image} alt="" className="w-full h-full object-cover" />
                ) : (
                  initialsOf(inspectUser.name)
                )}
              </div>
              <div className="flex flex-col gap-xs min-w-0">
                <div className="flex items-center gap-xs flex-wrap">
                  <span className={`px-sm py-[2px] rounded-full font-label text-label-sm ${roleBadge(inspectUser.role).cls}`}>
                    {roleBadge(inspectUser.role).label}
                  </span>
                  <span
                    className={`px-sm py-[2px] rounded-full font-label text-label-sm ${
                      inspectUser.verified
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {inspectUser.verified ? 'Verified' : 'Unverified'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Joined {inspectUser.created_at ? formatShortDate(inspectUser.created_at) : '—'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md p-lg rounded-md bg-surface-subtle border border-outline font-body text-body-md">
              <div>
                <p className="text-body-sm text-on-surface-variant">Phone Number</p>
                <p className="font-medium text-on-surface tabular-nums">{inspectUser.phone || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-body-sm text-on-surface-variant">Email Address</p>
                <p className="font-medium text-on-surface break-all">{inspectUser.email || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-body-sm text-on-surface-variant">Gender</p>
                <p className="font-medium text-on-surface capitalize">{inspectUser.gender || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-body-sm text-on-surface-variant">Country &amp; State</p>
                <p className="font-medium text-on-surface">
                  {[inspectUser.state, inspectUser.country].filter(Boolean).join(', ') || inspectUser.city || 'Not provided'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-body-sm text-on-surface-variant">Residential / Business Address</p>
                <p className="font-medium text-on-surface">{inspectUser.address || 'Not provided'}</p>
              </div>
              {inspectUser.salon_name && (
                <div>
                  <p className="text-body-sm text-on-surface-variant">Linked Salon</p>
                  <p className="font-medium text-on-surface">{inspectUser.salon_name}</p>
                </div>
              )}
              {inspectUser.role === 'business' && (
                <div>
                  <p className="text-body-sm text-on-surface-variant">Payout Wallet</p>
                  <p className="font-medium text-on-surface">
                    {inspectUser.bank_connected ? 'Bank Connected' : 'Missing Payout Wallet'}
                  </p>
                </div>
              )}
              <div>
                <p className="text-body-sm text-on-surface-variant">Platform Activity</p>
                <p className="font-medium text-on-surface tabular-nums">
                  {inspectUser.bookings_count} {inspectUser.role === 'staff' ? 'completed jobs' : 'bookings'}
                  {inspectUser.role !== 'staff' ? ` • ${formatNaira(inspectUser.total_amount)}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-sm pt-md border-t border-outline">
              <button
                type="button"
                onClick={() => {
                  const u = inspectUser;
                  setInspectUser(null);
                  setRemoveTarget(u);
                }}
                className="px-lg py-sm rounded-full bg-error-container text-on-error-container font-label text-label-md hover:opacity-90"
              >
                Remove Account
              </button>
              <div className="flex flex-wrap items-center gap-sm">
                {inspectUser.phone && (
                  <a
                    href={`tel:${inspectUser.phone}`}
                    className="inline-flex items-center gap-xs px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
                  >
                    <span className="material-symbols-outlined text-[16px]">call</span>
                    <span>Call</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const u = inspectUser;
                    setInspectUser(null);
                    onMessagePeer({
                      id: u.id,
                      name: u.salon_name || u.name,
                      role: u.role,
                    });
                  }}
                  className="inline-flex items-center gap-xs px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90"
                >
                  <span className="material-symbols-outlined text-[16px]">chat_bubble</span>
                  <span>Message</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* REMOVE ACCOUNT CONFIRMATION */}
      <ModalDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title={`Remove ${removeTarget?.name || 'Account'}?`}
        subtitle="This permanently deletes the account and cannot be undone."
      >
        <div className="flex items-center justify-end gap-sm pt-md">
          <button
            type="button"
            onClick={() => setRemoveTarget(null)}
            className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={Boolean(busyId)}
            onClick={() => void handleConfirmRemove()}
            className="px-xl py-sm rounded-full bg-error text-on-error font-label text-label-md hover:opacity-90 disabled:opacity-50"
          >
            {busyId ? 'Removing…' : 'Confirm Remove'}
          </button>
        </div>
      </ModalDialog>
    </>
  );
}
