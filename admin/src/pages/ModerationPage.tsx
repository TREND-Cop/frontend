import { useState } from 'react';
import {
  formatRelativeTime,
  formatShortDate,
  moderateAiMedia,
  moderatePortfolioPhoto,
  ModerationResponse,
  performSalonAction,
  resolveReviewReport,
  resolveSupportReport,
  toggleAiReviewAgent,
} from '../api/adminApi';
import { ChatTargetHint } from '../components/ChatDrawer';

interface ModerationPageProps {
  data: ModerationResponse | null;
  loading: boolean;
  filter: 'pending' | 'resolved' | 'all';
  onFilterChange: (f: 'pending' | 'resolved' | 'all') => void;
  onRefresh: () => void;
  onMessagePeer: (target: ChatTargetHint) => void;
  onOpenMessagesHub: () => void;
}

function reporterRoleBadge(role?: string | null) {
  const r = String(role || 'client').toLowerCase();
  if (r === 'business') return { label: 'Salon Admin', cls: 'bg-primary-tint text-on-primary-tint' };
  if (r === 'staff') return { label: 'Staff', cls: 'bg-surface-muted text-on-surface' };
  return { label: 'Client', cls: 'bg-success-container text-on-success-container' };
}

export function ModerationPage({
  data,
  loading,
  filter,
  onFilterChange,
  onRefresh,
  onMessagePeer,
  onOpenMessagesHub,
}: ModerationPageProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [queueTab, setQueueTab] = useState<'ai_media' | 'issues' | 'reviews'>('ai_media');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleAiMediaAction = async (mediaId: string, action: 'approve' | 'reject') => {
    setBusyId(mediaId);
    setFeedback(null);
    try {
      await moderateAiMedia(mediaId, action);
      setFeedback({
        type: 'ok',
        text:
          action === 'approve'
            ? 'Photo approved and published to the marketplace.'
            : 'AI photo rejected, deleted from Cloudinary, hash blacklisted & warning sent to salon.',
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to moderate AI media item',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAgent = async (nextEnabled: boolean) => {
    setBusyId('ai_agent_toggle');
    setFeedback(null);
    try {
      await toggleAiReviewAgent(nextEnabled);
      setFeedback({
        type: 'ok',
        text: nextEnabled
          ? '24/7 Autonomous AI Review Agent enabled (auto-approves genuine photos, never deletes).'
          : 'Autonomous AI Review Agent paused — all suspicious photos will wait for manual review.',
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to toggle AI review agent',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspendOffender = async (salonId: string, salonName: string) => {
    setBusyId(salonId);
    setFeedback(null);
    try {
      await performSalonAction(salonId, 'suspend');
      setFeedback({ type: 'ok', text: `${salonName} suspended for repeated AI photo uploads.` });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to suspend salon',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSupportAction = async (reportId: string, action: 'resolve' | 'dismiss') => {
    setBusyId(reportId);
    setFeedback(null);
    try {
      await resolveSupportReport(reportId, action);
      setFeedback({
        type: 'ok',
        text: action === 'resolve' ? 'Report marked as resolved.' : 'Report dismissed.',
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update report',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewAction = async (
    reportId: string,
    action: 'dismiss' | 'remove_review' | 'suspend_user'
  ) => {
    setBusyId(reportId);
    setFeedback(null);
    try {
      await resolveReviewReport(reportId, action);
      setFeedback({ type: 'ok', text: `Report updated (${action.replace('_', ' ')}).` });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to resolve report',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handlePhotoAction = async (photoId: string, action: 'approve' | 'remove') => {
    setBusyId(photoId);
    setFeedback(null);
    try {
      await moderatePortfolioPhoto(photoId, action);
      setFeedback({
        type: 'ok',
        text: action === 'approve' ? 'Portfolio upload approved.' : 'Portfolio upload removed.',
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to moderate upload',
      });
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-lg">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-surface border border-outline rounded-card p-lg h-32 animate-pulse" />
        ))}
      </div>
    );
  }

  const kpis = data?.kpis || {
    pending_reviews: 0,
    pending_issue_reports: 0,
    pending_ai_media: 0,
    pending_total_reports: 0,
    flagged_photos: 0,
    account_deletions: 0,
    otp_flags: 0,
  };
  const aiStats = data?.ai_stats || {
    pending_count: 0,
    agent_approved_count: 0,
    blocked_count: 0,
    sightengine_configured: false,
    agent_configured: false,
    agent_enabled: true,
    repeat_offenders: [],
  };
  const aiMediaQueue = data?.ai_media_queue || [];
  const pendingTotal =
    kpis.pending_total_reports ??
    Number(kpis.pending_reviews || 0) +
      Number(kpis.pending_issue_reports || 0) +
      Number(kpis.pending_ai_media || 0);
  const reports = data?.review_reports || [];
  const supportReports = data?.support_reports || [];
  const photos = data?.portfolio_items || [];
  const deletions = data?.deletion_reasons || [];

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

      {/* 1. TOP KPI ROW (4 Cards matching Stitch moderation.html) */}
      <section
        aria-label="Moderation KPIs"
        className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-lg items-stretch"
      >
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Pending Reports
            </span>
            <span
              className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm shrink-0 ${
                pendingTotal > 0
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              {pendingTotal > 0 ? 'Requires action' : 'Clear'}
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {pendingTotal}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {aiStats.pending_count} AI photos • {kpis.pending_issue_reports || 0} issues • {kpis.pending_reviews} reviews
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Unapproved Portfolio Photos
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm shrink-0">
              Awaiting check
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">{kpis.flagged_photos}</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Staff work uploads awaiting approval
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Account Deletions ({data?.days || 30}d)
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface-variant font-label text-label-sm shrink-0">
              Exit feedback
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {kpis.account_deletions}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {deletions[0] ? `Top reason: ${deletions[0].reason}` : 'No deletions recorded'}
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              OTP Delivery Failures (24h)
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm shrink-0">
              Monitoring
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">{kpis.otp_flags}</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Failed Termii / Brevo OTP events
          </p>
        </article>
      </section>

      {/* 1B. AI AUTHENTICITY GATEKEEPER + 24/7 REVIEW AGENT STATUS */}
      <section className="flex flex-col gap-md">
        <article className="bg-surface text-on-surface border border-outline rounded-card p-xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-md min-w-0 flex-1">
            <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">verified_user</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-xs flex-wrap">
                <h2 className="font-title text-title-md text-on-surface">
                  AI Content Gatekeeper &amp; Review Agent
                </h2>
                <span className="px-sm py-[2px] rounded-full bg-success-container text-on-success-container font-label text-[11px]">
                  Layer 1 Forensics: Active
                </span>
                <span
                  className={`px-sm py-[2px] rounded-full font-label text-[11px] ${
                    aiStats.sightengine_configured
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-warning-container text-on-warning-container'
                  }`}
                >
                  {aiStats.sightengine_configured
                    ? 'Layer 2 Sightengine: Active'
                    : 'Layer 2 Sightengine: Pending Keys'}
                </span>
                <span
                  className={`px-sm py-[2px] rounded-full font-label text-[11px] ${
                    aiStats.agent_configured && aiStats.agent_enabled
                      ? 'bg-primary-tint text-on-primary-tint'
                      : 'bg-surface-muted text-on-surface-variant'
                  }`}
                >
                  {aiStats.agent_configured && aiStats.agent_enabled
                    ? 'Layer 3 Review Agent: 24/7 Active'
                    : 'Layer 3 Review Agent: Paused'}
                </span>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant mt-[2px]">
                Salons are never blocked from uploading. The Agent auto-approves genuine photos 24/7 when you&apos;re away, <strong>never deletes</strong> unsure images, and flags suspected AI photos (hidden from customers) for your review.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-md shrink-0 tabular-nums">
            <div className="text-right">
              <p className="font-kpi text-[20px] leading-tight text-warning">{aiStats.pending_count}</p>
              <p className="font-body text-[11px] text-on-surface-variant">Flagged</p>
            </div>
            <div className="w-px h-8 bg-outline" />
            <div className="text-right">
              <p className="font-kpi text-[20px] leading-tight text-success">
                {aiStats.agent_approved_count || 0}
              </p>
              <p className="font-body text-[11px] text-on-surface-variant">Agent Approved</p>
            </div>
            <div className="w-px h-8 bg-outline" />
            <div className="text-right">
              <p className="font-kpi text-[20px] leading-tight text-error">{aiStats.blocked_count}</p>
              <p className="font-body text-[11px] text-on-surface-variant">Rejected</p>
            </div>
            <button
              type="button"
              disabled={busyId === 'ai_agent_toggle'}
              onClick={() => void handleToggleAgent(!aiStats.agent_enabled)}
              className={`px-md py-xs rounded-full font-label text-label-sm border transition-colors ${
                aiStats.agent_enabled
                  ? 'bg-primary text-on-primary border-primary hover:opacity-90'
                  : 'bg-surface-subtle text-on-surface border-outline hover:bg-surface-muted'
              }`}
            >
              {aiStats.agent_enabled ? 'Agent: ON' : 'Agent: OFF'}
            </button>
          </div>
        </article>

        {aiStats.repeat_offenders.length > 0 && (
          <article className="bg-error-container/50 text-on-surface border border-error/30 rounded-card p-lg flex flex-col gap-sm">
            <div className="flex items-center gap-xs">
              <span className="material-symbols-outlined text-[18px] text-error">warning</span>
              <h3 className="font-label text-label-md text-error">
                Repeat AI Upload Offenders (3+ Strikes)
              </h3>
            </div>
            <div className="flex flex-wrap gap-sm">
              {aiStats.repeat_offenders.map((off) => (
                <div
                  key={off.id}
                  className="px-md py-sm rounded-md bg-surface border border-outline flex items-center gap-md"
                >
                  <div>
                    <p className="font-label text-label-sm text-on-surface">
                      {off.name} ({off.ai_strikes} strikes)
                    </p>
                    <p className="font-body text-[11px] text-on-surface-variant">
                      {off.city || 'Nigeria'} {off.suspended ? '• Suspended' : '• Active'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onMessagePeer({ id: off.owner_id || off.id, name: off.name, role: 'business' })
                    }
                    className="px-sm py-xs rounded-full bg-surface-subtle border border-outline font-label text-[11px] text-on-surface hover:bg-surface-muted"
                  >
                    Message
                  </button>
                  {!off.suspended && (
                    <button
                      type="button"
                      disabled={busyId === off.id}
                      onClick={() => void handleSuspendOffender(off.id, off.name)}
                      className="px-sm py-xs rounded-full bg-error text-on-error font-label text-[11px] hover:opacity-90 disabled:opacity-40"
                    >
                      Suspend
                    </button>
                  )}
                </div>
              ))}
            </div>
          </article>
        )}
      </section>

      {/* 2. MAIN SPLIT LAYOUT (60% / 40%) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
        {/* Left Card: Incoming Issue/Support Reports & Review Flags Queue */}
        <article className="lg:col-span-7 bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Incoming Reports Queue
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Inspect who reported, read full details, reply directly, or resolve in one click
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-sm">
              <button
                type="button"
                onClick={onOpenMessagesHub}
                className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface-subtle border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted"
              >
                <span className="material-symbols-outlined text-[15px]">forum</span>
                <span>Open Messages Hub</span>
              </button>
              <div
                role="tablist"
                aria-label="Report queue filter"
                className="inline-flex items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs"
              >
                {(['pending', 'resolved', 'all'] as const).map((f) => (
                  <button
                    key={f}
                    role="tab"
                    type="button"
                    aria-selected={filter === f}
                    onClick={() => onFilterChange(f)}
                    className={`px-md py-xs rounded-full font-label text-label-sm capitalize transition-colors ${
                      filter === f
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </header>

          {/* Sub-tabs: AI Media Queue vs Issue & Support Reports vs Review Flags */}
          <div className="flex flex-wrap items-center gap-xs border-b border-outline pb-md">
            <button
              type="button"
              onClick={() => setQueueTab('ai_media')}
              className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                queueTab === 'ai_media'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-subtle text-on-surface-variant hover:text-on-surface'
              }`}
            >
              AI Media Queue ({aiMediaQueue.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueTab('issues')}
              className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                queueTab === 'issues'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-subtle text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Issue &amp; Support Reports ({supportReports.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueTab('reviews')}
              className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                queueTab === 'reviews'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-subtle text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Reported Reviews ({reports.length})
            </button>
          </div>

          {queueTab === 'ai_media' ? (
            aiMediaQueue.length === 0 ? (
              <div className="p-xl rounded-lg bg-surface-subtle border border-outline text-on-surface-variant font-body text-body-md">
                {filter === 'pending'
                  ? 'No quarantined AI-suspected photos awaiting review. Switch filter to "All" or "Resolved" to view auto-blocked attempts and approved uploads.'
                  : 'No scanned showcase media uploads recorded yet. Salon, Service, and Portfolio uploads will appear here with their AI authenticity scores.'}
              </div>
            ) : (
              <div className="flex flex-col gap-lg">
                {aiMediaQueue.map((item) => {
                  const scoreBadge =
                    item.ai_score_pct >= 80
                      ? 'bg-error-container text-on-error-container'
                      : item.ai_score_pct >= 45
                        ? 'bg-warning-container text-on-warning-container'
                        : 'bg-success-container text-on-success-container';
                  return (
                    <div
                      key={item.id}
                      className="p-lg rounded-lg border border-outline bg-surface-subtle flex flex-col sm:flex-row gap-md"
                    >
                      {/* Thumbnail or Hard-Blocked placeholder */}
                      <div className="w-full sm:w-28 h-28 rounded-md border border-outline bg-surface overflow-hidden shrink-0 flex items-center justify-center">
                        {item.url ? (
                          <a href={item.url} target="_blank" rel="noreferrer" className="block w-full h-full">
                            <img
                              src={item.url}
                              alt="Flagged salon upload"
                              className="w-full h-full object-cover"
                            />
                          </a>
                        ) : (
                          <div className="flex flex-col items-center justify-center p-sm text-center text-error">
                            <span className="material-symbols-outlined text-[24px]">block</span>
                            <span className="font-label text-[10px] mt-xs">Blocked pre-upload</span>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col gap-sm">
                        <div className="flex flex-wrap items-center justify-between gap-xs">
                          <div className="flex items-center gap-xs flex-wrap">
                            <span className="font-label text-label-md text-on-surface">
                              {item.salon_name || item.uploader_name || 'Salon Upload'}
                            </span>
                            <span className="px-xs py-[1px] rounded-full bg-surface-muted text-on-surface font-label text-[10px] capitalize">
                              {item.context.replace(/_/g, ' ')}
                            </span>
                            {item.salon_ai_strikes > 0 && (
                              <span className="px-xs py-[1px] rounded-full bg-error-container text-on-error-container font-label text-[10px]">
                                {item.salon_ai_strikes} AI strike{item.salon_ai_strikes === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>
                          <span className={`px-sm py-[2px] rounded-full font-label text-label-sm tabular-nums ${scoreBadge}`}>
                            AI Risk: {item.ai_score_pct}%
                          </span>
                        </div>

                        <p className="font-body text-body-sm text-on-surface-variant">
                          {item.width > 0 ? `${item.width}×${item.height}px • ` : ''}
                          Engine: {item.engine} • {formatRelativeTime(item.created_at)}
                        </p>

                        {item.agent_reason && (
                          <p className="font-body text-body-sm text-on-surface bg-surface border border-outline rounded-md px-sm py-xs">
                            <strong>AI Review Agent{item.agent_confidence ? ` (${item.agent_confidence}%)` : ''}:</strong>{' '}
                            {item.agent_reason}
                          </p>
                        )}

                        {item.flags.length > 0 && (
                          <div className="flex flex-wrap gap-xs">
                            {item.flags.map((fl, idx) => (
                              <span
                                key={idx}
                                className="px-sm py-[2px] rounded-md bg-surface border border-outline font-body text-[11px] text-on-surface"
                              >
                                {fl}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-sm pt-xs">
                          <div className="flex flex-wrap items-center gap-xs">
                            {item.status === 'pending_review' ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => void handleAiMediaAction(item.id, 'approve')}
                                  className="px-md py-xs rounded-full bg-success text-on-success font-label text-label-sm hover:opacity-90 disabled:opacity-40"
                                >
                                  Approve &amp; Publish
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => void handleAiMediaAction(item.id, 'reject')}
                                  className="px-md py-xs rounded-full bg-error text-on-error font-label text-label-sm hover:opacity-90 disabled:opacity-40"
                                >
                                  Reject, Delete &amp; Warn
                                </button>
                              </>
                            ) : item.status === 'agent_approved' ? (
                              <>
                                <span className="inline-flex items-center px-sm py-xs rounded-full bg-primary-tint text-on-primary-tint font-label text-label-sm">
                                  Agent Approved (Live)
                                </span>
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => void handleAiMediaAction(item.id, 'approve')}
                                  className="px-md py-xs rounded-full bg-surface border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted disabled:opacity-40"
                                >
                                  Confirm Genuine
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => void handleAiMediaAction(item.id, 'reject')}
                                  className="px-md py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm hover:opacity-90 disabled:opacity-40"
                                >
                                  Override: Reject &amp; Delete
                                </button>
                              </>
                            ) : (
                              <span
                                className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm capitalize ${
                                  item.status === 'approved'
                                    ? 'bg-success-container text-on-success-container'
                                    : 'bg-error-container text-on-error-container'
                                }`}
                              >
                                {item.status} {item.reviewed_by ? `by ${item.reviewed_by}` : ''}
                              </span>
                            )}
                          </div>
                          {(item.salon_owner_id || item.business_id) && (
                            <button
                              type="button"
                              onClick={() =>
                                onMessagePeer({
                                  id: (item.salon_owner_id || item.business_id)!,
                                  name: item.salon_name || 'Salon Owner',
                                  role: 'business',
                                })
                              }
                              className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted"
                            >
                              <span className="material-symbols-outlined text-[14px]">chat_bubble</span>
                              <span>Message Salon</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : queueTab === 'issues' ? (
            supportReports.length === 0 ? (
              <div className="p-xl rounded-lg bg-surface-subtle border border-outline text-on-surface-variant font-body text-body-md">
                {filter === 'all'
                  ? 'No issue or support reports submitted yet. Reports from clients and salons appear here and in Messages → Reports.'
                  : `No ${filter} issue or support reports in the queue.`}
              </div>
            ) : (
              <div className="flex flex-col gap-lg">
                {supportReports.map((sr) => {
                  const badge = reporterRoleBadge(sr.reporter_role);
                  const reporterDisplay =
                    sr.reporter_salon_name
                      ? `${sr.reporter_salon_name} (${sr.reporter_name || 'Owner'})`
                      : sr.reporter_name || 'TREND User';
                  return (
                    <div
                      key={sr.id}
                      className="p-lg rounded-lg border border-outline bg-surface-subtle flex flex-col gap-md"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-sm">
                        <div className="flex flex-col gap-[2px]">
                          <div className="flex items-center gap-xs flex-wrap">
                            <span className="font-label text-label-md text-on-surface">
                              {reporterDisplay}
                            </span>
                            <span className={`px-sm py-[2px] rounded-full font-label text-[10px] ${badge.cls}`}>
                              {badge.label}
                            </span>
                            <span className="font-body text-body-sm text-on-surface-variant">
                              • {formatRelativeTime(sr.created_at)}
                            </span>
                          </div>
                          {(sr.reporter_phone || sr.reporter_email) && (
                            <span className="font-body text-body-sm text-on-surface-variant">
                              {[sr.reporter_phone, sr.reporter_email].filter(Boolean).join(' • ')}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center px-sm py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm capitalize">
                          {sr.category.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="p-md rounded-md bg-surface border border-outline flex flex-col gap-xs">
                        <div className="flex flex-wrap items-center justify-between gap-xs">
                          <span className="font-label text-label-md text-on-surface">
                            {sr.reason}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                            {formatShortDate(sr.created_at)}
                          </span>
                        </div>
                        {sr.target_name && (
                          <p className="font-label text-label-sm text-on-surface-variant">
                            Reported {sr.target_type || 'target'}:{' '}
                            <strong className="text-on-surface">{sr.target_name}</strong>
                          </p>
                        )}
                        {sr.details && (
                          <p className="font-body text-body-md text-on-surface whitespace-pre-wrap">
                            {sr.details}
                          </p>
                        )}
                        {sr.media_url && (
                          <a href={sr.media_url} target="_blank" rel="noreferrer" className="mt-xs inline-block">
                            <img
                              src={sr.media_url}
                              alt="Report evidence"
                              className="max-h-40 rounded-sm border border-outline object-cover"
                            />
                          </a>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-sm">
                        <button
                          type="button"
                          onClick={() =>
                            onMessagePeer({
                              id: sr.reporter_id,
                              name: sr.reporter_salon_name || sr.reporter_name || 'Reporter',
                              role: sr.reporter_role,
                            })
                          }
                          className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
                        >
                          <span className="material-symbols-outlined text-[14px]">chat_bubble</span>
                          <span>Message Reporter</span>
                        </button>

                        {sr.status === 'pending' ? (
                          <div className="flex flex-wrap items-center gap-xs">
                            <button
                              type="button"
                              disabled={busyId === sr.id}
                              onClick={() => void handleSupportAction(sr.id, 'dismiss')}
                              className="px-md py-xs rounded-full bg-surface border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted disabled:opacity-40"
                            >
                              Dismiss
                            </button>
                            <button
                              type="button"
                              disabled={busyId === sr.id}
                              onClick={() => void handleSupportAction(sr.id, 'resolve')}
                              className="px-lg py-xs rounded-full bg-success text-on-success font-label text-label-sm hover:opacity-90 disabled:opacity-40"
                            >
                              Mark Resolved
                            </button>
                          </div>
                        ) : (
                          <span className="font-label text-label-sm text-on-surface-variant capitalize">
                            Status: {sr.status} {sr.resolved_by ? `by ${sr.resolved_by}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : reports.length === 0 ? (
            <div className="p-xl rounded-lg bg-surface-subtle border border-outline text-on-surface-variant font-body text-body-md">
              {filter === 'all'
                ? 'No review reports in the queue.'
                : `No ${filter} review reports in the queue.`}
            </div>
          ) : (
            <div className="flex flex-col gap-lg">
              {reports.map((rep) => {
                const initials = (rep.client_name || 'CL')
                  .split(/\s+/)
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                const repBadge = reporterRoleBadge(rep.reporter_role || (rep.salon_name ? 'business' : 'client'));
                return (
                  <div
                    key={rep.id}
                    className="p-lg rounded-lg border border-outline bg-surface-subtle flex flex-col gap-md"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-sm">
                      <div className="flex flex-col gap-[2px]">
                        <div className="flex items-center gap-xs flex-wrap">
                          <span className="font-label text-label-sm text-on-surface-variant">
                            Reported by{' '}
                            <strong className="text-on-surface">
                              {rep.salon_name || rep.reporter_name || 'User'}
                            </strong>
                          </span>
                          <span className={`px-sm py-[1px] rounded-full font-label text-[10px] ${repBadge.cls}`}>
                            {repBadge.label}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-variant">
                            • {formatRelativeTime(rep.created_at)}
                          </span>
                        </div>
                        {(rep.reporter_phone || rep.reporter_email) && (
                          <span className="font-body text-body-sm text-on-surface-variant">
                            {[rep.reporter_phone, rep.reporter_email].filter(Boolean).join(' • ')}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center px-sm py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm">
                        {rep.reason || 'Flagged'}
                      </span>
                    </div>

                    <div className="p-md rounded-md bg-surface border border-outline flex flex-col gap-sm">
                      <div className="flex items-center justify-between gap-sm">
                        <div className="flex items-center gap-sm">
                          <div className="w-8 h-8 rounded-full bg-surface-muted text-on-surface flex items-center justify-center font-label text-label-sm">
                            {initials}
                          </div>
                          <span className="font-label text-label-md text-on-surface">
                            {rep.client_name || 'Removed User'}
                          </span>
                          {rep.rating !== null && (
                            <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                              ★ {rep.rating.toFixed(1)}
                            </span>
                          )}
                        </div>
                        <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                          {formatShortDate(rep.created_at)}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-on-surface">
                        {rep.comment ? `"${rep.comment}"` : '(Review already removed)'}
                      </p>
                      {rep.details && (
                        <p className="font-body text-body-sm text-on-surface-variant">
                          Reporter note: {rep.details}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-xs">
                      {(rep.reporter_id || rep.salon_owner_id) && (
                        <button
                          type="button"
                          onClick={() =>
                            onMessagePeer({
                              id: (rep.reporter_id || rep.salon_owner_id)!,
                              name: rep.salon_name || rep.reporter_name || 'Reporter',
                              role: rep.reporter_role || 'business',
                            })
                          }
                          className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
                        >
                          <span className="material-symbols-outlined text-[14px]">chat_bubble</span>
                          <span>Message Reporter</span>
                        </button>
                      )}
                      {rep.client_id && rep.client_name && (
                        <button
                          type="button"
                          onClick={() =>
                            onMessagePeer({
                              id: rep.client_id!,
                              name: rep.client_name!,
                              role: 'client',
                            })
                          }
                          className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted"
                        >
                          <span className="material-symbols-outlined text-[14px]">chat_bubble</span>
                          <span>Message Reviewer</span>
                        </button>
                      )}
                    </div>

                    {rep.status === 'pending' ? (
                      <div className="flex flex-wrap items-center justify-between gap-sm pt-xs border-t border-outline">
                        <div className="flex flex-wrap items-center gap-sm">
                          <button
                            type="button"
                            disabled={busyId === rep.id}
                            onClick={() => void handleReviewAction(rep.id, 'dismiss')}
                            className="px-lg py-xs rounded-full bg-surface border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted disabled:opacity-40"
                          >
                            Keep Review (Dismiss)
                          </button>
                          <button
                            type="button"
                            disabled={busyId === rep.id}
                            onClick={() => void handleReviewAction(rep.id, 'remove_review')}
                            className="px-lg py-xs rounded-full bg-error text-on-error font-label text-label-sm hover:opacity-90 disabled:opacity-40"
                          >
                            Remove Review
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === rep.id}
                          onClick={() => void handleReviewAction(rep.id, 'suspend_user')}
                          className="px-md py-xs font-label text-label-sm text-error hover:underline disabled:opacity-40"
                        >
                          Remove Review &amp; User
                        </button>
                      </div>
                    ) : (
                      <span className="font-label text-label-sm text-on-surface-variant capitalize">
                        Status: {rep.status.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* Right Column (2 Stacked Cards) */}
        <div className="lg:col-span-5 flex flex-col gap-xl">
          {/* Card 1: Staff Portfolio & Work Photo Moderation */}
          <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
            <header>
              <h2 className="font-headline text-headline-md text-on-surface">
                Staff Portfolio &amp; Work Photo Moderation
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Review uploaded work photos — approve or delete directly from Cloudinary &amp; D1
              </p>
            </header>

            {photos.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant py-md">
                No staff portfolio uploads yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-md">
                {photos.slice(0, 8).map((ph) => (
                  <div
                    key={ph.id}
                    className="rounded-md border border-outline bg-surface-subtle overflow-hidden flex flex-col"
                  >
                    <a href={ph.url} target="_blank" rel="noreferrer">
                      <img
                        src={ph.url}
                        alt={`Work upload by ${ph.staff_name || 'Staff'}`}
                        className="w-full h-32 object-cover"
                      />
                    </a>
                    <div className="p-sm flex items-center justify-between gap-xs">
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-sm text-on-surface truncate">
                          {ph.staff_name || 'Staff'}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant truncate">
                          {ph.salon_name || (ph.approved ? 'Approved' : 'Pending')}
                        </span>
                      </div>
                      <div className="flex items-center gap-xs shrink-0">
                        {!ph.approved && (
                          <button
                            type="button"
                            disabled={busyId === ph.id}
                            aria-label="Approve upload"
                            onClick={() => void handlePhotoAction(ph.id, 'approve')}
                            className="w-7 h-7 rounded-full bg-success-container text-on-success-container flex items-center justify-center hover:opacity-85 disabled:opacity-40"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              check
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === ph.id}
                          aria-label="Remove upload"
                          onClick={() => void handlePhotoAction(ph.id, 'remove')}
                          className="w-7 h-7 rounded-full bg-error-container text-on-error-container flex items-center justify-center hover:opacity-85 disabled:opacity-40"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            close
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* Card 2: Account Deletion Reasons */}
          <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
            <header>
              <h2 className="font-headline text-headline-md text-on-surface">
                Account Deletion Reasons (Last {data?.days || 30} Days)
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Exit survey responses across {kpis.account_deletions} closed account
                {kpis.account_deletions === 1 ? '' : 's'}
              </p>
            </header>

            {deletions.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                No account deletions recorded in this period.
              </p>
            ) : (
              <div className="flex flex-col gap-md">
                {deletions.map((d, idx) => {
                  const color =
                    idx === 0
                      ? 'bg-primary'
                      : idx === 1
                        ? 'bg-chart-secondary'
                        : idx === 2
                          ? 'bg-warning'
                          : 'bg-chart-tertiary';
                  return (
                    <div key={d.reason} className="flex flex-col gap-xs">
                      <div className="flex items-center justify-between gap-sm">
                        <span className="font-label text-label-md text-on-surface">{d.reason}</span>
                        <span className="font-label text-label-md text-on-surface tabular-nums">
                          {d.pct}% ({d.count})
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-surface-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full ${color}`}
                          style={{ width: `${Math.max(d.pct, 4)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </article>
        </div>
      </section>
    </>
  );
}
