import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  AdminsListResponse,
  AdminUser,
  AuditLogsResponse,
  BookingsResponse,
  BroadcastSegment,
  clearSession,
  DateRangeDays,
  DirectoryResponse,
  DirectoryTab,
  downloadCsv,
  FeaturesResponse,
  fetchAdminConversations,
  fetchAdminMe,
  fetchAdmins,
  fetchAuditLogs,
  fetchBookings,
  fetchDirectory,
  fetchFeatures,
  fetchFunnels,
  fetchMarketplace,
  fetchModeration,
  fetchOverview,
  fetchPayments,
  fetchSignupLeads,
  fetchSystemHealth,
  fetchUnifiedUsers,
  FunnelKey,
  FunnelsResponse,
  getStoredToken,
  getStoredUser,
  isMainAdminUser,
  LeadsResponse,
  MarketplaceResponse,
  ModerationResponse,
  OverviewResponse,
  PaymentsResponse,
  RoleFilter,
  SalonDirectoryItem,
  SystemHealthResponse,
  UnifiedUsersResponse,
  UserRoleFilter,
} from './api/adminApi';
import { AdminRoute, AppShell } from './components/AppShell';
import { BroadcastModal } from './components/BroadcastModal';
import { ChatDrawer, ChatTargetHint } from './components/ChatDrawer';
import { FilterSelect } from './components/FilterSelect';
import { LoginPage } from './pages/LoginPage';
import type { UsersPageTab } from './pages/UsersPage';

const OverviewPage = lazy(() =>
  import('./pages/OverviewPage').then((m) => ({ default: m.OverviewPage }))
);
const MessagesPage = lazy(() =>
  import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage }))
);
const FunnelsPage = lazy(() =>
  import('./pages/FunnelsPage').then((m) => ({ default: m.FunnelsPage }))
);
const FeatureUsagePage = lazy(() =>
  import('./pages/FeatureUsagePage').then((m) => ({ default: m.FeatureUsagePage }))
);
const PaymentsPage = lazy(() =>
  import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage }))
);
const BookingsPage = lazy(() =>
  import('./pages/BookingsPage').then((m) => ({ default: m.BookingsPage }))
);
const MarketplaceHealthPage = lazy(() =>
  import('./pages/MarketplaceHealthPage').then((m) => ({ default: m.MarketplaceHealthPage }))
);
const UsersPage = lazy(() =>
  import('./pages/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const UsersSalonsPage = lazy(() =>
  import('./pages/UsersSalonsPage').then((m) => ({ default: m.UsersSalonsPage }))
);
const ModerationPage = lazy(() =>
  import('./pages/ModerationPage').then((m) => ({ default: m.ModerationPage }))
);
const SystemHealthPage = lazy(() =>
  import('./pages/SystemHealthPage').then((m) => ({ default: m.SystemHealthPage }))
);
const AuditLogPage = lazy(() =>
  import('./pages/AuditLogPage').then((m) => ({ default: m.AuditLogPage }))
);
const AdminAccessPage = lazy(() =>
  import('./pages/AdminAccessPage').then((m) => ({ default: m.AdminAccessPage }))
);

const POLL_INTERVAL_MS = 30_000;

const VALID_ROUTES: AdminRoute[] = [
  'overview',
  'messages',
  'funnels',
  'features',
  'payments',
  'bookings',
  'marketplace',
  'users',
  'salons',
  'moderation',
  'system',
  'audit',
  'admins',
];

function readRouteFromHash(): AdminRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase() as AdminRoute;
  return VALID_ROUTES.includes(raw) ? raw : 'overview';
}

export function App() {
  const [user, setUser] = useState<AdminUser | null>(() => {
    const token = getStoredToken();
    const u = getStoredUser();
    return token && u?.role === 'admin' ? u : null;
  });
  const [authChecked, setAuthChecked] = useState(false);

  const [route, setRouteState] = useState<AdminRoute>(() => readRouteFromHash());
  const [days, setDays] = useState<DateRangeDays>(30);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  // Route-specific filters
  const [funnelKey, setFunnelKey] = useState<FunnelKey>('client');
  const [dirTab, setDirTab] = useState<DirectoryTab>('salons');
  const [dirSearchInput, setDirSearchInput] = useState('');
  const [dirSearch, setDirSearch] = useState('');
  const [dirStatus, setDirStatus] = useState('all');
  const [dirBank, setDirBank] = useState('all');
  const [dirCity, setDirCity] = useState('all');

  const [usersTab, setUsersTab] = useState<UsersPageTab>('all');
  const [usersSearchInput, setUsersSearchInput] = useState('');
  const [usersSearch, setUsersSearch] = useState('');
  const [leadStatus, setLeadStatus] = useState<'open' | 'dropped' | 'contacted' | 'converted' | 'all'>('open');

  const [bookingsStatus, setBookingsStatus] = useState('all');
  const [bookingsSearchInput, setBookingsSearchInput] = useState('');
  const [bookingsSearch, setBookingsSearch] = useState('');

  const [auditSearchInput, setAuditSearchInput] = useState('');
  const [auditSearch, setAuditSearch] = useState('');

  const [marketCity, setMarketCity] = useState('all');
  const [modFilter, setModFilter] = useState<'pending' | 'resolved' | 'all'>('pending');
  const [healthHours, setHealthHours] = useState<1 | 24 | 168>(24);

  // Live API state
  const [overviewData, setOverviewData] = useState<OverviewResponse | null>(null);
  const [funnelsData, setFunnelsData] = useState<FunnelsResponse | null>(null);
  const [featuresData, setFeaturesData] = useState<FeaturesResponse | null>(null);
  const [paymentsData, setPaymentsData] = useState<PaymentsResponse | null>(null);
  const [bookingsData, setBookingsData] = useState<BookingsResponse | null>(null);
  const [marketplaceData, setMarketplaceData] = useState<MarketplaceResponse | null>(null);
  const [directoryData, setDirectoryData] = useState<DirectoryResponse | null>(null);
  const [unifiedUsersData, setUnifiedUsersData] = useState<UnifiedUsersResponse | null>(null);
  const [leadsData, setLeadsData] = useState<LeadsResponse | null>(null);
  const [moderationData, setModerationData] = useState<ModerationResponse | null>(null);
  const [healthData, setHealthData] = useState<SystemHealthResponse | null>(null);
  const [auditData, setAuditData] = useState<AuditLogsResponse | null>(null);
  const [adminsData, setAdminsData] = useState<AdminsListResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);

  // Monotonic sequence guard to prevent stale in-flight responses from overwriting newer tabs/filters
  const reqSeqRef = useRef(0);

  const setRoute = useCallback((next: AdminRoute) => {
    setRouteState(next);
    if (window.location.hash !== `#${next}`) {
      window.location.hash = `#${next}`;
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRouteState(readRouteFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // 300ms debounced searches
  useEffect(() => {
    const t = setTimeout(() => setDirSearch(dirSearchInput), 300);
    return () => clearTimeout(t);
  }, [dirSearchInput]);

  useEffect(() => {
    const t = setTimeout(() => setUsersSearch(usersSearchInput), 300);
    return () => clearTimeout(t);
  }, [usersSearchInput]);

  useEffect(() => {
    const t = setTimeout(() => setBookingsSearch(bookingsSearchInput), 300);
    return () => clearTimeout(t);
  }, [bookingsSearchInput]);

  useEffect(() => {
    const t = setTimeout(() => setAuditSearch(auditSearchInput), 300);
    return () => clearTimeout(t);
  }, [auditSearchInput]);

  // Global TREND Support Chat Drawer & Broadcast state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatTarget, setChatTarget] = useState<ChatTargetHint | null>(null);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastSegment, setBroadcastSegment] = useState<BroadcastSegment>('dormant_salons');
  const [totalUnreadMessages, setTotalUnreadMessages] = useState(0);
  const [unreadByPeer, setUnreadByPeer] = useState<Record<string, number>>({});

  const refreshUnreadMessages = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetchAdminConversations();
      setTotalUnreadMessages(res.total_unread || 0);
      setUnreadByPeer(res.unread_by_peer || {});
    } catch {
      // Non-fatal background poll
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void refreshUnreadMessages();
    const timer = window.setInterval(() => void refreshUnreadMessages(), 15000);
    return () => window.clearInterval(timer);
  }, [user, refreshUnreadMessages]);

  const openChatWithPeer = useCallback((target: ChatTargetHint) => {
    setChatTarget(target);
    setChatOpen(true);
  }, []);

  const openBroadcastModal = useCallback((segment: BroadcastSegment = 'dormant_salons') => {
    setBroadcastSegment(segment);
    setBroadcastOpen(true);
  }, []);

  const handleLogout = useCallback(() => {
    clearSession();
    setUser(null);
    setChatOpen(false);
    setChatTarget(null);
    setBroadcastOpen(false);
    setTotalUnreadMessages(0);
    setUnreadByPeer({});
    setRoute('overview');
    setOverviewData(null);
    setFunnelsData(null);
    setFeaturesData(null);
    setPaymentsData(null);
    setBookingsData(null);
    setMarketplaceData(null);
    setDirectoryData(null);
    setModerationData(null);
    setHealthData(null);
    setAuditData(null);
    setAdminsData(null);
  }, [setRoute]);

  // Validate stored token on mount
  useEffect(() => {
    let active = true;
    const token = getStoredToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    fetchAdminMe()
      .then((me) => {
        if (!active) return;
        if (me.role !== 'admin') {
          clearSession();
          setUser(null);
        } else {
          setUser(me);
        }
      })
      .catch(() => {
        if (!active) return;
        clearSession();
        setUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadActiveRouteData = useCallback(async () => {
    if (!user) return;
    const mySeq = ++reqSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      if (route === 'overview') {
        const res = await fetchOverview(days, roleFilter);
        if (reqSeqRef.current !== mySeq) return;
        setOverviewData(res);
      } else if (route === 'funnels') {
        const [res, leads] = await Promise.all([
          fetchFunnels(days, funnelKey),
          fetchSignupLeads('open', 'all', '').catch(() => null),
        ]);
        if (reqSeqRef.current !== mySeq) return;
        setFunnelsData(res);
        if (leads) setLeadsData(leads);
      } else if (route === 'features') {
        const res = await fetchFeatures(days, roleFilter);
        if (reqSeqRef.current !== mySeq) return;
        setFeaturesData(res);
      } else if (route === 'payments') {
        const res = await fetchPayments(days, 'all');
        if (reqSeqRef.current !== mySeq) return;
        setPaymentsData(res);
      } else if (route === 'bookings') {
        const res = await fetchBookings(bookingsStatus, bookingsSearch);
        if (reqSeqRef.current !== mySeq) return;
        setBookingsData(res);
      } else if (route === 'marketplace') {
        const res = await fetchMarketplace(days, marketCity);
        if (reqSeqRef.current !== mySeq) return;
        setMarketplaceData(res);
      } else if (route === 'users') {
        if (usersTab === 'dropped') {
          const [uRes, lRes] = await Promise.all([
            fetchUnifiedUsers('all', ''),
            fetchSignupLeads(leadStatus, 'all', usersSearch),
          ]);
          if (reqSeqRef.current !== mySeq) return;
          setUnifiedUsersData(uRes);
          setLeadsData(lRes);
        } else {
          const res = await fetchUnifiedUsers(usersTab as UserRoleFilter, usersSearch);
          if (reqSeqRef.current !== mySeq) return;
          setUnifiedUsersData(res);
        }
      } else if (route === 'salons') {
        const res = await fetchDirectory({
          tab: dirTab === 'dormant' ? 'dormant' : 'salons',
          q: dirSearch,
          status: dirStatus,
          bank: dirBank,
          city: dirCity,
        });
        if (reqSeqRef.current !== mySeq) return;
        setDirectoryData(res);
      } else if (route === 'moderation') {
        const res = await fetchModeration(days, modFilter);
        if (reqSeqRef.current !== mySeq) return;
        setModerationData(res);
      } else if (route === 'system') {
        const res = await fetchSystemHealth(healthHours);
        if (reqSeqRef.current !== mySeq) return;
        setHealthData(res);
      } else if (route === 'audit') {
        const res = await fetchAuditLogs(auditSearch, 100);
        if (reqSeqRef.current !== mySeq) return;
        setAuditData(res);
      } else if (route === 'admins') {
        if (!isMainAdminUser(user)) {
          setRoute('overview');
          return;
        }
        const res = await fetchAdmins();
        if (reqSeqRef.current !== mySeq) return;
        setAdminsData(res);
      }
      if (reqSeqRef.current === mySeq) {
        setLastSynced(new Date());
      }
    } catch (err) {
      if (reqSeqRef.current !== mySeq) return;
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        handleLogout();
        return;
      }
      if (e.status === 403 && route === 'admins') {
        setRoute('overview');
        return;
      }
      setError(e.message || 'Failed to sync dashboard data');
    } finally {
      if (reqSeqRef.current === mySeq) {
        setLoading(false);
      }
    }
  }, [
    user,
    route,
    days,
    roleFilter,
    funnelKey,
    bookingsStatus,
    bookingsSearch,
    marketCity,
    dirTab,
    dirSearch,
    dirStatus,
    dirBank,
    dirCity,
    usersTab,
    usersSearch,
    leadStatus,
    modFilter,
    healthHours,
    auditSearch,
    handleLogout,
    setRoute,
  ]);

  useEffect(() => {
    if (!user) return;
    void loadActiveRouteData();
    const timer = setInterval(() => {
      void loadActiveRouteData();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [user, loadActiveRouteData]);

  const handleExportCsv = useCallback(() => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (route === 'overview' && overviewData) {
      downloadCsv(
        `trend-overview-${days}d-${stamp}.csv`,
        ['Date', 'App Opens', 'Active Users', 'Signups'],
        overviewData.timeseries.map((t) => [t.date, t.opens, t.active_users, t.signups])
      );
    } else if (route === 'funnels' && funnelsData) {
      downloadCsv(
        `trend-funnel-${funnelKey}-${days}d-${stamp}.csv`,
        ['Step', 'Label', 'Screen', 'Users', 'Step Conversion %', 'Overall Conversion %', 'Drop-off %'],
        funnelsData.steps.map((s, idx) => [
          idx + 1,
          s.label,
          s.screen,
          s.count,
          s.step_conversion_pct,
          s.overall_conversion_pct,
          s.dropoff_pct,
        ])
      );
    } else if (route === 'features' && featuresData) {
      downloadCsv(
        `trend-features-${days}d-${stamp}.csv`,
        ['Feature', 'Initiated', 'Completed', 'Completion %', 'Summary'],
        featuresData.adoption.map((a) => [a.label, a.initiated, a.completed, a.pct, a.sub])
      );
    } else if (route === 'payments' && paymentsData) {
      downloadCsv(
        `trend-payments-${days}d-${stamp}.csv`,
        ['Date', 'Salon', 'Payer', 'Kind', 'Method', 'Amount (NGN)', 'Status', 'Reference'],
        paymentsData.payments.map((p) => [
          p.created_at,
          p.business_name || '',
          p.payer_name || '',
          p.kind,
          p.method,
          p.amount,
          p.status,
          p.reference || '',
        ])
      );
    } else if (route === 'bookings' && bookingsData) {
      downloadCsv(
        `trend-bookings-${stamp}.csv`,
        ['Date', 'Time', 'Client', 'Salon', 'Service', 'Staff', 'Price (NGN)', 'Status'],
        bookingsData.items.map((b) => [
          b.date,
          b.start_time,
          b.client_name || '',
          b.salon_name || '',
          b.service_name || '',
          b.staff_name || '',
          b.price,
          b.status,
        ])
      );
    } else if (route === 'marketplace' && marketplaceData) {
      downloadCsv(
        `trend-marketplace-categories-${days}d-${stamp}.csv`,
        ['Category', 'Active Salons', 'Bookings', 'Status'],
        marketplaceData.categories.map((c) => [c.category, c.salons, c.bookings, c.status])
      );
    } else if (route === 'users') {
      if (usersTab === 'dropped' && leadsData) {
        downloadCsv(
          `trend-dropped-signups-${stamp}.csv`,
          ['Role', 'Phone', 'Email', 'Name', 'Dropped Step', 'Status', 'Last Seen'],
          leadsData.items.map((l) => [l.role, l.phone, l.email, l.name, l.last_step, l.status, l.updated_at])
        );
      } else if (unifiedUsersData) {
        downloadCsv(
          `trend-users-${usersTab}-${stamp}.csv`,
          ['Name', 'Role', 'Phone', 'Email', 'Gender', 'Country', 'State', 'Address', 'Salon', 'Verified', 'Bookings', 'Total (NGN)', 'Joined'],
          unifiedUsersData.items.map((u) => [
            u.name,
            u.role,
            u.phone,
            u.email,
            u.gender,
            u.country,
            u.state,
            u.address,
            u.salon_name || '',
            u.verified ? 'Yes' : 'No',
            u.bookings_count,
            u.total_amount,
            u.created_at || '',
          ])
        );
      }
    } else if (route === 'salons' && directoryData) {
      downloadCsv(
        `trend-salons-${dirTab}-${stamp}.csv`,
        ['Salon', 'City', 'Owner', 'Phone', 'Open', 'Suspended', 'Services', 'Staff', 'Bank Connected', 'GMV (NGN)', 'Rating'],
        (directoryData.items as SalonDirectoryItem[]).map((s) => [
          s.name,
          s.city,
          s.owner_name || '',
          s.owner_phone || s.phone || '',
          s.is_open ? 'Open' : 'Closed',
          s.suspended ? 'Yes' : 'No',
          s.services_count,
          s.staff_count,
          s.bank_connected ? 'Yes' : 'No',
          s.gmv,
          s.rating ?? '',
        ])
      );
    } else if (route === 'audit' && auditData) {
      downloadCsv(
        `trend-audit-log-${stamp}.csv`,
        ['Timestamp', 'Admin', 'Action', 'Target Type', 'Target ID', 'Details'],
        auditData.items.map((a) => [
          a.created_at,
          a.admin_email,
          a.action,
          a.target_type,
          a.target_id,
          a.details,
        ])
      );
    }
  }, [
    route,
    days,
    funnelKey,
    dirTab,
    overviewData,
    funnelsData,
    featuresData,
    paymentsData,
    bookingsData,
    marketplaceData,
    directoryData,
    unifiedUsersData,
    leadsData,
    usersTab,
    auditData,
  ]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center font-label text-label-md text-on-surface-variant">
        Loading TREND Admin Console…
      </div>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={(u) => setUser(u)} />;
  }

  const headerMeta: Record<AdminRoute, { title: string; subtitle: string }> = {
    overview: {
      title: 'Analytics Overview',
      subtitle: 'Real-time platform monitoring across Clients, Businesses & Staff',
    },
    messages: {
      title: 'Messages & Reports Hub',
      subtitle: 'WhatsApp-style inbox for Clients, Salon Admins, Staff, Incoming Reports & Internal Admin Team',
    },
    funnels: {
      title: 'Funnels & Drop-off',
      subtitle: 'Screen-by-screen conversion, step drop-offs & exit diagnostics',
    },
    features: {
      title: 'Feature Usage & Engagement',
      subtitle: 'Feature adoption, tutorial completion & retention cohorts',
    },
    payments: {
      title: 'Payments & Payouts',
      subtitle: 'Gross payment volume, 10% commission revenue & salon settlement ledger',
    },
    bookings: {
      title: 'Bookings Explorer',
      subtitle: 'Inspect, search, and manage every appointment across the platform',
    },
    marketplace: {
      title: 'Marketplace Health',
      subtitle: 'Booking acceptance, cancellations, zero-result demand & top salons',
    },
    users: {
      title: 'Users Directory',
      subtitle: 'All Clients, Business Owners, Staff & Dropped Signup Leads with full profile inspection',
    },
    salons: {
      title: 'Salons',
      subtitle: 'Inspect, verify, feature, suspend, and message active, dormant & unbanked salons',
    },
    moderation: {
      title: 'Moderation & Reports',
      subtitle: 'Reported reviews, portfolio photo moderation & account deletion reasons',
    },
    system: {
      title: 'System Health & Alerts',
      subtitle: 'Cloudflare Worker latency, Termii/Brevo delivery & automated Brevo alerts',
    },
    audit: {
      title: 'Audit Log',
      subtitle: 'Chronological accountability trail across all console admins',
    },
    admins: {
      title: 'Admin Access',
      subtitle: 'Main Admin exclusive — add, suspend, reset, or remove console admins',
    },
  };

  const lastSyncedLabel = lastSynced
    ? lastSynced.toLocaleTimeString('en-NG', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
    : 'just now';

  const headerExtra =
    route === 'users' ? (
      <div className="relative">
        <span
          className="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={usersSearchInput}
          onChange={(e) => setUsersSearchInput(e.target.value)}
          placeholder="Search user, phone, email, city, gender..."
          aria-label="Search users"
          className="pl-3xl pr-lg py-sm rounded-full bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0 w-80 max-w-full"
        />
      </div>
    ) : route === 'salons' ? (
      <div className="relative">
        <span
          className="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={dirSearchInput}
          onChange={(e) => setDirSearchInput(e.target.value)}
          placeholder="Search salon name, owner, phone, city..."
          aria-label="Search salons"
          className="pl-3xl pr-lg py-sm rounded-full bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0 w-80 max-w-full"
        />
      </div>
    ) : route === 'bookings' ? (
      <div className="relative">
        <span
          className="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={bookingsSearchInput}
          onChange={(e) => setBookingsSearchInput(e.target.value)}
          placeholder="Search client, salon, service..."
          aria-label="Search bookings"
          className="pl-3xl pr-lg py-sm rounded-full bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0 w-72 max-w-full"
        />
      </div>
    ) : route === 'audit' ? (
      <div className="relative">
        <span
          className="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={auditSearchInput}
          onChange={(e) => setAuditSearchInput(e.target.value)}
          placeholder="Filter by admin email or action..."
          aria-label="Filter audit logs"
          className="pl-3xl pr-lg py-sm rounded-full bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0 w-72 max-w-full"
        />
      </div>
    ) : route === 'marketplace' ? (
      <FilterSelect
        ariaLabel="Filter marketplace by city"
        value={marketCity}
        onChange={setMarketCity}
        variant="surface"
        options={[
          { value: 'all', label: 'All Cities' },
          { value: 'abuja', label: 'Abuja' },
          { value: 'lagos', label: 'Lagos' },
          { value: 'port harcourt', label: 'Port Harcourt' },
        ]}
      />
    ) : undefined;

  const pendingReportsBadge =
    moderationData?.kpis.pending_total_reports ??
    moderationData?.kpis.pending_reviews ??
    overviewData?.kpis.pending_reports_count ??
    0;

  return (
    <AppShell
      activeRoute={route}
      onNavigate={setRoute}
      title={headerMeta[route].title}
      subtitle={headerMeta[route].subtitle}
      user={user}
      onLogout={handleLogout}
      pendingReportsCount={pendingReportsBadge}
      lastSyncedLabel={lastSyncedLabel}
      isRefreshing={loading}
      onManualRefresh={() => void loadActiveRouteData()}
      showRoleFilter={route === 'overview' || route === 'features'}
      roleFilter={roleFilter}
      onRoleFilterChange={setRoleFilter}
      showDateRange={
        route === 'overview' ||
        route === 'funnels' ||
        route === 'features' ||
        route === 'payments' ||
        route === 'marketplace' ||
        route === 'moderation'
      }
      days={days}
      onDaysChange={setDays}
      onExportCsv={
        route === 'overview' ||
        route === 'funnels' ||
        route === 'features' ||
        route === 'payments' ||
        route === 'bookings' ||
        route === 'marketplace' ||
        route === 'users' ||
        route === 'salons' ||
        route === 'audit'
          ? handleExportCsv
          : undefined
      }
      unreadMessagesCount={totalUnreadMessages}
      onOpenReplies={() => {
        setChatTarget(null);
        setChatOpen(true);
      }}
      headerRightExtra={headerExtra}
    >
      {error && (
        <div
          role="alert"
          className="px-lg py-md rounded-md bg-error-container text-on-error-container font-label text-label-md flex items-center justify-between gap-md"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadActiveRouteData()}
            className="underline font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      <Suspense
        fallback={
          <div className="bg-surface border border-outline rounded-card p-2xl text-on-surface-variant font-body text-body-md animate-pulse">
            Loading section…
          </div>
        }
      >
        {route === 'overview' && (
          <OverviewPage data={overviewData} loading={loading} onNavigate={setRoute} />
        )}

      {route === 'messages' && (
        <MessagesPage
          onUnreadChange={refreshUnreadMessages}
          onOpenBroadcast={openBroadcastModal}
        />
      )}

      {route === 'funnels' && (
        <FunnelsPage
          activeFunnel={funnelKey}
          onFunnelChange={setFunnelKey}
          data={funnelsData}
          leadsData={leadsData}
          loading={loading}
          onOpenDroppedLeads={() => {
            setUsersTab('dropped');
            setRoute('users');
          }}
        />
      )}

      {route === 'features' && <FeatureUsagePage data={featuresData} loading={loading} />}

      {route === 'payments' && (
        <PaymentsPage
          data={paymentsData}
          loading={loading}
          isMainAdmin={isMainAdminUser(user)}
          onRefresh={() => void loadActiveRouteData()}
          onMessagePeer={openChatWithPeer}
          onOpenBroadcast={openBroadcastModal}
        />
      )}

      {route === 'bookings' && (
        <BookingsPage
          data={bookingsData}
          loading={loading}
          statusFilter={bookingsStatus}
          onStatusFilterChange={setBookingsStatus}
          onRefresh={() => void loadActiveRouteData()}
          onMessagePeer={openChatWithPeer}
        />
      )}

      {route === 'marketplace' && (
        <MarketplaceHealthPage data={marketplaceData} loading={loading} />
      )}

      {route === 'users' && (
        <UsersPage
          usersData={unifiedUsersData}
          leadsData={leadsData}
          loading={loading}
          tab={usersTab}
          onTabChange={setUsersTab}
          leadStatus={leadStatus}
          onLeadStatusChange={setLeadStatus}
          onRefresh={() => void loadActiveRouteData()}
          onMessagePeer={openChatWithPeer}
          onOpenBroadcast={openBroadcastModal}
          unreadByPeer={unreadByPeer}
        />
      )}

      {route === 'salons' && (
        <UsersSalonsPage
          data={directoryData}
          loading={loading}
          tab={dirTab === 'dormant' ? 'dormant' : 'salons'}
          onTabChange={(next) => setDirTab(next === 'dormant' ? 'dormant' : 'salons')}
          statusFilter={dirStatus}
          onStatusFilterChange={setDirStatus}
          bankFilter={dirBank}
          onBankFilterChange={setDirBank}
          cityFilter={dirCity}
          onCityFilterChange={setDirCity}
          onRefresh={() => void loadActiveRouteData()}
          onMessagePeer={openChatWithPeer}
          onOpenBroadcast={openBroadcastModal}
          onOpenUsers={() => {
            setUsersTab('client');
            setRoute('users');
          }}
          unreadByPeer={unreadByPeer}
        />
      )}

      {route === 'moderation' && (
        <ModerationPage
          data={moderationData}
          loading={loading}
          filter={modFilter}
          onFilterChange={setModFilter}
          onRefresh={() => void loadActiveRouteData()}
          onMessagePeer={openChatWithPeer}
          onOpenMessagesHub={() => setRoute('messages')}
        />
      )}

      {route === 'system' && (
        <SystemHealthPage
          data={healthData}
          loading={loading}
          hours={healthHours}
          onHoursChange={setHealthHours}
          onRefresh={() => void loadActiveRouteData()}
        />
      )}

      {route === 'audit' && <AuditLogPage data={auditData} loading={loading} />}

        {route === 'admins' && isMainAdminUser(user) && (
          <AdminAccessPage
            data={adminsData}
            loading={loading}
            onRefresh={() => void loadActiveRouteData()}
          />
        )}
      </Suspense>

      <ChatDrawer
        open={chatOpen}
        target={chatTarget}
        onSelectTarget={setChatTarget}
        onClose={() => setChatOpen(false)}
        onUnreadChange={refreshUnreadMessages}
      />

      <BroadcastModal
        open={broadcastOpen}
        defaultSegment={broadcastSegment}
        onClose={() => setBroadcastOpen(false)}
        onSent={refreshUnreadMessages}
      />
    </AppShell>
  );
}
export default App;
