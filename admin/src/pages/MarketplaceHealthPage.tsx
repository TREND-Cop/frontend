import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { downloadCsv, formatNaira, MarketplaceResponse } from '../api/adminApi';

interface MarketplaceHealthPageProps {
  data: MarketplaceResponse | null;
  loading: boolean;
}

export function MarketplaceHealthPage({ data, loading }: MarketplaceHealthPageProps) {
  const [boardTab, setBoardTab] = useState<'salons' | 'staff'>('salons');
  const [visible, setVisible] = useState({
    requested: true,
    accepted: true,
    completed: true,
    cancelled: true,
  });

  const chartData = useMemo(() => {
    return (data?.lifecycle || []).map((row) => {
      const dt = new Date(`${row.date}T00:00:00Z`);
      const label = Number.isNaN(dt.getTime())
        ? row.date
        : dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });
      return { ...row, label };
    });
  }, [data]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-lg">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-surface border border-outline rounded-card p-lg h-32 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-surface border border-outline rounded-card p-2xl text-on-surface-variant font-body text-body-md">
        No marketplace health data available yet.
      </div>
    );
  }

  const { kpis, categories, top_salons, top_staff, zero_result_searches } = data;

  const exportZeroLeads = () => {
    downloadCsv(
      `trend-zero-result-demand-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Search Query', 'City / Area', 'Search Count'],
      zero_result_searches.map((z) => [z.query, z.city, z.count])
    );
  };

  return (
    <>
      {/* 1. TOP KPI ROW (5 Cards matching Stitch marketplace.html) */}
      <section
        aria-label="Marketplace KPIs"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-lg items-stretch"
      >
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Salons Live Right Now
            </span>
            <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-success" />
              {kpis.online_pct}% online
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {kpis.open_salons} / {kpis.total_salons}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Active booking availability
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Booking Acceptance Rate
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              {kpis.accepted_count} accepted
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {kpis.acceptance_rate_pct}%
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {kpis.accepted_count} of {kpis.total_requests} requests
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Completed Bookings
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              Fulfilled
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {kpis.completed_count.toLocaleString()}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Last {data.days} days completed
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Cancellation Rate
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm tabular-nums shrink-0">
              {kpis.cancelled_count} total
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {kpis.cancellation_rate_pct}%
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Share of total booking requests
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Zero-Result Searches
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm shrink-0">
              Unmet demand
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {kpis.zero_result_count.toLocaleString()}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Across {kpis.zero_result_areas} area{kpis.zero_result_areas === 1 ? '' : 's'}
          </p>
        </article>
      </section>

      {/* 2. MIDDLE ROW (60% / 40%) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-stretch">
        {/* Left Card: Booking Fulfillment Lifecycle */}
        <article className="lg:col-span-7 bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Booking Fulfillment Lifecycle
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Daily volume across Requested, Accepted, Completed &amp; Cancelled states
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-xs">
              {(
                [
                  { key: 'requested', label: 'Requested', dot: 'bg-primary' },
                  { key: 'accepted', label: 'Accepted', dot: 'bg-chart-secondary' },
                  { key: 'completed', label: 'Completed', dot: 'bg-success' },
                  { key: 'cancelled', label: 'Cancelled', dot: 'bg-error' },
                ] as const
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={visible[s.key]}
                  onClick={() => setVisible((v) => ({ ...v, [s.key]: !v[s.key] }))}
                  className={`inline-flex items-center gap-xs px-sm py-xs rounded-full border border-outline bg-surface-subtle text-on-surface font-label text-label-sm transition-opacity ${
                    visible[s.key] ? 'opacity-100' : 'opacity-40'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${s.dot}`} />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </header>

          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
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
                {visible.requested && (
                  <Line type="monotone" dataKey="requested" name="Requested" stroke="#000814" strokeWidth={2.4} dot={false} />
                )}
                {visible.accepted && (
                  <Line type="monotone" dataKey="accepted" name="Accepted" stroke="#535F6E" strokeWidth={2} dot={false} />
                )}
                {visible.completed && (
                  <Line type="monotone" dataKey="completed" name="Completed" stroke="#0C790C" strokeWidth={2} dot={false} />
                )}
                {visible.cancelled && (
                  <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke="#CC2929" strokeWidth={2} dot={false} />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Right Card: Supply vs. Demand by Category */}
        <article className="lg:col-span-5 bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg h-full">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">
              Supply vs. Demand by Category
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Active salons compared against booking volume
            </p>
          </header>

          <div tabIndex={0} role="region" aria-label="Category supply and demand" className="table-scroll-region">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline">
                  <th className="pb-sm pr-sm font-label text-label-sm text-on-surface-variant uppercase">
                    Category
                  </th>
                  <th className="pb-sm pr-sm font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Salons
                  </th>
                  <th className="pb-sm pr-sm font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Bookings
                  </th>
                  <th className="pb-sm font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline font-body text-body-sm tabular-nums">
                {categories.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-xl text-on-surface-variant">
                      No active service categories published yet.
                    </td>
                  </tr>
                ) : (
                  categories.map((cat) => (
                    <tr key={cat.category}>
                      <td className="py-sm pr-sm text-on-surface font-medium">{cat.category}</td>
                      <td className="py-sm pr-sm text-right text-on-surface-variant">
                        {cat.salons}
                      </td>
                      <td className="py-sm pr-sm text-right text-on-surface font-medium">
                        {cat.bookings}
                      </td>
                      <td className="py-sm text-right">
                        <span
                          className={`inline-flex px-sm py-xs rounded-full font-label text-label-sm ${
                            cat.status === 'Low Supply'
                              ? 'bg-error-container text-on-error-container'
                              : cat.status === 'High Demand'
                                ? 'bg-warning-container text-on-warning-container'
                                : 'bg-success-container text-on-success-container'
                          }`}
                        >
                          {cat.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {/* 3. BOTTOM ROW (50% / 50%) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-xl items-stretch">
        {/* Left Card: Top Performing Salons & Staff */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header className="flex flex-wrap items-center justify-between gap-sm">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Top Performing Salons &amp; Staff
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Ranked by completed bookings, star rating &amp; GMV
              </p>
            </div>
            <div
              role="tablist"
              aria-label="Leaderboard view"
              className="inline-flex items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs"
            >
              <button
                role="tab"
                type="button"
                aria-selected={boardTab === 'salons'}
                onClick={() => setBoardTab('salons')}
                className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                  boardTab === 'salons'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Top Salons
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={boardTab === 'staff'}
                onClick={() => setBoardTab('staff')}
                className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                  boardTab === 'staff'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Top Staff
              </button>
            </div>
          </header>

          <div className="flex flex-col divide-y divide-outline">
            {boardTab === 'salons' ? (
              top_salons.length === 0 ? (
                <p className="py-lg font-body text-body-md text-on-surface-variant">
                  No salons registered yet.
                </p>
              ) : (
                top_salons.map((s) => {
                  const init = (s.name || 'S')
                    .split(/\s+/)
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <div key={s.id} className="py-md flex items-center justify-between gap-md">
                      <div className="flex items-center gap-md min-w-0">
                        <div className="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center font-label text-label-sm shrink-0">
                          {init}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-label-md text-on-surface truncate">
                            {s.name}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-variant truncate">
                            {s.city || 'Nigeria'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-lg shrink-0 tabular-nums">
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {s.bookings} bookings
                        </span>
                        {s.rating !== null && (
                          <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                            ★ {s.rating}
                          </span>
                        )}
                        <span className="font-label text-label-md text-on-surface">
                          {formatNaira(s.gmv)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )
            ) : top_staff.length === 0 ? (
              <p className="py-lg font-body text-body-md text-on-surface-variant">
                No active staff members registered yet.
              </p>
            ) : (
              top_staff.map((st) => {
                const init = (st.name || 'ST')
                  .split(/\s+/)
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <div key={st.id} className="py-md flex items-center justify-between gap-md">
                    <div className="flex items-center gap-md min-w-0">
                      <div className="w-9 h-9 rounded-full bg-surface-muted text-on-surface flex items-center justify-center font-label text-label-sm shrink-0">
                        {init}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-md text-on-surface truncate">
                          {st.name}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant truncate">
                          {st.business_name || 'Salon'} • {st.city || 'Nigeria'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-lg shrink-0 tabular-nums">
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {st.bookings} jobs
                      </span>
                      {st.rating !== null && (
                        <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                          ★ {st.rating}
                        </span>
                      )}
                      <span className="font-label text-label-md text-on-surface">
                        {formatNaira(st.gmv)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </article>

        {/* Right Card: Top Zero-Result Searches */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header className="flex items-start justify-between gap-sm">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Top Zero-Result Searches
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Where to onboard next — high-intent unmet demand
              </p>
            </div>
            {zero_result_searches.length > 0 && (
              <button
                type="button"
                onClick={exportZeroLeads}
                className="inline-flex items-center gap-xs font-label text-label-md text-primary hover:underline shrink-0"
              >
                Export Leads →
              </button>
            )}
          </header>

          <div tabIndex={0} role="region" aria-label="Zero result searches demand table" className="table-scroll-region">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline">
                  <th className="pb-sm pr-md font-label text-label-sm text-on-surface-variant uppercase">
                    Search Query
                  </th>
                  <th className="pb-sm pr-md font-label text-label-sm text-on-surface-variant uppercase">
                    City / Area
                  </th>
                  <th className="pb-sm font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Search Count
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline font-body text-body-md">
                {zero_result_searches.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-xl text-on-surface-variant">
                      No zero-result searches recorded in this timeframe.
                    </td>
                  </tr>
                ) : (
                  zero_result_searches.map((z) => (
                    <tr key={`${z.query}-${z.city}`}>
                      <td className="py-md pr-md text-on-surface font-medium">{z.query}</td>
                      <td className="py-md pr-md text-on-surface-variant">{z.city}</td>
                      <td className="py-md text-right font-label text-label-md text-on-surface tabular-nums">
                        {z.count}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </>
  );
}
