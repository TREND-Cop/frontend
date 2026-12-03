import { FeaturesResponse, formatDuration } from '../api/adminApi';

interface FeatureUsagePageProps {
  data: FeaturesResponse | null;
  loading: boolean;
}

export function FeatureUsagePage({ data, loading }: FeatureUsagePageProps) {
  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-lg">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-surface border border-outline rounded-card p-lg h-32 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-surface border border-outline rounded-card p-2xl text-on-surface-variant font-body text-body-md">
        No feature usage data available yet.
      </div>
    );
  }

  const { kpis, adoption, tutorials, time_by_screen, cohorts } = data;
  const maxDwell = Math.max(1, ...time_by_screen.map((s) => s.est_dwell_sec));
  const maxInitiated = Math.max(1, ...adoption.map((a) => a.initiated));

  const cohortCellClass = (val: number | null) => {
    if (val === null) return 'bg-surface-muted text-on-surface-variant';
    if (val >= 50) return 'bg-primary text-on-primary';
    if (val >= 30) return 'bg-chart-secondary text-on-primary';
    if (val >= 15) return 'bg-primary-tint text-on-primary-tint';
    return 'bg-surface-muted text-on-surface';
  };

  return (
    <>
      {/* 1. TOP KPI ROW (4 Cards matching Stitch features.html) */}
      <section
        aria-label="Feature usage KPIs"
        className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-lg items-stretch"
      >
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Most Used Feature
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              Top #{1}
            </span>
          </div>
          <p className="font-kpi text-headline-md text-on-surface">{kpis.most_used_feature}</p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {kpis.most_used_count.toLocaleString()} uses in {data.days} days
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Avg. Session Duration
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm tabular-nums shrink-0">
              {data.days}d avg
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {formatDuration(kpis.avg_session_sec)}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Measured across active sessions
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Completed Core Actions
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              Live D1
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {kpis.completed_core_actions.toLocaleString()}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Bookings, posts, services &amp; reviews
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Tutorial Completion Rate
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums shrink-0">
              {kpis.tutorial_skip_pct}% skipped
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {kpis.tutorial_completion_pct}%
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Highest skip: {kpis.highest_skip_step}
          </p>
        </article>
      </section>

      {/* 2. MIDDLE ROW (55% / 45%) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-stretch">
        {/* Left Card: Feature Adoption & Completed Actions */}
        <article className="lg:col-span-7 bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Feature Adoption &amp; Completed Actions
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Initiated vs. completed volume across primary workflows
              </p>
            </div>
            <div className="flex items-center gap-md shrink-0">
              <span className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-xs bg-surface-muted border border-outline-strong" />
                Initiated
              </span>
              <span className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-xs bg-primary" />
                Completed
              </span>
            </div>
          </header>

          <div className="flex flex-col gap-md">
            {adoption.map((item) => {
              const barPct =
                item.initiated > 0
                  ? Math.max(6, Math.round((item.initiated / maxInitiated) * 100))
                  : 0;
              return (
                <div key={item.key} className="flex flex-col gap-xs">
                  <div className="flex items-center justify-between gap-sm">
                    <span className="font-label text-label-md text-on-surface">{item.label}</span>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums shrink-0">
                      {item.sub}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* Right Card: Onboarding Tutorial Watch vs. Skip */}
        <article className="lg:col-span-5 bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">
              Onboarding Tutorial Watch vs. Skip
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Spotlight tutorial completion by Owner &amp; Staff tracks
            </p>
          </header>

          <div className="flex flex-col gap-xl">
            <div className="flex items-center gap-lg">
              <span className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface">
                <span className="w-2.5 h-2.5 rounded-xs bg-success" />
                Watched Full Tutorial
              </span>
              <span className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface">
                <span className="w-2.5 h-2.5 rounded-xs bg-error" />
                Skipped
              </span>
            </div>

            {/* Owner Tutorial */}
            <div className="flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-label text-label-md text-on-surface">
                  Owner Tutorial (Steps 1–11)
                </span>
                <span className="font-body text-body-sm text-on-surface-variant tabular-nums shrink-0">
                  {tutorials.owner.watched + tutorials.owner.skipped} total
                </span>
              </div>
              <div className="w-full h-7 rounded-md bg-surface-muted overflow-hidden flex">
                {tutorials.owner.pct_watched > 0 && (
                  <div
                    className="h-full bg-success flex items-center justify-center text-on-success font-label text-label-sm tabular-nums"
                    style={{ width: `${tutorials.owner.pct_watched}%` }}
                  >
                    {tutorials.owner.pct_watched}%
                  </div>
                )}
                {tutorials.owner.pct_skipped > 0 && (
                  <div
                    className="h-full bg-error flex items-center justify-center text-on-error font-label text-label-sm tabular-nums"
                    style={{ width: `${tutorials.owner.pct_skipped}%` }}
                  >
                    {tutorials.owner.pct_skipped}%
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between font-body text-body-sm text-on-surface-variant tabular-nums">
                <span>{tutorials.owner.watched} salons watched full</span>
                <span>{tutorials.owner.skipped} skipped</span>
              </div>
            </div>

            {/* Staff Tutorial */}
            <div className="flex flex-col gap-sm">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-label text-label-md text-on-surface">
                  Staff Tutorial (Steps 1–9)
                </span>
                <span className="font-body text-body-sm text-on-surface-variant tabular-nums shrink-0">
                  {tutorials.staff.watched + tutorials.staff.skipped} total
                </span>
              </div>
              <div className="w-full h-7 rounded-md bg-surface-muted overflow-hidden flex">
                {tutorials.staff.pct_watched > 0 && (
                  <div
                    className="h-full bg-success flex items-center justify-center text-on-success font-label text-label-sm tabular-nums"
                    style={{ width: `${tutorials.staff.pct_watched}%` }}
                  >
                    {tutorials.staff.pct_watched}%
                  </div>
                )}
                {tutorials.staff.pct_skipped > 0 && (
                  <div
                    className="h-full bg-error flex items-center justify-center text-on-error font-label text-label-sm tabular-nums"
                    style={{ width: `${tutorials.staff.pct_skipped}%` }}
                  >
                    {tutorials.staff.pct_skipped}%
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between font-body text-body-sm text-on-surface-variant tabular-nums">
                <span>{tutorials.staff.watched} staff watched full</span>
                <span>{tutorials.staff.skipped} skipped</span>
              </div>
            </div>
          </div>

          <div className="p-md rounded-md bg-warning-container border border-outline flex items-start gap-sm">
            <span
              className="material-symbols-outlined text-[18px] text-on-warning-container shrink-0 mt-xs"
              aria-hidden="true"
            >
              warning
            </span>
            <div className="flex flex-col gap-xs">
              <span className="font-label text-label-md text-on-warning-container">
                {tutorials.highest_skip_step
                  ? `Highest-Skip Step: Step ${tutorials.highest_skip_step}`
                  : 'Tutorial Skip Monitoring Active'}
              </span>
              <span className="font-body text-body-sm text-on-warning-container">
                {tutorials.highest_skip_step
                  ? 'Most owners/staff exit here — consider shortening this spotlight tip.'
                  : 'As new salons and staff complete or skip the spotlight tour, exact step drop-offs appear here.'}
              </span>
            </div>
          </div>
        </article>
      </section>

      {/* 3. BOTTOM ROW (50% / 50%) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-xl items-stretch">
        {/* Left Card: Time Spent by Screen */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">Time Spent by Screen</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Estimated active dwell time &amp; view counts across top app routes
            </p>
          </header>

          {time_by_screen.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant py-lg">
              No screen telemetry recorded yet. As users navigate the mobile/web apps, dwell metrics
              populate automatically.
            </p>
          ) : (
            <div className="flex flex-col gap-md">
              {time_by_screen.map((item, idx) => {
                const w = Math.max(8, Math.round((item.est_dwell_sec / maxDwell) * 100));
                const barColor =
                  idx < 3 ? 'bg-primary' : idx < 5 ? 'bg-chart-secondary' : 'bg-success';
                return (
                  <div key={item.screen} className="grid grid-cols-12 items-center gap-md">
                    <span
                      className="col-span-5 font-label text-label-md text-on-surface truncate"
                      title={item.screen}
                    >
                      {item.screen}
                    </span>
                    <div className="col-span-5 h-3 rounded-full bg-surface-muted overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${w}%` }} />
                    </div>
                    <span className="col-span-2 text-right font-label text-label-md text-on-surface tabular-nums">
                      {formatDuration(item.est_dwell_sec)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* Right Card: Retention & Engagement Cohorts */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header className="flex flex-wrap items-center justify-between gap-sm">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Retention &amp; Engagement Cohorts
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Weekly signup cohorts returning on Day 1, 7, 14 &amp; 30
              </p>
            </div>
            <div className="flex items-center gap-xs tabular-nums">
              <span className="px-sm py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm">
                DAU {cohorts.dau}
              </span>
              <span className="px-sm py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm">
                WAU {cohorts.wau}
              </span>
              <span className="px-sm py-xs rounded-full bg-primary text-on-primary font-label text-label-sm">
                MAU {cohorts.mau}
              </span>
            </div>
          </header>

          <div tabIndex={0} role="region" aria-label="Retention cohorts heatmap" className="table-scroll-region">
            <table className="w-full text-center border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="text-left pb-xs font-label text-label-sm text-on-surface-variant">
                    Cohort
                  </th>
                  <th className="pb-xs font-label text-label-sm text-on-surface-variant">Users</th>
                  <th className="pb-xs font-label text-label-sm text-on-surface-variant">Day 1</th>
                  <th className="pb-xs font-label text-label-sm text-on-surface-variant">Day 7</th>
                  <th className="pb-xs font-label text-label-sm text-on-surface-variant">Day 14</th>
                  <th className="pb-xs font-label text-label-sm text-on-surface-variant">Day 30</th>
                </tr>
              </thead>
              <tbody className="font-label text-label-sm tabular-nums">
                {cohorts.rows.map((row) => (
                  <tr key={row.cohort}>
                    <td className="text-left py-sm pr-sm text-on-surface font-medium whitespace-nowrap">
                      {row.cohort}
                    </td>
                    <td className="py-sm text-on-surface-variant">{row.users}</td>
                    {([row.d1, row.d7, row.d14, row.d30] as Array<number | null>).map((v, i) => (
                      <td key={i} className={`py-sm rounded-sm ${cohortCellClass(v)}`}>
                        {v === null ? '—' : `${v}%`}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </>
  );
}
