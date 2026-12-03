import { formatRelativeTime, FunnelKey, FunnelsResponse, LeadsResponse } from '../api/adminApi';

interface FunnelsPageProps {
  activeFunnel: FunnelKey;
  onFunnelChange: (funnel: FunnelKey) => void;
  data: FunnelsResponse | null;
  leadsData?: LeadsResponse | null;
  loading: boolean;
  onOpenDroppedLeads?: () => void;
}

const FUNNEL_TABS: Array<{ id: FunnelKey; label: string; title: string }> = [
  { id: 'client', label: 'Client Signup Funnel', title: 'Client Signup Funnel — Step-by-Step Drop-Off' },
  {
    id: 'business',
    label: 'Business Owner Onboarding',
    title: 'Business Owner Onboarding — Step-by-Step Drop-Off',
  },
  { id: 'staff', label: 'Staff Onboarding', title: 'Staff Onboarding — Step-by-Step Drop-Off' },
  {
    id: 'booking',
    label: 'Booking Checkout Funnel',
    title: 'Booking Checkout Funnel — Step-by-Step Drop-Off',
  },
];

export function FunnelsPage({
  activeFunnel,
  onFunnelChange,
  data,
  leadsData,
  loading,
  onOpenDroppedLeads,
}: FunnelsPageProps) {
  const currentTab = FUNNEL_TABS.find((t) => t.id === activeFunnel) || FUNNEL_TABS[0];
  const isCurrentFunnel = data?.funnel === activeFunnel;
  const steps = isCurrentFunnel ? data?.steps || [] : [];
  const lastStep = steps[steps.length - 1];
  const maxStepCount = Math.max(1, ...steps.map((s) => s.count));

  const worstDropStep = steps.slice(1).reduce<(typeof steps)[number] | null>((acc, s) => {
    if (!acc || s.dropoff_pct > acc.dropoff_pct) return s;
    return acc;
  }, null);

  return (
    <>
      {/* 1. FUNNEL SELECTOR TABS */}
      <section aria-label="Funnel views" className="flex flex-wrap items-center justify-between gap-md">
        <div
          role="tablist"
          aria-label="Funnel pipelines"
          className="inline-flex flex-wrap items-center p-xs rounded-full bg-surface border border-outline gap-xs shadow-[0_2px_12px_rgba(0,8,20,0.03)]"
        >
          {FUNNEL_TABS.map((tab) => {
            const selected = activeFunnel === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => onFunnelChange(tab.id)}
                className={`px-lg py-sm rounded-full font-label text-label-md transition-colors duration-state-change ${
                  selected
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-lg">
          <div className="flex items-center gap-xs">
            <span className="font-body text-body-sm text-on-surface-variant">
              Overall Completion:
            </span>
            <span className="font-label text-label-lg text-success tabular-nums">
              {lastStep
                ? `${lastStep.overall_conversion_pct}% (${lastStep.count.toLocaleString()})`
                : '—'}
            </span>
          </div>
          <div className="flex items-center gap-xs">
            <span className="font-body text-body-sm text-on-surface-variant">Total Steps:</span>
            <span className="font-label text-label-lg text-on-surface tabular-nums">
              {steps.length}
            </span>
          </div>
        </div>
      </section>

      {/* 2. LARGE VISUAL STEP-BY-STEP DROP-OFF BAR CHART */}
      <section>
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-xl">
          <header className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                {currentTab.title}
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Exact user counts, step conversion, red drop-off deltas &amp; tracked screen route
              </p>
            </div>
            <div className="flex items-center gap-md">
              <span className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-xs bg-primary" />
                Active Users
              </span>
              <span className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-xs bg-error-container border border-error" />
                Drop-off %
              </span>
            </div>
          </header>

          {(!isCurrentFunnel || (loading && steps.length === 0)) ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-lg">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-64 rounded-md bg-surface-subtle animate-pulse" />
              ))}
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${
                steps.length >= 7 ? '2xl:grid-cols-7' : '2xl:grid-cols-6'
              } gap-lg items-end`}
            >
              {steps.map((s, idx) => {
                const isFinal = idx === steps.length - 1;
                const heightPct = Math.round((s.count / maxStepCount) * 100);
                return (
                  <div
                    key={s.step}
                    className="flex flex-col gap-sm p-lg rounded-md bg-surface-subtle border border-outline"
                  >
                    <div className="flex items-center justify-between gap-xs">
                      <span className="font-label text-label-sm text-on-surface-variant">
                        Step {idx + 1}
                      </span>
                      {idx === 0 ? (
                        <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface-variant font-label text-label-sm">
                          Entry
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-sm py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm tabular-nums">
                          -{s.dropoff_pct}% drop
                        </span>
                      )}
                    </div>

                    <div className="h-40 flex items-end justify-center pt-md">
                      <div className="w-full bg-surface-muted rounded-md h-full flex items-end overflow-hidden p-xs">
                        <div
                          className={`w-full ${
                            isFinal ? 'bg-success' : 'bg-primary'
                          } rounded-sm transition-all duration-surface-enter`}
                          style={{ height: `${s.count > 0 ? Math.max(heightPct, 10) : 4}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-xs pt-xs">
                      <span className="font-label text-label-md text-on-surface">{s.label}</span>
                      <div className="flex items-baseline justify-between gap-xs tabular-nums">
                        <span className="font-kpi text-headline-md text-on-surface">
                          {s.count.toLocaleString()}
                        </span>
                        <span className="font-label text-label-sm text-on-surface-variant">
                          {s.step_conversion_pct}%
                        </span>
                      </div>
                      <div className="flex items-center gap-xs pt-xs border-t border-outline">
                        <span
                          className="material-symbols-outlined text-[14px] text-on-surface-variant shrink-0"
                          aria-hidden="true"
                        >
                          route
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant truncate">
                          {s.screen}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </section>

      {/* 3. TOP EXIT SCREENS TABLE */}
      <section>
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Top Exit Screens</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Last screen seen per session — highest abandonment points across the app
              </p>
            </div>
            {worstDropStep && worstDropStep.dropoff_pct > 0 && (
              <span className="inline-flex items-center px-md py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm tabular-nums">
                Highest Friction: {worstDropStep.label} (-{worstDropStep.dropoff_pct}%)
              </span>
            )}
          </header>

          <div tabIndex={0} role="region" aria-label="Top exit screens table" className="table-scroll-region">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline">
                  <th className="pb-md pr-md font-label text-label-sm text-on-surface-variant uppercase">
                    Exit Screen Route
                  </th>
                  <th className="pb-md pr-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Session Exits ({data?.days || 30}d)
                  </th>
                  <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Share of Exits
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline font-body text-body-md">
                {(!data?.top_exit_screens || data.top_exit_screens.length === 0) ? (
                  <tr>
                    <td colSpan={3} className="py-xl text-on-surface-variant">
                      No exit screen telemetry recorded yet. Sessions tracked by the app SDK will
                      automatically populate this table.
                    </td>
                  </tr>
                ) : (
                  (() => {
                    const totalExits =
                      data.top_exit_screens.reduce((acc, r) => acc + r.exits, 0) || 1;
                    return data.top_exit_screens.map((row) => {
                      const pct = Math.round((row.exits / totalExits) * 1000) / 10;
                      return (
                        <tr key={row.screen}>
                          <td className="py-md pr-md text-on-surface font-medium font-mono text-[12px]">
                            {row.screen}
                          </td>
                          <td className="py-md pr-md text-right font-label text-label-md text-on-surface tabular-nums">
                            {row.exits.toLocaleString()}
                          </td>
                          <td className="py-md text-right">
                            <span className="inline-flex items-center px-sm py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm tabular-nums">
                              {pct}%
                            </span>
                          </td>
                        </tr>
                      );
                    });
                  })()
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {/* 3. DROPPED SIGNUPS RECOVERY CARD */}
      <section>
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-md">
          <header className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Dropped Signups Ready to Call ({leadsData?.summary.total_open ?? 0})
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Users who passed phone &amp; password (Step 1) and dropped off before finishing onboarding
              </p>
            </div>
            {onOpenDroppedLeads && (
              <button
                type="button"
                onClick={onOpenDroppedLeads}
                className="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
              >
                <span>Manage All Dropped Signups →</span>
              </button>
            )}
          </header>

          {!leadsData || leadsData.items.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">
              No dropped signup contacts captured yet. Contacts are saved automatically when new users pass Step 1 (phone + password).
            </p>
          ) : (
            <div className="divide-y divide-outline border border-outline rounded-md">
              {leadsData.items.slice(0, 5).map((lead) => (
                <div
                  key={lead.id}
                  className="px-lg py-md flex flex-wrap items-center justify-between gap-sm"
                >
                  <div className="flex flex-col">
                    <div className="flex items-center gap-xs flex-wrap">
                      <span className="font-mono text-[13px] font-semibold text-on-surface tabular-nums">
                        {lead.phone || lead.email}
                      </span>
                      <span
                        className={`px-sm py-[1px] rounded-full font-label text-[10px] ${
                          lead.role === 'business'
                            ? 'bg-primary-tint text-on-primary-tint'
                            : 'bg-success-container text-on-success-container'
                        }`}
                      >
                        {lead.role === 'business' ? 'Business Owner' : 'Client'}
                      </span>
                      <span className="px-sm py-[1px] rounded-full bg-surface-muted text-on-surface font-label text-[10px] capitalize">
                        Dropped at: {lead.last_step.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {formatRelativeTime(lead.updated_at)} • Status: {lead.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-xs">
                    {lead.phone && (
                      <a
                        href={`tel:${lead.phone}`}
                        className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
                      >
                        <span className="material-symbols-outlined text-[14px]">call</span>
                        <span>Call</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </>
  );
}
