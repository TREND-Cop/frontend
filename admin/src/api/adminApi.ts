export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://backend.trend-api.workers.dev'
).replace(/\/+$/, '');

const TOKEN_STORAGE_KEY = 'trend_admin_jwt';
const USER_STORAGE_KEY = 'trend_admin_user';

export const MAIN_ADMIN_EMAIL = 'gchigozie335@gmail.com';

export interface AdminUser {
  id: string;
  role: string;
  name: string;
  email: string;
  is_main_admin?: boolean;
  last_login_at?: string | null;
  created_at?: string | null;
}

export function isMainAdminUser(user: AdminUser | null | undefined): boolean {
  return Boolean(
    user &&
      user.is_main_admin === true &&
      String(user.email || '').trim().toLowerCase() === MAIN_ADMIN_EMAIL
  );
}

export interface AdminAccountRow {
  id: string;
  name: string;
  email: string;
  is_main_admin: boolean;
  active: boolean;
  created_by: string;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminsListResponse {
  main_admin_email: string;
  admins: AdminAccountRow[];
}

export interface FeaturesResponse {
  days: number;
  role: string;
  kpis: {
    most_used_feature: string;
    most_used_count: number;
    avg_session_sec: number;
    completed_core_actions: number;
    tutorial_completion_pct: number;
    tutorial_skip_pct: number;
    highest_skip_step: string;
  };
  adoption: Array<{
    key: string;
    label: string;
    initiated: number;
    completed: number;
    pct: number;
    sub: string;
  }>;
  tutorials: {
    owner: { watched: number; skipped: number; pct_watched: number; pct_skipped: number };
    staff: { watched: number; skipped: number; pct_watched: number; pct_skipped: number };
    highest_skip_step: number | null;
  };
  time_by_screen: Array<{
    screen: string;
    views: number;
    sessions: number;
    est_dwell_sec: number;
  }>;
  cohorts: {
    dau: number;
    wau: number;
    mau: number;
    rows: Array<{
      cohort: string;
      users: number;
      d1: number | null;
      d7: number | null;
      d14: number | null;
      d30: number | null;
    }>;
  };
}

export interface MarketplaceResponse {
  days: number;
  city: string;
  kpis: {
    open_salons: number;
    total_salons: number;
    online_pct: number;
    acceptance_rate_pct: number;
    accepted_count: number;
    total_requests: number;
    completed_count: number;
    cancellation_rate_pct: number;
    cancelled_count: number;
    zero_result_count: number;
    zero_result_areas: number;
  };
  lifecycle: Array<{
    date: string;
    requested: number;
    accepted: number;
    completed: number;
    cancelled: number;
  }>;
  categories: Array<{
    category: string;
    salons: number;
    bookings: number;
    status: 'Balanced' | 'High Demand' | 'Low Supply' | string;
  }>;
  top_salons: Array<{
    id: string;
    name: string;
    city: string | null;
    bookings: number;
    gmv: number;
    rating: number | null;
  }>;
  top_staff: Array<{
    id: string;
    name: string;
    title: string | null;
    business_name: string | null;
    city: string | null;
    bookings: number;
    gmv: number;
    rating: number | null;
  }>;
  zero_result_searches: Array<{
    query: string;
    city: string;
    count: number;
  }>;
}

export interface SupportReportRow {
  id: string;
  reporter_id: string;
  reporter_role: string;
  reporter_name: string | null;
  reporter_phone: string | null;
  reporter_email: string | null;
  reporter_salon_name: string | null;
  category: string;
  target_type: string;
  target_id: string;
  target_name: string;
  reason: string;
  details: string;
  media_url: string | null;
  status: string;
  resolved_by: string | null;
  resolution_note: string | null;
  created_at: string;
}

export interface AiMediaItem {
  id: string;
  uploader_id: string | null;
  business_id: string | null;
  context: string;
  url: string;
  public_id: string;
  sha256: string;
  width: number;
  height: number;
  ai_score: number;
  ai_score_pct: number;
  verdict: string;
  flags: string[];
  engine: string;
  status: 'approved' | 'agent_approved' | 'pending_review' | 'rejected' | string;
  agent_decision?: string;
  agent_confidence?: number;
  agent_reason?: string;
  reviewed_by: string;
  created_at: string;
  salon_name: string | null;
  salon_owner_id: string | null;
  salon_ai_strikes: number;
  uploader_name: string | null;
}

export interface ModerationResponse {
  days: number;
  kpis: {
    pending_reviews: number;
    pending_issue_reports?: number;
    pending_ai_media?: number;
    pending_total_reports?: number;
    flagged_photos: number;
    account_deletions: number;
    otp_flags: number;
  };
  ai_stats?: {
    pending_count: number;
    agent_approved_count?: number;
    blocked_count: number;
    sightengine_configured: boolean;
    agent_configured?: boolean;
    agent_enabled?: boolean;
    repeat_offenders: Array<{
      id: string;
      name: string;
      owner_id: string;
      city: string;
      ai_strikes: number;
      suspended: number;
    }>;
  };
  ai_media_queue?: AiMediaItem[];
  review_reports: Array<{
    id: string;
    review_id: string;
    reporter_id?: string | null;
    reporter_role?: string | null;
    reporter_phone?: string | null;
    reporter_email?: string | null;
    reason: string;
    details: string;
    status: string;
    created_at: string;
    rating: number | null;
    comment: string | null;
    client_id: string | null;
    client_name: string | null;
    client_phone?: string | null;
    client_email?: string | null;
    reporter_name: string | null;
    salon_id?: string | null;
    salon_name: string | null;
    salon_owner_id?: string | null;
  }>;
  support_reports?: SupportReportRow[];
  portfolio_items: Array<{
    id: string;
    url: string;
    approved: number;
    created_at: string;
    staff_name: string | null;
    salon_name: string | null;
  }>;
  deletion_reasons: Array<{
    reason: string;
    count: number;
    pct: number;
  }>;
}

export interface SystemHealthResponse {
  hours: number;
  services: {
    workers: {
      status: string;
      uptime_pct: number;
      avg_latency_ms: number;
      total_requests: number;
      error_rate_pct: number;
    };
    d1: { status: string; ping_ms: number };
    termii: {
      status: string;
      delivered_pct: number;
      failed: number;
      total: number;
      configured: boolean;
    };
    brevo: {
      status: string;
      delivered_pct: number;
      failed: number;
      total: number;
      configured: boolean;
    };
    cloudinary: { status: string; success_pct: number; uploads: number };
  };
  traffic_series: Array<{
    hour: string;
    requests: number;
    errors: number;
  }>;
  endpoints: Array<{
    endpoint: string;
    calls: number;
    p95_ms: number;
    error_rate_pct: number;
  }>;
  client_errors: Array<{
    message: string;
    platform: string;
    screen: string;
    users: number;
    hits: number;
    last_seen: string;
  }>;
  alert_rules: Array<{
    key: string;
    label: string;
    description: string;
    enabled: boolean;
    recipient_email: string;
    updated_at: string;
  }>;
}

export interface BookingRow {
  id: string;
  client_id: string | null;
  business_id: string | null;
  salon_owner_id: string | null;
  date: string;
  start_time: string;
  end_time: string;
  price: number;
  status: string;
  appointment_type: string;
  notes: string | null;
  created_at: string;
  client_name: string | null;
  client_phone: string | null;
  client_email: string | null;
  salon_name: string | null;
  salon_city: string | null;
  staff_name: string | null;
  service_name: string | null;
}

export interface BookingsResponse {
  summary: {
    total: number;
    pending: number;
    upcoming: number;
    in_progress: number;
    completed: number;
    cancelled: number;
  };
  items: BookingRow[];
}

export interface AuditLogRow {
  id: string;
  admin_id: string;
  admin_email: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

export interface AuditLogsResponse {
  total: number;
  items: AuditLogRow[];
}

export type RoleFilter = 'all' | 'client' | 'business' | 'staff';
export type DateRangeDays = 7 | 30 | 90;

export interface OverviewResponse {
  days: number;
  role: string;
  kpis: {
    app_opens: number;
    app_opens_growth: number;
    platforms: { web: number; android: number; ios: number };
    total_signups: number;
    signups_period: number;
    signups_growth: number;
    clients_count: number;
    salons_count: number;
    staff_count: number;
    dau: number;
    wau: number;
    mau: number;
    stickiness_pct: number;
    avg_session_sec: number;
    sessions_per_user: number;
    gmv: number;
    gmv_growth: number;
    commission_pct: number;
    trend_revenue: number;
    open_salons: number;
    total_salons: number;
    acceptance_rate_pct: number;
    pending_reports_count: number;
  };
  timeseries: Array<{
    date: string;
    opens: number;
    signups: number;
    active_users: number;
  }>;
  onboarding_funnel: Array<{
    step: string;
    label: string;
    count: number;
    conversion_pct: number;
    dropoff_pct: number;
  }>;
  feature_usage: Array<{
    key: string;
    label: string;
    count: number;
    sub: string;
  }>;
  payments_snapshot: {
    confirmed_count: number;
    pending_count: number;
    pending_amount: number;
    failed_count: number;
    pending_payouts_amount: number;
    settled_payouts_amount: number;
    banks_connected: number;
    total_salons: number;
  };
  live_feed: Array<{
    type: string;
    title: string;
    created_at: string;
  }>;
  zero_result_searches: Array<{
    query: string;
    city: string;
    count: number;
  }>;
}

export type FunnelKey = 'client' | 'business' | 'staff' | 'booking';

export interface FunnelsResponse {
  days: number;
  funnel: FunnelKey;
  steps: Array<{
    step: string;
    label: string;
    screen: string;
    count: number;
    step_conversion_pct: number;
    overall_conversion_pct: number;
    dropoff_count: number;
    dropoff_pct: number;
  }>;
  top_exit_screens: Array<{
    screen: string;
    exits: number;
  }>;
}

export interface PaymentRow {
  id: string;
  booking_id: string | null;
  business_id: string | null;
  payer_id: string | null;
  payer_name: string | null;
  payer_phone: string | null;
  business_name: string | null;
  booking_date: string | null;
  service_name: string | null;
  kind: string;
  method: string;
  amount: number;
  status: 'pending' | 'confirmed' | 'incomplete' | 'unsuccessful' | string;
  reference: string | null;
  proof_url: string | null;
  created_at: string;
  verified_at: string | null;
}

export interface CommissionPolicy {
  commission_pct: number;
  free_trial_days: number;
  launch_free_mode: boolean;
}

export interface PayoutDueRow {
  business_id: string;
  business_name: string;
  city: string | null;
  owner_id?: string | null;
  owner_name?: string | null;
  owner_phone?: string | null;
  owner_email?: string | null;
  salon_created_at?: string | null;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  bank_type?: string | null;
  effective_commission_pct?: number;
  in_free_trial?: boolean;
  free_trial_days_left?: number;
  tier_label?: string;
  confirmed_transfers: number;
  confirmed_cash: number;
  total_settled: number;
  commission_fee: number;
  net_earned: number;
  payable_amount: number;
  bank_connected: boolean;
}

export interface SettlementRow {
  id: string;
  business_id: string;
  business_name: string | null;
  amount: number;
  bank_name: string;
  account_number: string;
  account_name: string;
  reference: string;
  proof_url: string | null;
  status: string;
  notes: string;
  created_at: string;
}

export interface PaymentsResponse {
  days: number;
  commission_pct: number;
  commission_policy?: CommissionPolicy;
  summary: {
    gmv: number;
    trend_revenue: number;
    pending_verification_count: number;
    pending_verification_amount: number;
    confirmed_count: number;
    failed_count: number;
    pending_payouts_amount: number;
    settled_payouts_amount: number;
    missing_wallets_count?: number;
  };
  payments: PaymentRow[];
  payouts_due: PayoutDueRow[];
  settlements: SettlementRow[];
}

export type UserRoleFilter = 'all' | 'client' | 'business' | 'staff';

export interface UnifiedUserItem {
  id: string;
  kind: 'user' | 'staff';
  role: 'client' | 'business' | 'staff';
  name: string;
  email: string;
  phone: string;
  image: string | null;
  gender: string;
  country: string;
  state: string;
  address: string;
  city: string;
  salon_id: string | null;
  salon_name: string | null;
  bank_connected: boolean;
  title: string;
  verified: boolean;
  onboarded: boolean;
  login_code?: string;
  bookings_count: number;
  total_amount: number;
  created_at: string | null;
}

export interface UnifiedUsersResponse {
  counts: {
    total: number;
    clients: number;
    business_owners: number;
    staff: number;
    dropped_leads: number;
  };
  items: UnifiedUserItem[];
}

export interface SignupLeadRow {
  id: string;
  role: 'client' | 'business' | string;
  phone: string;
  email: string;
  name: string;
  last_step: string;
  status: 'dropped' | 'contacted' | 'converted' | string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface LeadsResponse {
  summary: {
    total_open: number;
    dropped: number;
    contacted: number;
    converted: number;
    client_open: number;
    business_open: number;
  };
  items: SignupLeadRow[];
}

export type DirectoryTab = 'salons' | 'clients' | 'staff' | 'dormant';

export interface SalonDirectoryItem {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  category: string;
  is_open: boolean;
  suspended: number;
  verified_badge: number;
  featured: number;
  photos: string[];
  created_at: string;
  owner_name: string | null;
  owner_phone: string | null;
  owner_email: string | null;
  services_count: number;
  staff_count: number;
  bookings_count: number;
  gmv: number;
  rating: number | null;
  bank_connected: number;
}

export interface ClientDirectoryItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  image: string | null;
  verified: number;
  created_at: string;
  bookings_count: number;
  total_spent: number;
}

export interface StaffDirectoryItem {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  title: string | null;
  image: string | null;
  login_code: string | null;
  onboarded: number;
  business_name: string | null;
  city: string | null;
  completed_bookings: number;
  rating: number | null;
}

export interface DirectoryResponse {
  tab: DirectoryTab;
  counts: {
    clients: number;
    salons: number;
    open_salons: number;
    staff: number;
    onboarded_staff: number;
    dormant_salons: number;
  };
  items: Array<SalonDirectoryItem | ClientDirectoryItem | StaffDirectoryItem>;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): AdminUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: AdminUser): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };
  if (options.auth !== false) {
    const token = getStoredToken();
    if (token) headers.authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || `HTTP ${res.status}` };
  }

  if (!res.ok) {
    const errObj = data as { error?: string; detail?: string };
    const message = errObj.error || errObj.detail || `Request failed (${res.status})`;
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return data as T;
}

export async function adminLogin(email: string, password: string): Promise<{ token: string; user: AdminUser }> {
  const res = await apiFetch<{ token: string; user: AdminUser }>('/api/admin/auth/login', {
    method: 'POST',
    body: { email: email.trim(), password },
    auth: false,
  });
  if (res.user?.role !== 'admin') {
    throw new Error('This account does not have TREND Admin Console access.');
  }
  saveSession(res.token, res.user);
  return res;
}

export async function fetchAdminMe(): Promise<AdminUser> {
  return apiFetch<AdminUser>('/api/admin/auth/me');
}

export async function fetchAdmins(): Promise<AdminsListResponse> {
  return apiFetch<AdminsListResponse>('/api/admin/admins');
}

export async function createAdmin(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ admin: AdminAccountRow }> {
  return apiFetch<{ admin: AdminAccountRow }>('/api/admin/admins', {
    method: 'POST',
    body: payload,
  });
}

export async function resetAdminPassword(
  adminId: string,
  payload: { password: string }
): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(
    `/api/admin/admins/${encodeURIComponent(adminId)}/reset-password`,
    {
      method: 'POST',
      body: payload,
    }
  );
}

export async function toggleAdminStatus(
  adminId: string
): Promise<{ ok: boolean; active: boolean }> {
  return apiFetch<{ ok: boolean; active: boolean }>(
    `/api/admin/admins/${encodeURIComponent(adminId)}/toggle-status`,
    {
      method: 'POST',
    }
  );
}

export async function deleteAdmin(adminId: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/api/admin/admins/${encodeURIComponent(adminId)}`, {
    method: 'DELETE',
  });
}

export async function deleteSalon(salonId: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/api/admin/salons/${encodeURIComponent(salonId)}`, {
    method: 'DELETE',
  });
}

export async function deleteUserAccount(userId: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
}

export async function deleteStaffMember(staffId: string): Promise<{ deleted: boolean }> {
  return apiFetch<{ deleted: boolean }>(`/api/admin/staff/${encodeURIComponent(staffId)}`, {
    method: 'DELETE',
  });
}

export async function fetchFeatures(
  days: DateRangeDays,
  role: RoleFilter
): Promise<FeaturesResponse> {
  return apiFetch<FeaturesResponse>(`/api/admin/features?days=${days}&role=${role}`);
}

export async function fetchMarketplace(
  days: DateRangeDays,
  city = 'all'
): Promise<MarketplaceResponse> {
  return apiFetch<MarketplaceResponse>(
    `/api/admin/marketplace?days=${days}&city=${encodeURIComponent(city)}`
  );
}

export async function fetchModeration(
  days: DateRangeDays,
  filter: 'pending' | 'resolved' | 'all' = 'pending'
): Promise<ModerationResponse> {
  return apiFetch<ModerationResponse>(`/api/admin/moderation?days=${days}&filter=${filter}`);
}

export async function resolveReviewReport(
  reportId: string,
  action: 'dismiss' | 'remove_review' | 'suspend_user'
): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(
    `/api/admin/moderation/reviews/${encodeURIComponent(reportId)}/resolve`,
    { method: 'POST', body: { action } }
  );
}

export async function moderatePortfolioPhoto(
  photoId: string,
  action: 'approve' | 'remove'
): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(
    `/api/admin/moderation/portfolio/${encodeURIComponent(photoId)}`,
    { method: 'POST', body: { action } }
  );
}

export async function fetchSystemHealth(hours: 1 | 24 | 168 = 24): Promise<SystemHealthResponse> {
  return apiFetch<SystemHealthResponse>(`/api/admin/health?hours=${hours}`);
}

export async function toggleAlertRule(
  key: string,
  enabled: boolean
): Promise<{ ok: boolean; key: string; enabled: boolean }> {
  return apiFetch<{ ok: boolean; key: string; enabled: boolean }>(
    `/api/admin/health/alerts/${encodeURIComponent(key)}`,
    { method: 'PUT', body: { enabled } }
  );
}

export async function sendExecutiveSummaryNow(): Promise<{ delivery: string; recipient: string }> {
  return apiFetch<{ delivery: string; recipient: string }>('/api/admin/health/send-summary', {
    method: 'POST',
  });
}

export async function changeOwnPassword(
  current_password: string,
  new_password: string
): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/admin/auth/change-password', {
    method: 'POST',
    body: { current_password, new_password },
  });
}

export async function fetchBookings(status = 'all', q = ''): Promise<BookingsResponse> {
  const qs = new URLSearchParams();
  if (status && status !== 'all') qs.set('status', status);
  if (q.trim()) qs.set('q', q.trim());
  return apiFetch<BookingsResponse>(`/api/admin/bookings?${qs.toString()}`);
}

export async function cancelBookingAdmin(
  bookingId: string,
  reason: string
): Promise<{ ok: boolean; status: string }> {
  return apiFetch<{ ok: boolean; status: string }>(
    `/api/admin/bookings/${encodeURIComponent(bookingId)}/cancel`,
    { method: 'POST', body: { reason } }
  );
}

export async function fetchAuditLogs(q = '', limit = 100): Promise<AuditLogsResponse> {
  const qs = new URLSearchParams();
  qs.set('limit', String(limit));
  if (q.trim()) qs.set('q', q.trim());
  return apiFetch<AuditLogsResponse>(`/api/admin/audit-logs?${qs.toString()}`);
}

export type BroadcastSegment =
  | 'dormant_salons'
  | 'missing_bank'
  | 'all_salons'
  | 'all_clients'
  | 'all_staff';

export interface AdminChatPeer {
  peer_id: string;
  name: string;
  owner_name: string;
  role: 'business' | 'client' | 'staff' | string;
  business_id: string | null;
  city: string;
  phone: string;
  email: string;
  image: string | null;
  is_dormant: boolean;
  bank_connected: boolean;
}

export interface AdminConversationItem {
  peer_id: string;
  business_id: string | null;
  name: string;
  owner_name: string;
  role: 'business' | 'client' | 'staff' | string;
  city: string;
  phone: string;
  email: string;
  image: string | null;
  is_dormant: boolean;
  open_reports_count?: number;
  total_reports_count?: number;
  latest_report_reason?: string | null;
  last_message: string;
  last_from_admin: boolean;
  last_at: string;
  unread: number;
}

export interface AdminConversationsResponse {
  total_unread: number;
  support_unread?: number;
  team_unread?: number;
  counts?: {
    all: number;
    unread: number;
    reports: number;
    client: number;
    business: number;
    staff: number;
    team_unread: number;
  };
  unread_by_peer: Record<string, number>;
  items: AdminConversationItem[];
}

export interface ThreadOpenReport {
  id: string;
  kind: 'support_report' | 'review_report';
  category: string;
  target_type: string;
  target_id: string;
  target_name: string;
  reason: string;
  details: string;
  status: string;
  created_at: string;
}

export interface AdminThreadMessage {
  id: string;
  body: string;
  media_url: string | null;
  from_admin: boolean;
  is_read: boolean;
  admin_name: string | null;
  admin_email: string | null;
  broadcast_id: string | null;
  channels: string;
  created_at: string;
}

export interface AdminThreadResponse {
  peer: AdminChatPeer;
  open_reports?: ThreadOpenReport[];
  messages: AdminThreadMessage[];
}

export interface SearchPeerItem {
  id: string;
  name: string;
  subtitle: string;
  role: 'business' | 'client' | 'staff' | string;
  image: string | null;
}

export interface AdminTeamConversation {
  admin_id: string;
  name: string;
  email: string;
  is_main_admin: boolean;
  last_message: string;
  last_from_me: boolean;
  last_at: string | null;
  unread: number;
}

export interface AdminTeamMessage {
  id: string;
  body: string;
  media_url: string | null;
  from_me: boolean;
  is_read: boolean;
  created_at: string;
}

export interface AdminTeamThreadResponse {
  peer: {
    admin_id: string;
    name: string;
    email: string;
    is_main_admin: boolean;
  };
  messages: AdminTeamMessage[];
}

export interface BroadcastHistoryRow {
  id: string;
  admin_name: string;
  admin_email: string;
  segment: BroadcastSegment | string;
  city: string;
  body: string;
  media_url: string | null;
  channels: string;
  recipient_count: number;
  created_at: string;
}

export interface BroadcastPreviewResponse {
  segment: BroadcastSegment;
  city: string;
  count: number;
  sample: Array<{ peer_id: string; name: string; role: string; city: string }>;
  history: BroadcastHistoryRow[];
}

export async function fetchAdminConversations(
  params: { q?: string; role?: string } = {}
): Promise<AdminConversationsResponse> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.role && params.role !== 'all') qs.set('role', params.role);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch<AdminConversationsResponse>(`/api/admin/messages/conversations${suffix}`);
}

export async function fetchAdminThread(targetId: string): Promise<AdminThreadResponse> {
  return apiFetch<AdminThreadResponse>(
    `/api/admin/messages/thread?with=${encodeURIComponent(targetId)}`
  );
}

export async function sendAdminMessage(payload: {
  to: string;
  body: string;
  media_url?: string | null;
  send_email?: boolean;
  send_sms?: boolean;
}): Promise<AdminThreadMessage & { peer_id: string }> {
  return apiFetch<AdminThreadMessage & { peer_id: string }>('/api/admin/messages/send', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchBroadcastPreview(
  segment: BroadcastSegment,
  city = 'all'
): Promise<BroadcastPreviewResponse> {
  const qs = new URLSearchParams({ segment, city });
  return apiFetch<BroadcastPreviewResponse>(`/api/admin/messages/broadcast?${qs.toString()}`);
}

export async function sendAdminBroadcast(payload: {
  segment: BroadcastSegment;
  city?: string;
  body: string;
  media_url?: string | null;
  send_email?: boolean;
  send_sms?: boolean;
}): Promise<{ id: string; recipient_count: number; channels: string }> {
  return apiFetch<{ id: string; recipient_count: number; channels: string }>(
    '/api/admin/messages/broadcast',
    {
      method: 'POST',
      body: payload,
    }
  );
}

export async function uploadAdminMessageImage(file: File): Promise<{ url: string }> {
  const token = getStoredToken();
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch(`${API_BASE_URL}/api/uploads`, {
    method: 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : undefined,
    body: fd,
  });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || `Image upload failed (${res.status})`);
  }
  return { url: data.url };
}

export async function resolveSupportReport(
  reportId: string,
  action: 'resolve' | 'dismiss',
  note = ''
): Promise<{ ok: boolean; id: string; status: string }> {
  return apiFetch<{ ok: boolean; id: string; status: string }>(
    `/api/admin/moderation/reports/${encodeURIComponent(reportId)}/resolve`,
    { method: 'POST', body: { action, note } }
  );
}

export async function searchChatPeers(q = ''): Promise<{ items: SearchPeerItem[] }> {
  const suffix = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  return apiFetch<{ items: SearchPeerItem[] }>(`/api/admin/messages/search-peers${suffix}`);
}

export async function fetchTeamConversations(): Promise<{
  total_unread: number;
  items: AdminTeamConversation[];
}> {
  return apiFetch<{ total_unread: number; items: AdminTeamConversation[] }>(
    '/api/admin/team/conversations'
  );
}

export async function fetchTeamThread(adminId: string): Promise<AdminTeamThreadResponse> {
  return apiFetch<AdminTeamThreadResponse>(
    `/api/admin/team/thread?with=${encodeURIComponent(adminId)}`
  );
}

export async function sendTeamMessage(payload: {
  to: string;
  body: string;
  media_url?: string | null;
}): Promise<AdminTeamMessage> {
  return apiFetch<AdminTeamMessage>('/api/admin/team/send', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCommissionPolicy(
  payload: Partial<CommissionPolicy>
): Promise<CommissionPolicy> {
  return apiFetch<CommissionPolicy>('/api/admin/settings/commission', {
    method: 'PUT',
    body: payload,
  });
}

export async function fetchUnifiedUsers(
  role: UserRoleFilter = 'all',
  q = ''
): Promise<UnifiedUsersResponse> {
  const qs = new URLSearchParams();
  if (role !== 'all') qs.set('role', role);
  if (q.trim()) qs.set('q', q.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch<UnifiedUsersResponse>(`/api/admin/users${suffix}`);
}

export async function fetchSignupLeads(
  status: 'open' | 'dropped' | 'contacted' | 'converted' | 'all' = 'open',
  role: 'all' | 'client' | 'business' = 'all',
  q = ''
): Promise<LeadsResponse> {
  const qs = new URLSearchParams({ status });
  if (role !== 'all') qs.set('role', role);
  if (q.trim()) qs.set('q', q.trim());
  return apiFetch<LeadsResponse>(`/api/admin/leads?${qs.toString()}`);
}

export async function markLeadContacted(
  leadId: string,
  status: 'contacted' | 'dropped' = 'contacted',
  notes = ''
): Promise<{ ok: boolean; status: string }> {
  return apiFetch<{ ok: boolean; status: string }>(
    `/api/admin/leads/${encodeURIComponent(leadId)}/contacted`,
    { method: 'POST', body: { status, notes } }
  );
}

export async function sendLeadSmsNudge(
  leadId: string,
  message = ''
): Promise<{ ok: boolean; delivery: string }> {
  return apiFetch<{ ok: boolean; delivery: string }>(
    `/api/admin/leads/${encodeURIComponent(leadId)}/nudge-sms`,
    { method: 'POST', body: { message } }
  );
}

export async function moderateAiMedia(
  mediaId: string,
  action: 'approve' | 'reject',
  reason = ''
): Promise<{ ok: boolean; id: string; status: string }> {
  return apiFetch<{ ok: boolean; id: string; status: string }>(
    `/api/admin/moderation/media/${encodeURIComponent(mediaId)}`,
    { method: 'POST', body: { action, reason } }
  );
}

export async function toggleAiReviewAgent(
  enabled: boolean
): Promise<{ ok: boolean; enabled: boolean }> {
  return apiFetch<{ ok: boolean; enabled: boolean }>('/api/admin/moderation/ai-agent', {
    method: 'PUT',
    body: { enabled },
  });
}

export async function fetchOverview(days: DateRangeDays, role: RoleFilter): Promise<OverviewResponse> {
  return apiFetch<OverviewResponse>(`/api/admin/overview?days=${days}&role=${role}`);
}

export async function fetchFunnels(days: DateRangeDays, funnel: FunnelKey): Promise<FunnelsResponse> {
  return apiFetch<FunnelsResponse>(`/api/admin/funnels?days=${days}&funnel=${funnel}`);
}

export async function fetchPayments(days: DateRangeDays, status = 'all'): Promise<PaymentsResponse> {
  return apiFetch<PaymentsResponse>(`/api/admin/payments?days=${days}&status=${encodeURIComponent(status)}`);
}

export async function verifyPayment(
  paymentId: string,
  status: 'confirmed' | 'incomplete' | 'unsuccessful'
): Promise<{ updated: boolean }> {
  return apiFetch<{ updated: boolean }>(`/api/payments/${encodeURIComponent(paymentId)}/verify`, {
    method: 'POST',
    body: { status },
  });
}

export async function recordSalonPayout(payload: {
  business_id: string;
  amount: number;
  reference: string;
  notes?: string;
}): Promise<{ id: string; settled: boolean }> {
  return apiFetch<{ id: string; settled: boolean }>('/api/admin/payouts', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchDirectory(params: {
  tab: DirectoryTab;
  q?: string;
  status?: string;
  bank?: string;
  city?: string;
}): Promise<DirectoryResponse> {
  const qs = new URLSearchParams();
  qs.set('tab', params.tab);
  if (params.q) qs.set('q', params.q);
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.bank && params.bank !== 'all') qs.set('bank', params.bank);
  if (params.city && params.city !== 'all') qs.set('city', params.city);
  return apiFetch<DirectoryResponse>(`/api/admin/directory?${qs.toString()}`);
}

export async function performSalonAction(
  salonId: string,
  action: 'verify' | 'unverify' | 'feature' | 'unfeature' | 'suspend' | 'unsuspend'
): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/api/admin/salons/${encodeURIComponent(salonId)}/action`, {
    method: 'POST',
    body: { action },
  });
}

export function formatNaira(amount: number): string {
  return `₦${Math.round(Number(amount || 0)).toLocaleString('en-NG')}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(Number(seconds || 0)));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-NG', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Just now';
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const escapeCell = (val: unknown) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
