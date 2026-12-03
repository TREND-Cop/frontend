import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatDuration,
  formatNaira,
  formatRelativeTime,
  OverviewResponse,
} from '../api/adminApi';
import { AdminRoute } from '../components/AppShell';

interface OverviewPageProps {
  data: OverviewResponse | null;
  loading: boolean;
  onNavigate: (route: AdminRoute) => void;
}

function growthBadge(val: number) {
  const positive = val >= 0;
  return (
    <span
      className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm tabular-nums shrink-0 ${
        positive
          ? 'bg-success-container text-on-success-container'
          : 'bg-error-container text-on-error-container'
      }`}
    >
      {positive ? '+' : ''}
      {val}%
    </span>
  );
}

export function OverviewPage({ data, loading, onNavigate }: OverviewPageProps) {
  const [visibleSeries, setVisibleSeries] = useState({
    opens: true,
    active_users: true,
    signups: true,
  });

  const chartData = useMemo(() => {
    if (!data?.timeseries) return [];
    return data.timeseries.map((pt) => {
      const dt = new Date(`${pt.date}T00:00:00Z`);
      const label = Number.isNaN(dt.getTime())
        ? pt.date
        : dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });
      return {
        ...pt,
        label,
      };
    });
  }, [data]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-lg">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface border border-outline rounded-card p-lg h-32 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-surface border border-outline rounded-card p-2xl text-on-surface-variant font-body text-body-md">
        No overview data available yet.
      </div>
    );
  }

  const { kpis, onboarding_funnel, feature_usage, payments_snapshot, live_feed, zero_result_searches } =
    data;

  const totalPlatformOpens =
    kpis.platforms.web + kpis.platforms.android + kpis.platforms.ios || 1;
  const webPct = Math.round((kpis.platforms.web / totalPlatformOpens) * 100);
  const androidPct = Math.round((kpis.platforms.android / totalPlatformOpens) * 100);
  const iosPct = Math.max(0, 100 - webPct - androidPct);

  const maxFeatureCount = Math.max(1, ...feature_usage.map((f) => f.count));
  const totalPayAttempts =
    payments_snapshot.confirmed_count +
    payments_snapshot.failed_count +
    payments_snapshot.pending_count;
  const paySuccessRate =
    totalPayAttempts > 0
      ? Math.round((payments_snapshot.confirmed_count / totalPayAttempts) * 1000) / 10
      : 100;
  const circumference = 2 * Math.PI * 46; // ~289
  const successArc = Math.round((paySuccessRate / 100) * circumference);
  const failArc = Math.max(0, Math.round(circumference - successArc));

  const bankConnectedPct =
    payments_snapshot.total_salons > 0
      ? Math.round((payments_snapshot.banks_connected / payments_snapshot.total_salons) * 100)
      : 0;

  return (
    <>
      {/* 1. TOP KPI ROW (6 compact metric cards matching Stitch overview.html) */}
      <section
        aria-label="Key performance indicators"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-lg items-stretch"
      >
        {/* KPI 1: App Opens */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">App Opens</span>
            {growthBadge(kpis.app_opens_growth)}
          </div>
          <div className="flex items-end justify-between gap-sm">
            <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
              {kpis.app_opens.toLocaleString()}
            </p>
            <svg viewBox="0 0 64 24" className={`w-16 h-6 shrink-0 ${kpis.app_opens > 0 ? 'text-success' : 'text-outline-strong'}`} fill="none" aria-hidden="true">
              <path
                d={kpis.app_opens > 0 ? 'M2 20 C12 18, 18 14, 26 15 C34 16, 40 9, 48 8 C54 7, 58 4, 62 2' : 'M2 16 L62 16'}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {kpis.app_opens > 0
              ? `Web ${webPct}% • Android ${androidPct}% • iOS ${iosPct}%`
              : 'Awaiting live app opens'}
          </p>
        </article>

        {/* KPI 2: Total Signups */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">Total Signups</span>
            {growthBadge(kpis.signups_growth)}
          </div>
          <div className="flex items-end justify-between gap-sm">
            <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
              {kpis.total_signups.toLocaleString()}
            </p>
            <svg viewBox="0 0 64 24" className="w-16 h-6 text-success shrink-0" fill="none" aria-hidden="true">
              <path
                d="M2 19 C14 17, 20 18, 28 13 C36 9, 44 11, 52 6 C56 4, 60 3, 62 3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {kpis.clients_count} Clients • {kpis.salons_count} Salons • {kpis.staff_count} Staff
          </p>
        </article>

        {/* KPI 3: Active Users (DAU / MAU) */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              Active Users (DAU / MAU)
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm tabular-nums shrink-0">
              WAU {kpis.wau}
            </span>
          </div>
          <div className="flex items-end justify-between gap-sm">
            <p className="font-kpi text-headline-md text-on-surface tabular-nums">
              {kpis.dau.toLocaleString()} / {kpis.mau.toLocaleString()}
            </p>
            <svg viewBox="0 0 64 24" className={`w-14 h-6 shrink-0 ${kpis.mau > 0 ? 'text-success' : 'text-outline-strong'}`} fill="none" aria-hidden="true">
              <path
                d={kpis.mau > 0 ? 'M2 18 C12 16, 22 15, 30 12 C38 10, 48 9, 62 4' : 'M2 16 L62 16'}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {kpis.stickiness_pct}% stickiness
          </p>
        </article>

        {/* KPI 4: Avg. Time in App */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              Avg. Time in App
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface-variant font-label text-label-sm tabular-nums shrink-0">
              {data.days}d avg
            </span>
          </div>
          <div className="flex items-end justify-between gap-sm">
            <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
              {formatDuration(kpis.avg_session_sec)}
            </p>
            <svg viewBox="0 0 64 24" className={`w-16 h-6 shrink-0 ${kpis.avg_session_sec > 0 ? 'text-primary' : 'text-outline-strong'}`} fill="none" aria-hidden="true">
              <path
                d={kpis.avg_session_sec > 0 ? 'M2 16 C12 19, 20 12, 30 13 C40 14, 48 7, 62 5' : 'M2 16 L62 16'}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {kpis.sessions_per_user} sessions / user
          </p>
        </article>

        {/* KPI 5: Gross Payment Volume (GMV) */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              Gross Payment Volume
            </span>
            {growthBadge(kpis.gmv_growth)}
          </div>
          <div className="flex items-end justify-between gap-sm">
            <p className="font-kpi text-headline-md text-on-surface tabular-nums">
              {formatNaira(kpis.gmv)}
            </p>
            <svg viewBox="0 0 64 24" className={`w-14 h-6 shrink-0 ${kpis.gmv > 0 ? 'text-success' : 'text-outline-strong'}`} fill="none" aria-hidden="true">
              <path
                d={kpis.gmv > 0 ? 'M2 21 C14 19, 24 16, 32 12 C42 7, 52 5, 62 2' : 'M2 16 L62 16'}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            TREND {kpis.commission_pct}% Fee: {formatNaira(kpis.trend_revenue)}
          </p>
        </article>

        {/* KPI 6: Live Salons Open */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              Live Salons Open
            </span>
            <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-success" />
              <span>Live</span>
            </span>
          </div>
          <div className="flex items-end justify-between gap-sm">
            <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
              {kpis.open_salons} / {kpis.total_salons}
            </p>
            <svg viewBox="0 0 64 24" className="w-14 h-6 text-success shrink-0" fill="none" aria-hidden="true">
              <path
                d="M2 14 C12 12, 22 14, 32 10 C42 8, 52 9, 62 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {kpis.acceptance_rate_pct}% booking acceptance
          </p>
        </article>
      </section>

      {/* 2. MAIN CHARTS ROW */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-stretch">
        {/* Left Card: App Traffic, Signups & Active Users */}
        <article className="lg:col-span-7 bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                App Traffic, Signups &amp; Active Users
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Daily platform volume across the last {data.days} days
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-sm">
              <button
                type="button"
                aria-pressed={visibleSeries.opens}
                onClick={() => setVisibleSeries((s) => ({ ...s, opens: !s.opens }))}
                className={`inline-flex items-center gap-xs px-md py-xs rounded-full border border-outline bg-surface-subtle text-on-surface font-label text-label-sm transition-opacity ${
                  visibleSeries.opens ? 'opacity-100' : 'opacity-40'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                <span>App Opens</span>
              </button>
              <button
                type="button"
                aria-pressed={visibleSeries.active_users}
                onClick={() =>
                  setVisibleSeries((s) => ({ ...s, active_users: !s.active_users }))
                }
                className={`inline-flex items-center gap-xs px-md py-xs rounded-full border border-outline bg-surface-subtle text-on-surface font-label text-label-sm transition-opacity ${
                  visibleSeries.active_users ? 'opacity-100' : 'opacity-40'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-chart-secondary" />
                <span>Active Users</span>
              </button>
              <button
                type="button"
                aria-pressed={visibleSeries.signups}
                onClick={() => setVisibleSeries((s) => ({ ...s, signups: !s.signups }))}
                className={`inline-flex items-center gap-xs px-md py-xs rounded-full border border-outline bg-surface-subtle text-on-surface font-label text-label-sm transition-opacity ${
                  visibleSeries.signups ? 'opacity-100' : 'opacity-40'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-success" />
                <span>Signups</span>
              </button>
            </div>
          </header>

          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradOpens" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#000814" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#000814" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradActive" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#535F6E" stopOpacity={0.1} />
                    <stop offset="100%" stopColor="#535F6E" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradSignups" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0C790C" stopOpacity={0.12} />
                    <stop offset="100%" stopColor="#0C790C" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#EBEBF5" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#606066', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#606066', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #EBEBF5',
                    borderRadius: '12px',
                    boxShadow: '0 8px 24px rgba(0,8,20,0.08)',
                    fontSize: '12px',
                  }}
                />
                {visibleSeries.opens && (
                  <Area
                    type="linear"
                    dataKey="opens"
                    name="App Opens"
                    stroke="#000814"
                    strokeWidth={2.2}
                    fill="url(#gradOpens)"
                  />
                )}
                {visibleSeries.active_users && (
                  <Area
                    type="linear"
                    dataKey="active_users"
                    name="Active Users"
                    stroke="#535F6E"
                    strokeWidth={2}
                    fill="url(#gradActive)"
                  />
                )}
                {visibleSeries.signups && (
                  <Area
                    type="linear"
                    dataKey="signups"
                    name="Signups"
                    stroke="#0C790C"
                    strokeWidth={2}
                    fill="url(#gradSignups)"
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Right Card: Onboarding & Booking Drop-Off Funnel */}
        <article className="lg:col-span-5 bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header className="flex items-start justify-between gap-sm">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Onboarding &amp; Booking Drop-Off Funnel
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Step-by-step conversion &amp; drop-off rate
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('funnels')}
              className="font-label text-label-sm text-primary hover:underline shrink-0"
            >
              Inspect →
            </button>
          </header>

          <div className="flex flex-col gap-md">
            {onboarding_funnel.map((step, idx) => {
              const isLast = idx === onboarding_funnel.length - 1;
              return (
                <div key={step.step} className="flex flex-col gap-xs">
                  <div className="flex items-center justify-between gap-sm">
                    <span className="font-label text-label-md text-on-surface">
                      {idx + 1}. {step.label}
                    </span>
                    <span className="font-label text-label-md text-on-surface tabular-nums shrink-0">
                      {step.conversion_pct}% — {step.count.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-sm">
                    <div className="flex-1 h-2.5 rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full ${isLast ? 'bg-success' : 'bg-primary'}`}
                        style={{ width: `${Math.max(step.conversion_pct, step.count > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                    {idx > 0 && (
                      <span className="px-sm py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm tabular-nums shrink-0">
                        -{step.dropoff_pct}% drop
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {/* 3. FEATURE USAGE & PAYMENTS ROW */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-xl items-stretch">
        {/* Left Card: Feature Usage & Completed Actions */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">
              Feature Usage &amp; Completed Actions
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Core product engagement across Client, Salon &amp; Staff flows
            </p>
          </header>

          <div className="flex flex-col gap-md">
            {feature_usage.map((item) => {
              const widthPct = Math.round((item.count / maxFeatureCount) * 100);
              const barColor =
                item.key === 'bookings'
                  ? 'bg-success'
                  : item.key === 'messages'
                    ? 'bg-chart-secondary'
                    : item.key === 'tutorials'
                      ? 'bg-warning'
                      : 'bg-primary';
              return (
                <div key={item.key} className="flex flex-col gap-xs">
                  <div className="flex items-center justify-between gap-sm">
                    <span className="font-label text-label-md text-on-surface">{item.label}</span>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums shrink-0">
                      {item.count.toLocaleString()} • {item.sub}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.max(widthPct, item.count > 0 ? 5 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* Right Card: Payments & Payouts Snapshot */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header className="flex items-start justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Payments &amp; Payouts Snapshot
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Checkout success &amp; salon settlement summary
              </p>
            </div>
            <span className="inline-flex items-center px-md py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              {paySuccessRate}% Success
            </span>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-lg items-center">
            {/* Mini Donut Chart */}
            <div className="sm:col-span-3 flex flex-col items-center justify-center">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#EFF0F6" strokeWidth="12" />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#0C790C"
                    strokeWidth="12"
                    strokeDasharray={`${successArc} ${Math.round(circumference)}`}
                    strokeLinecap="round"
                  />
                  {failArc > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="none"
                      stroke="#CC2929"
                      strokeWidth="12"
                      strokeDasharray={`${failArc} ${Math.round(circumference)}`}
                      strokeDashoffset={-successArc}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-kpi text-title-md text-on-surface tabular-nums">
                    {paySuccessRate}%
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">Paid</span>
                </div>
              </div>
            </div>

            {/* Financial Stat Rows */}
            <div className="sm:col-span-9 flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm py-xs border-b border-outline">
                <span className="font-body text-body-md text-on-surface-variant">
                  Confirmed Payments
                </span>
                <span className="font-label text-label-md text-on-surface tabular-nums shrink-0">
                  {payments_snapshot.confirmed_count.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between gap-sm py-xs border-b border-outline">
                <span className="font-body text-body-md text-on-surface-variant">
                  Pending Verification
                </span>
                <span className="font-label text-label-md text-on-warning-container tabular-nums shrink-0">
                  {payments_snapshot.pending_count.toLocaleString()} (
                  {formatNaira(payments_snapshot.pending_amount)})
                </span>
              </div>
              <div className="flex items-center justify-between gap-sm py-xs border-b border-outline">
                <span className="font-body text-body-md text-on-surface-variant">
                  Failed / Incomplete Checkouts
                </span>
                <span className="font-label text-label-md text-error tabular-nums shrink-0">
                  {payments_snapshot.failed_count.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between gap-sm py-xs border-b border-outline">
                <span className="font-body text-body-md text-on-surface-variant">
                  Pending Salon Payouts
                </span>
                <span className="inline-flex items-center gap-xs font-label text-label-sm text-on-warning-container bg-warning-container px-sm py-xs rounded-full tabular-nums shrink-0">
                  {formatNaira(payments_snapshot.pending_payouts_amount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-sm py-xs border-b border-outline">
                <span className="font-body text-body-md text-on-surface-variant">
                  Settled Payouts
                </span>
                <span className="font-label text-label-md text-success tabular-nums shrink-0">
                  {formatNaira(payments_snapshot.settled_payouts_amount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-sm py-xs">
                <span className="font-body text-body-md text-on-surface-variant">
                  Bank Accounts Connected
                </span>
                <span className="font-label text-label-md text-on-surface tabular-nums shrink-0">
                  {payments_snapshot.banks_connected} / {payments_snapshot.total_salons} salons (
                  {bankConnectedPct}%)
                </span>
              </div>
            </div>
          </div>

          <footer className="pt-md border-t border-outline flex items-center justify-between gap-sm">
            <span className="font-body text-body-sm text-on-surface-variant">
              Manual transfer proof verification &amp; ledger active
            </span>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="inline-flex items-center gap-xs font-label text-label-lg text-primary hover:underline shrink-0"
            >
              <span>Manage Payouts →</span>
            </button>
          </footer>
        </article>
      </section>

      {/* 4. BOTTOM OPERATIONAL ROW (3-column cards) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-xl items-stretch">
        {/* Card 1: Live Activity Feed */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-md h-full">
          <header className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-on-surface">Live Activity Feed</h2>
            <span className="inline-flex items-center gap-xs font-label text-label-sm text-success">
              <span className="w-1.5 h-1.5 rounded-full bg-success" />
              Streaming
            </span>
          </header>

          {live_feed.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant py-lg">
              No recent activity recorded yet.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-outline max-h-64 overflow-y-auto pr-xs">
              {live_feed.map((ev, i) => {
                const dotColor =
                  ev.type === 'payment'
                    ? 'bg-success'
                    : ev.type === 'cancel'
                      ? 'bg-error'
                      : ev.type === 'pending'
                        ? 'bg-warning'
                        : 'bg-primary';
                return (
                  <li key={`${ev.created_at}-${i}`} className="py-sm flex items-center gap-sm">
                    <span className={`w-2 h-2 rounded-full ${dotColor} shrink-0`} />
                    <div className="flex flex-col min-w-0">
                      <span className="font-body text-body-md text-on-surface truncate">
                        {ev.title}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                        {formatRelativeTime(ev.created_at)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </article>

        {/* Card 2: Top Zero-Result Searches */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-md h-full">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">
              Top Zero-Result Searches
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              High-intent supply gaps &amp; growth opportunities
            </p>
          </header>

          {zero_result_searches.length === 0 ? (
            <div className="py-lg flex flex-col gap-xs text-on-surface-variant font-body text-body-md">
              <p>No zero-result searches recorded in the last {data.days} days.</p>
              <p className="text-body-sm">
                As clients search in the app, unmatched queries will appear here automatically.
              </p>
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="Zero result searches" className="table-scroll-region">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline">
                    <th className="pb-sm font-label text-label-sm text-on-surface-variant uppercase">
                      Keyword
                    </th>
                    <th className="pb-sm font-label text-label-sm text-on-surface-variant uppercase">
                      City
                    </th>
                    <th className="pb-sm font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Searches
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline font-body text-body-md">
                  {zero_result_searches.map((row) => (
                    <tr key={`${row.query}-${row.city}`}>
                      <td className="py-sm text-on-surface font-medium">{row.query}</td>
                      <td className="py-sm text-on-surface-variant">{row.city}</td>
                      <td className="py-sm text-right font-label text-label-md text-on-surface tabular-nums">
                        {row.count} searches
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        {/* Card 3: System & Delivery Health */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-md h-full">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">
              System &amp; Delivery Health
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Infrastructure status &amp; moderation queue
            </p>
          </header>

          <div className="flex flex-col divide-y divide-outline">
            <div className="py-sm flex flex-col gap-xs">
              <div className="flex items-center justify-between gap-sm">
                <div className="flex items-center gap-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-success shrink-0" />
                  <span className="font-label text-label-md text-on-surface">
                    Cloudflare Workers API
                  </span>
                </div>
                <span className="font-label text-label-sm text-success tabular-nums shrink-0">
                  Operational
                </span>
              </div>
              <span className="font-body text-body-sm text-on-surface-variant pl-lg">
                Connected to remote D1 trend-db
              </span>
            </div>

            <div className="py-sm flex items-center justify-between gap-sm">
              <div className="flex items-center gap-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-success shrink-0" />
                <span className="font-label text-label-md text-on-surface">
                  Termii SMS OTP Delivery
                </span>
              </div>
              <span className="font-body text-body-sm text-on-surface-variant shrink-0">
                Configured
              </span>
            </div>

            <div className="py-sm flex items-center justify-between gap-sm">
              <div className="flex items-center gap-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-success shrink-0" />
                <span className="font-label text-label-md text-on-surface">
                  Brevo Email Delivery
                </span>
              </div>
              <span className="font-body text-body-sm text-on-surface-variant shrink-0">
                Configured
              </span>
            </div>

            <div className="py-sm flex flex-col gap-xs">
              <div className="flex items-center justify-between gap-sm">
                <div className="flex items-center gap-sm">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      kpis.pending_reports_count > 0 ? 'bg-warning' : 'bg-success'
                    }`}
                  />
                  <span className="font-label text-label-md text-on-surface">
                    Reported Reviews Pending
                  </span>
                </div>
                <span
                  className={`px-sm py-xs rounded-full font-label text-label-sm tabular-nums shrink-0 ${
                    kpis.pending_reports_count > 0
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-success-container text-on-success-container'
                  }`}
                >
                  {kpis.pending_reports_count} items
                </span>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onNavigate('moderation')}
                  className="font-label text-label-md text-primary hover:underline"
                >
                  Review →
                </button>
              </div>
            </div>
          </div>
        </article>
      </section>
    </>
  );
}
