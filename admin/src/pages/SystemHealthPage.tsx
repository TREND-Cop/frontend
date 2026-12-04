import { useState } from 'react';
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
  formatRelativeTime,
  sendExecutiveSummaryNow,
  SystemHealthResponse,
  toggleAlertRule,
} from '../api/adminApi';

interface SystemHealthPageProps {
  data: SystemHealthResponse | null;
  loading: boolean;
  hours: 1 | 24 | 168;
  onHoursChange: (h: 1 | 24 | 168) => void;
  onRefresh: () => void;
}

export function SystemHealthPage({
  data,
  loading: _loading,
  hours,
  onHoursChange,
  onRefresh,
}: SystemHealthPageProps) {
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleToggle = async (key: string, current: boolean) => {
    setTogglingKey(key);
    setFeedback(null);
    try {
      await toggleAlertRule(key, !current);
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update alert rule',
      });
    } finally {
      setTogglingKey(null);
    }
  };

  const handleSendSummary = async () => {
    setSendingDigest(true);
    setFeedback(null);
    try {
      const res = await sendExecutiveSummaryNow();
      setFeedback({
        type: res.delivery === 'sent' ? 'ok' : 'err',
        text:
          res.delivery === 'sent'
            ? `Executive Summary sent via Brevo to ${res.recipient}.`
            : `Brevo delivery status: ${res.delivery} (${res.recipient}).`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send summary',
      });
    } finally {
      setSendingDigest(false);
    }
  };

  const windowLabel = hours === 168 ? '7d' : `${hours}h`;
  const unitLabel = hours === 168 ? 'req/day' : 'req/hr';

  const topControls = (
    <div className="flex flex-wrap items-center justify-between gap-md">
      <div
        role="tablist"
        aria-label="Telemetry window"
        className="inline-flex items-center p-xs rounded-full bg-surface border border-outline gap-xs"
      >
        {(
          [
            { h: 1, label: 'Last 1 Hour' },
            { h: 24, label: 'Last 24 Hours' },
            { h: 168, label: 'Last 7 Days' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.h}
            role="tab"
            type="button"
            aria-selected={hours === opt.h}
            onClick={() => onHoursChange(opt.h)}
            className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
              hours === opt.h
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={sendingDigest}
        onClick={() => void handleSendSummary()}
        className="inline-flex items-center gap-sm px-lg py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          mail
        </span>
        <span>{sendingDigest ? 'Sending Digest…' : 'Send 9 PM Summary Now'}</span>
      </button>
    </div>
  );

  if (!data || data.hours !== hours) {
    return (
      <>
        {topControls}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-lg">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-surface border border-outline rounded-card p-lg h-32 animate-pulse" />
          ))}
        </div>
      </>
    );
  }

  const { services, traffic_series, endpoints, client_errors, alert_rules } = data;
  const peakReq = Math.max(0, ...traffic_series.map((t) => t.requests));

  return (
    <>
      {feedback && (
        <div
          role="status"
          className={`px-lg py-md rounded-md font-label text-label-md flex items-center justify-between gap-md ${
            feedback.type === 'ok'
              ? 'bg-success-container text-on-success-container'
              : 'bg-warning-container text-on-warning-container'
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

      {topControls}

      {/* 1. TOP SERVICE STATUS ROW (5 Cards matching Stitch system.html) */}
      <section
        aria-label="Service statuses"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-lg items-stretch"
      >
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Cloudflare Workers API
            </span>
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                services.workers.status === 'operational' ? 'bg-success' : 'bg-warning'
              }`}
            />
          </div>
          <p className="font-kpi text-headline-md text-on-surface tabular-nums">
            {services.workers.uptime_pct}% Uptime
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {services.workers.avg_latency_ms}ms avg latency ({services.workers.total_requests} reqs)
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Cloudflare D1 Database
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-success shrink-0" />
          </div>
          <p className="font-kpi text-headline-md text-on-surface">Healthy</p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {services.d1.ping_ms}ms live ping query
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">Termii SMS OTP</span>
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                services.termii.status === 'operational' ? 'bg-success' : 'bg-warning'
              }`}
            />
          </div>
          <p className="font-kpi text-headline-md text-on-surface tabular-nums">
            {services.termii.delivered_pct}% Delivered
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {services.termii.failed} failed of {services.termii.total} ({windowLabel})
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Brevo Email &amp; Alerts
            </span>
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                services.brevo.status === 'operational' ? 'bg-success' : 'bg-warning'
              }`}
            />
          </div>
          <p className="font-kpi text-headline-md text-on-surface tabular-nums">
            {services.brevo.delivered_pct}% Delivered
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {services.brevo.failed} failed ({windowLabel}) • Cron active
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Cloudinary Media CDN
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-success shrink-0" />
          </div>
          <p className="font-kpi text-headline-md text-on-surface">Operational</p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {services.cloudinary.success_pct}% upload success ({services.cloudinary.uploads} calls)
          </p>
        </article>
      </section>

      {/* 2. MIDDLE ROW (60% / 40%) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-stretch">
        {/* Left Card: API Request Volume & Error Rate */}
        <article className="lg:col-span-7 bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-lg h-full">
          <header className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                API Request Volume &amp; Error Rate (4xx / 5xx)
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Worker throughput vs. failed responses across the last {windowLabel}
              </p>
            </div>
            <span className="inline-flex items-center px-md py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm tabular-nums">
              Peak: {peakReq.toLocaleString()} {unitLabel}
            </span>
          </header>

          <div className="w-full h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={traffic_series} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradReqHealth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#000814" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#000814" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#EBEBF5" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="hour"
                  tick={{ fill: '#606066', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, 'auto']}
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
                <Area
                  type="linear"
                  dataKey="requests"
                  name="Total Requests"
                  stroke="#000814"
                  strokeWidth={2.2}
                  fill="url(#gradReqHealth)"
                />
                <Area
                  type="linear"
                  dataKey="errors"
                  name="4xx / 5xx Errors"
                  stroke="#CC2929"
                  strokeWidth={2}
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center gap-lg pt-xs">
            <span className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface">
              <span className="w-2.5 h-2.5 rounded-full bg-primary" />
              Total Requests
            </span>
            <span className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface">
              <span className="w-2.5 h-2.5 rounded-full bg-error" />
              4xx / 5xx Errors ({services.workers.error_rate_pct}% avg)
            </span>
          </div>
        </article>

        {/* Right Card: Slowest & Most Called Endpoints */}
        <article className="lg:col-span-5 bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-md h-full">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">
              Slowest &amp; Most Called Endpoints
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              API route volume, latency &amp; error rate ({windowLabel})
            </p>
          </header>

          <div tabIndex={0} role="region" aria-label="API endpoints table" className="table-scroll-region">
            <table className="w-full min-w-[520px] text-left border-collapse">
              <thead>
                <tr className="border-b border-outline">
                  <th className="pb-sm pr-md font-label text-label-sm text-on-surface-variant uppercase">
                    Endpoint
                  </th>
                  <th className="pb-sm pr-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Calls
                  </th>
                  <th className="pb-sm pr-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                    P95
                  </th>
                  <th className="pb-sm font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Errors
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline font-body text-body-sm tabular-nums">
                {endpoints.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-xl text-on-surface-variant">
                      Live API call telemetry is now recording — check back after requests arrive.
                    </td>
                  </tr>
                ) : (
                  endpoints.map((ep) => (
                    <tr key={ep.endpoint}>
                      <td className="py-md pr-sm font-label text-label-sm text-on-surface font-mono">
                        {ep.endpoint}
                      </td>
                      <td className="py-md pr-sm text-right text-on-surface-variant">
                        {ep.calls.toLocaleString()}
                      </td>
                      <td className="py-md pr-sm text-right text-on-surface">{ep.p95_ms}ms</td>
                      <td className="py-md text-right">
                        <span
                          className={`inline-flex px-sm py-xs rounded-full font-label text-label-sm ${
                            ep.error_rate_pct > 5
                              ? 'bg-error-container text-on-error-container'
                              : ep.error_rate_pct > 0.5
                                ? 'bg-warning-container text-on-warning-container'
                                : 'bg-success-container text-on-success-container'
                          }`}
                        >
                          {ep.error_rate_pct}%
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
        {/* Left Card: Recent Frontend Crashes & Client Errors */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-md h-full">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">
              Recent Frontend Crashes &amp; Client Errors
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Captured client exceptions across Web, Android &amp; iOS builds
            </p>
          </header>

          <div tabIndex={0} role="region" aria-label="Frontend client errors" className="table-scroll-region">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="border-b border-outline">
                  <th className="pb-sm pr-md font-label text-label-sm text-on-surface-variant uppercase">
                    Error Message
                  </th>
                  <th className="pb-sm pr-md font-label text-label-sm text-on-surface-variant uppercase">
                    Platform
                  </th>
                  <th className="pb-sm pr-md font-label text-label-sm text-on-surface-variant uppercase">
                    Screen
                  </th>
                  <th className="pb-sm pr-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Users
                  </th>
                  <th className="pb-sm font-label text-label-sm text-on-surface-variant uppercase text-right">
                    Last Seen
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline font-body text-body-sm tabular-nums">
                {client_errors.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-xl text-on-surface-variant">
                      No frontend client errors reported in the last {windowLabel}.
                    </td>
                  </tr>
                ) : (
                  client_errors.map((ce, idx) => (
                    <tr key={`${ce.message}-${idx}`}>
                      <td className="py-md pr-sm text-on-surface font-medium">{ce.message}</td>
                      <td className="py-md pr-sm">
                        <span className="inline-flex px-sm py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm capitalize">
                          {ce.platform}
                        </span>
                      </td>
                      <td className="py-md pr-sm text-on-surface-variant font-mono text-[11px]">
                        {ce.screen}
                      </td>
                      <td className="py-md pr-sm text-right text-on-surface">{ce.users}</td>
                      <td className="py-md text-right text-on-surface-variant whitespace-nowrap">
                        {formatRelativeTime(ce.last_seen)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        {/* Right Card: Alert Rules & Notifications */}
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-md h-full">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">
              Alert Rules &amp; Notifications
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Automated Brevo Email thresholds &amp; 9:00 PM WAT executive summary cron
            </p>
          </header>

          <div className="flex flex-col divide-y divide-outline">
            {alert_rules.map((rule) => (
              <div key={rule.key} className="py-md flex items-center justify-between gap-md">
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">{rule.label}</span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {rule.description} ({rule.recipient_email})
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  disabled={togglingKey === rule.key}
                  onClick={() => void handleToggle(rule.key, rule.enabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full p-xs transition-colors duration-state-change disabled:opacity-50 ${
                    rule.enabled ? 'bg-primary' : 'bg-surface-muted'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-on-primary transition-transform duration-state-change ${
                      rule.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </article>
      </section>
    </>
  );
}
