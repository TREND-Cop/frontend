import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BroadcastSegment,
  formatNaira,
  formatShortDate,
  PaymentRow,
  PaymentsResponse,
  PayoutDueRow,
  recordSalonPayout,
  updateCommissionPolicy,
  verifyPayment,
} from '../api/adminApi';
import { ChatTargetHint } from '../components/ChatDrawer';
import { ModalDialog } from '../components/ModalDialog';

interface PaymentsPageProps {
  data: PaymentsResponse | null;
  loading: boolean;
  isMainAdmin: boolean;
  onRefresh: () => void;
  onMessagePeer: (target: ChatTargetHint) => void;
  onOpenBroadcast: (segment?: BroadcastSegment) => void;
}

type LedgerView = 'payments' | 'payouts' | 'settlements';
type WalletSubFilter = 'all' | 'payable' | 'missing';

const MISSING_WALLET_PREFILL =
  'Hello from TREND Support! We noticed your salon has not linked a payout bank account yet. Open Profile → Bank Details in your TREND Partner app so your booking payouts can be settled smoothly. Reply here if you need help!';

export function PaymentsPage({
  data,
  loading,
  isMainAdmin,
  onRefresh,
  onMessagePeer,
  onOpenBroadcast,
}: PaymentsPageProps) {
  const [ledgerView, setLedgerView] = useState<LedgerView>('payouts');
  const [walletFilter, setWalletFilter] = useState<WalletSubFilter>('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'confirmed' | 'failed'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Commission policy editor modal (Main Admin only)
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policyRate, setPolicyRate] = useState('5');
  const [policyTrialDays, setPolicyTrialDays] = useState('30');
  const [policyLaunchFree, setPolicyLaunchFree] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Proof inspection & verification modal
  const [selectedPayment, setSelectedPayment] = useState<PaymentRow | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Record payout modal
  const [payoutTarget, setPayoutTarget] = useState<PayoutDueRow | null>(null);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutRef, setPayoutRef] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');
  const [submittingPayout, setSubmittingPayout] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Build weekly Revenue vs Settled Payouts bar chart from real data
  const weeklyChartData = useMemo(() => {
    const buckets: Record<string, { label: string; revenue: number; payouts: number }> = {};
    const toWeekKey = (iso: string | null | undefined) => {
      if (!iso) return 'Unknown';
      const dt = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
      if (Number.isNaN(dt.getTime())) return 'Unknown';
      const day = dt.getUTCDay();
      const diff = dt.getUTCDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), diff));
      return monday.toISOString().slice(0, 10);
    };

    // Seed last 6 weeks so chart always has clean structure
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.now() - i * 7 * 86400000);
      const k = toWeekKey(d.toISOString());
      const dt = new Date(`${k}T00:00:00Z`);
      buckets[k] = {
        label: dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' }),
        revenue: 0,
        payouts: 0,
      };
    }

    (data?.payments || []).forEach((p) => {
      if (p.status !== 'confirmed' || p.kind !== 'client_payment') return;
      const k = toWeekKey(p.created_at);
      if (!buckets[k]) {
        const dt = new Date(`${k}T00:00:00Z`);
        buckets[k] = {
          label: Number.isNaN(dt.getTime())
            ? k
            : dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' }),
          revenue: 0,
          payouts: 0,
        };
      }
      buckets[k].revenue += Number(p.amount || 0);
    });

    (data?.settlements || []).forEach((s) => {
      if (s.status !== 'settled') return;
      const k = toWeekKey(s.created_at);
      if (buckets[k]) {
        buckets[k].payouts += Number(s.amount || 0);
      }
    });

    return Object.entries(buckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }, [data]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.payments || []).filter((p) => {
      if (statusFilter === 'pending' && p.status !== 'pending') return false;
      if (statusFilter === 'confirmed' && p.status !== 'confirmed') return false;
      if (
        statusFilter === 'failed' &&
        p.status !== 'unsuccessful' &&
        p.status !== 'incomplete'
      ) {
        return false;
      }
      if (!q) return true;
      const hay = `${p.business_name || ''} ${p.payer_name || ''} ${p.reference || ''} ${
        p.service_name || ''
      }`.toLowerCase();
      return hay.includes(q);
    });
  }, [data, search, statusFilter]);

  const filteredPayoutsDue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.payouts_due || []).filter((row) => {
      if (!q) return true;
      return `${row.business_name} ${row.city || ''} ${row.bank_name || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [data, search]);

  const handleVerifyPayment = async (
    payment: PaymentRow,
    status: 'confirmed' | 'incomplete' | 'unsuccessful'
  ) => {
    setVerifyingId(payment.id);
    setActionFeedback(null);
    try {
      await verifyPayment(payment.id, status);
      setActionFeedback({
        type: 'ok',
        text: `Payment ${formatNaira(payment.amount)} marked as ${status}.`,
      });
      setSelectedPayment(null);
      onRefresh();
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Verification failed',
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const openPayoutModal = (row: PayoutDueRow) => {
    setPayoutTarget(row);
    setPayoutAmount(String(row.payable_amount > 0 ? row.payable_amount : ''));
    setPayoutRef(`TREND-PO-${Date.now().toString().slice(-6)}`);
    setPayoutNotes('');
  };

  const handleSubmitPayout = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!payoutTarget) return;
    const amt = Number(payoutAmount);
    if (!amt || amt <= 0) return;

    setSubmittingPayout(true);
    setActionFeedback(null);
    try {
      await recordSalonPayout({
        business_id: payoutTarget.business_id,
        amount: amt,
        reference: payoutRef.trim() || `PAYOUT-${Date.now()}`,
        notes: payoutNotes.trim(),
      });
      setActionFeedback({
        type: 'ok',
        text: `Recorded ${formatNaira(amt)} payout settlement for ${payoutTarget.business_name}.`,
      });
      setPayoutTarget(null);
      onRefresh();
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to record payout',
      });
    } finally {
      setSubmittingPayout(false);
    }
  };

  const displayedPayoutsDue = useMemo(() => {
    return filteredPayoutsDue.filter((row) => {
      if (walletFilter === 'payable') return row.payable_amount > 0;
      if (walletFilter === 'missing') return !row.bank_connected;
      return true;
    });
  }, [filteredPayoutsDue, walletFilter]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-lg">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-surface border border-outline rounded-card p-lg h-32 animate-pulse" />
        ))}
      </div>
    );
  }

  const summary = data?.summary;
  const policy = data?.commission_policy || {
    commission_pct: data?.commission_pct ?? 5,
    free_trial_days: 30,
    launch_free_mode: false,
  };
  const pct = policy.launch_free_mode ? 0 : policy.commission_pct;
  const salonsWithPayable = (data?.payouts_due || []).filter((p) => p.payable_amount > 0).length;
  const missingWalletsCount =
    summary?.missing_wallets_count ??
    (data?.payouts_due || []).filter((p) => !p.bank_connected).length;

  const openPolicyModal = () => {
    setPolicyRate(String(policy.commission_pct));
    setPolicyTrialDays(String(policy.free_trial_days));
    setPolicyLaunchFree(policy.launch_free_mode);
    setPolicyModalOpen(true);
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const rateNum = Number(policyRate);
    const daysNum = Math.round(Number(policyTrialDays));
    if (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > 50) {
      setActionFeedback({ type: 'err', text: 'Commission rate must be between 0% and 50%.' });
      return;
    }
    if (!Number.isFinite(daysNum) || daysNum < 0 || daysNum > 365) {
      setActionFeedback({ type: 'err', text: 'Free trial days must be between 0 and 365.' });
      return;
    }
    setSavingPolicy(true);
    try {
      await updateCommissionPolicy({
        commission_pct: rateNum,
        free_trial_days: daysNum,
        launch_free_mode: policyLaunchFree,
      });
      setPolicyModalOpen(false);
      setActionFeedback({
        type: 'ok',
        text: policyLaunchFree
          ? 'Global Launch Free Mode enabled (0% commission for all salons).'
          : `Commission updated: 0% for first ${daysNum} days, then ${rateNum}% standard.`,
      });
      onRefresh();
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update commission policy',
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  const copyAccountNumber = (id: string, acc: string) => {
    navigator.clipboard?.writeText(acc).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  return (
    <>
      {actionFeedback && (
        <div
          role="status"
          className={`px-lg py-md rounded-md font-label text-label-md flex items-center justify-between gap-md ${
            actionFeedback.type === 'ok'
              ? 'bg-success-container text-on-success-container'
              : 'bg-error-container text-on-error-container'
          }`}
        >
          <span>{actionFeedback.text}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-current opacity-75 hover:opacity-100"
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. TOP KPI ROW (5 Financial KPI Cards matching Stitch payments.html) */}
      <section
        aria-label="Payment metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-lg items-stretch"
      >
        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">GMV</span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              {summary?.confirmed_count ?? 0} confirmed
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {formatNaira(summary?.gmv ?? 0)}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Last {data?.days ?? 30} days volume
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              {pct}% Commission Revenue
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums shrink-0">
              {pct}% fee
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {formatNaira(summary?.trend_revenue ?? 0)}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Net TREND platform take
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              Pending Payouts
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums shrink-0">
              {salonsWithPayable} salons
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {formatNaira(summary?.pending_payouts_amount ?? 0)}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Settled: {formatNaira(summary?.settled_payouts_amount ?? 0)}
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              Pending Verification
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums shrink-0">
              {summary?.pending_verification_count ?? 0} proofs
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-on-surface tabular-nums">
            {formatNaira(summary?.pending_verification_amount ?? 0)}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Manual bank transfer review
          </p>
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-lg shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col justify-between gap-sm h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              Failed / Incomplete
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-error-container text-on-error-container font-label text-label-sm tabular-nums shrink-0">
              {summary?.failed_count ?? 0} cases
            </span>
          </div>
          <p className="font-kpi text-kpi-lg text-error tabular-nums">
            {summary?.failed_count ?? 0}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Flagged during bank review
          </p>
        </article>
      </section>

      {/* 1B. COMMISSION POLICY & MISSING WALLETS STRIP */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-lg">
        <article className="bg-surface text-on-surface border border-outline rounded-card p-xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-md min-w-0">
            <div className="w-10 h-10 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">percent</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-xs flex-wrap">
                <h2 className="font-title text-title-md text-on-surface">
                  Commission Policy
                </h2>
                <span className="px-sm py-[2px] rounded-full bg-success-container text-on-success-container font-label text-[11px]">
                  {policy.launch_free_mode
                    ? '0% Global Launch Free Mode'
                    : `0% First ${policy.free_trial_days}d → ${policy.commission_pct}%`}
                </span>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                {policy.launch_free_mode
                  ? 'All salons currently pay 0% commission during launch.'
                  : `New salons enjoy ${policy.free_trial_days} free days (0%), then ${policy.commission_pct}% per confirmed booking.`}
              </p>
            </div>
          </div>
          {isMainAdmin && (
            <button
              type="button"
              onClick={openPolicyModal}
              className="px-lg py-sm rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90 shrink-0"
            >
              Adjust Rate
            </button>
          )}
        </article>

        <article className="bg-surface text-on-surface border border-outline rounded-card p-xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-md min-w-0">
            <div className="w-10 h-10 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">account_balance</span>
            </div>
            <div className="min-w-0">
              <h2 className="font-title text-title-md text-on-surface">
                Missing Payout Wallets ({missingWalletsCount})
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                {missingWalletsCount === 0
                  ? 'Every registered salon has linked a payout bank account.'
                  : `${missingWalletsCount} salon${missingWalletsCount === 1 ? '' : 's'} signed in without adding a payout wallet yet.`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-xs shrink-0">
            <button
              type="button"
              onClick={() => {
                setLedgerView('payouts');
                setWalletFilter('missing');
              }}
              className="px-md py-sm rounded-full bg-surface-subtle border border-outline font-label text-label-sm text-on-surface hover:bg-surface-muted"
            >
              View Missing
            </button>
            {missingWalletsCount > 0 && (
              <button
                type="button"
                onClick={() => onOpenBroadcast('missing_bank')}
                className="inline-flex items-center gap-xs px-md py-sm rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
              >
                <span className="material-symbols-outlined text-[15px]">campaign</span>
                <span>Message All</span>
              </button>
            )}
          </div>
        </article>
      </section>

      {/* 2. REVENUE VS PAYOUTS BAR CHART */}
      <section>
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Revenue vs. Salon Payouts
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Weekly confirmed booking volume compared against settled salon disbursements
              </p>
            </div>
            <div className="flex items-center gap-lg">
              <div className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface">
                <span className="w-3 h-3 rounded-xs bg-primary" />
                <span>Gross Revenue (₦)</span>
              </div>
              <div className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface">
                <span className="w-3 h-3 rounded-xs bg-success" />
                <span>Settled Payouts (₦)</span>
              </div>
            </div>
          </header>

          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#EBEBF5" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#606066', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, (dataMax: number) => Math.max(dataMax, 10000)]}
                  tick={{ fill: '#606066', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₦${Number(v).toLocaleString()}`}
                />
                <Tooltip
                  formatter={(value: number) => formatNaira(value)}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #EBEBF5',
                    borderRadius: '12px',
                    boxShadow: '0 8px 24px rgba(0,8,20,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="revenue" name="Gross Revenue" fill="#000814" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="payouts" name="Settled Payouts" fill="#0C790C" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      {/* 3. FILTERABLE TRANSACTIONS & PAYOUT LEDGER TABLE */}
      <section>
        <article className="bg-surface text-on-surface border border-outline rounded-card p-2xl shadow-[0_2px_12px_rgba(0,8,20,0.03)] flex flex-col gap-lg">
          <header className="flex flex-wrap items-center justify-between gap-md pb-md border-b border-outline">
            <div className="flex flex-col gap-sm">
              <h2 className="font-headline text-headline-md text-on-surface">
                Transactions &amp; Payout Ledger
              </h2>
              <div
                role="tablist"
                aria-label="Ledger sections"
                className="inline-flex flex-wrap items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs w-fit"
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={ledgerView === 'payments'}
                  onClick={() => setLedgerView('payments')}
                  className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                    ledgerView === 'payments'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Verification Queue ({data?.payments.length ?? 0})
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={ledgerView === 'payouts'}
                  onClick={() => setLedgerView('payouts')}
                  className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                    ledgerView === 'payouts'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Salon Payout Balances ({data?.payouts_due.length ?? 0})
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={ledgerView === 'settlements'}
                  onClick={() => setLedgerView('settlements')}
                  className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                    ledgerView === 'settlements'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Settlement History ({data?.settlements.length ?? 0})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-md">
              {/* Search Input */}
              <div className="relative">
                <span
                  className="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search salon, client, or ref..."
                  aria-label="Search payments ledger"
                  className="pl-3xl pr-lg py-xs rounded-full bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0 w-60"
                />
              </div>

              {ledgerView === 'payments' && (
                <div
                  className="inline-flex items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs"
                  role="group"
                  aria-label="Payment status filter"
                >
                  {(['all', 'pending', 'confirmed', 'failed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-md py-xs rounded-full font-label text-label-sm capitalize transition-colors ${
                        statusFilter === st
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </header>

          {/* TAB 1: PAYMENT VERIFICATION QUEUE */}
          {ledgerView === 'payments' && (
            <div tabIndex={0} role="region" aria-label="Payment verification queue" className="table-scroll-region">
              <table className="w-full min-w-[1040px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline">
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Date
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Salon
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Payer
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Payment Type
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Amount (₦)
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right">
                      TREND {pct}% Fee
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase">
                      Status
                    </th>
                    <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline font-body text-body-md">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-xl text-on-surface-variant">
                        No payment records match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => {
                      const fee = Math.round((Number(p.amount || 0) * pct) / 100);
                      const statusPill =
                        p.status === 'confirmed'
                          ? 'bg-success-container text-on-success-container'
                          : p.status === 'pending'
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-error-container text-on-error-container';
                      return (
                        <tr key={p.id}>
                          <td className="py-md pr-lg text-on-surface-variant tabular-nums whitespace-nowrap">
                            {formatShortDate(p.created_at)}
                          </td>
                          <td className="py-md pr-lg text-on-surface font-medium whitespace-nowrap">
                            {p.business_name || '—'}
                          </td>
                          <td className="py-md pr-lg text-on-surface whitespace-nowrap">
                            {p.payer_name || 'Unknown'}
                          </td>
                          <td className="py-md pr-lg text-body-sm text-on-surface-variant capitalize whitespace-nowrap">
                            {p.kind.replace('_', ' ')} • {p.method}
                          </td>
                          <td className="py-md pr-lg text-right font-label text-label-md text-on-surface tabular-nums whitespace-nowrap">
                            {formatNaira(p.amount)}
                          </td>
                          <td className="py-md pr-lg text-right text-on-surface-variant tabular-nums whitespace-nowrap">
                            {formatNaira(fee)}
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm capitalize ${statusPill}`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-md text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedPayment(p)}
                              className="inline-flex items-center justify-center px-md py-xs rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90 transition-opacity"
                            >
                              {p.status === 'pending' ? 'Verify Proof' : 'Inspect'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: SALON PAYOUT BALANCES & BANK WALLETS */}
          {ledgerView === 'payouts' && (
            <div className="flex flex-col gap-md">
              <div className="flex flex-wrap items-center justify-between gap-sm">
                <div className="inline-flex flex-wrap items-center p-xs rounded-full bg-surface-subtle border border-outline gap-xs">
                  {(
                    [
                      { id: 'all', label: `All Salons (${filteredPayoutsDue.length})` },
                      {
                        id: 'payable',
                        label: `Payable Due (${filteredPayoutsDue.filter((r) => r.payable_amount > 0).length})`,
                      },
                      {
                        id: 'missing',
                        label: `Missing Payout Wallet (${filteredPayoutsDue.filter((r) => !r.bank_connected).length})`,
                      },
                    ] as const
                  ).map((wf) => (
                    <button
                      key={wf.id}
                      type="button"
                      onClick={() => setWalletFilter(wf.id)}
                      className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                        walletFilter === wf.id
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {wf.label}
                    </button>
                  ))}
                </div>
              </div>

              <div tabIndex={0} role="region" aria-label="Salon payout balances and bank wallets" className="table-scroll-region">
                <table className="w-full min-w-[1280px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-outline">
                      <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                        Salon &amp; Owner
                      </th>
                      <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                        Bank Name
                      </th>
                      <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                        Account Number
                      </th>
                      <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                        Account Name
                      </th>
                      <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                        Bank Type
                      </th>
                      <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                        Commission Tier
                      </th>
                      <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right whitespace-nowrap">
                        Confirmed / Fee
                      </th>
                      <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right whitespace-nowrap">
                        Payable / Settled
                      </th>
                      <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase text-right whitespace-nowrap">
                        Contact &amp; Payout
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline font-body text-body-md">
                    {displayedPayoutsDue.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-xl text-on-surface-variant">
                          {walletFilter === 'missing'
                            ? 'All salons have linked payout bank accounts.'
                            : walletFilter === 'payable'
                              ? 'No salons currently have an unpaid balance.'
                              : 'No salons found.'}
                        </td>
                      </tr>
                    ) : (
                      displayedPayoutsDue.map((row) => (
                        <tr key={row.business_id}>
                          <td className="py-md pr-lg min-w-[200px]">
                            <div className="flex flex-col">
                              <span className="font-medium text-on-surface">{row.business_name}</span>
                              <span className="text-body-sm text-on-surface-variant">
                                {[row.owner_name, row.city || 'Nigeria'].filter(Boolean).join(' • ')}
                              </span>
                              {row.owner_phone && (
                                <span className="text-body-sm text-on-surface-variant tabular-nums">
                                  {row.owner_phone}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            {row.bank_connected ? (
                              <span className="inline-flex items-center gap-xs font-label text-label-sm text-success">
                                <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" />
                                {row.bank_name}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                                <span className="w-1.5 h-1.5 rounded-full bg-warning shrink-0" />
                                Missing Payout Wallet
                              </span>
                            )}
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            {row.bank_connected && row.account_number ? (
                              <div className="inline-flex items-center gap-xs">
                                <span className="font-mono text-[13px] font-semibold text-on-surface tabular-nums tracking-wide">
                                  {row.account_number}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyAccountNumber(row.business_id, row.account_number || '')
                                  }
                                  title="Copy account number"
                                  aria-label={`Copy account number ${row.account_number}`}
                                  className="text-on-surface-variant hover:text-primary inline-flex items-center p-xs rounded hover:bg-surface-muted transition-colors"
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    {copiedId === row.business_id ? 'check' : 'content_copy'}
                                  </span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-on-surface-variant">—</span>
                            )}
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            {row.bank_connected && row.account_name ? (
                              <span className="text-on-surface font-medium">{row.account_name}</span>
                            ) : (
                              <span className="text-on-surface-variant">—</span>
                            )}
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            {row.bank_connected && row.bank_type ? (
                              <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface font-label text-label-sm">
                                {row.bank_type}
                              </span>
                            ) : (
                              <span className="text-on-surface-variant">—</span>
                            )}
                          </td>
                          <td className="py-md pr-lg whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-sm py-xs rounded-full font-label text-label-sm ${
                                row.in_free_trial
                                  ? 'bg-success-container text-on-success-container'
                                  : 'bg-surface-muted text-on-surface'
                              }`}
                            >
                              {row.tier_label || `${row.effective_commission_pct ?? pct}%`}
                            </span>
                          </td>
                          <td className="py-md pr-lg text-right tabular-nums whitespace-nowrap">
                            <div className="flex flex-col items-end">
                              <span className="text-on-surface">
                                {formatNaira(row.confirmed_transfers)}
                              </span>
                              <span className="text-body-sm text-on-surface-variant">
                                Fee: {formatNaira(row.commission_fee)}
                              </span>
                            </div>
                          </td>
                          <td className="py-md pr-lg text-right tabular-nums whitespace-nowrap">
                            <div className="flex flex-col items-end">
                              <span className="font-label text-label-md text-on-surface">
                                {formatNaira(row.payable_amount)}
                              </span>
                              <span className="text-body-sm text-success">
                                Settled: {formatNaira(row.total_settled)}
                              </span>
                            </div>
                          </td>
                          <td className="py-md text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-xs">
                              {row.owner_phone && (
                                <a
                                  href={`tel:${row.owner_phone}`}
                                  title={`Call ${row.owner_name || row.business_name}`}
                                  aria-label={`Call ${row.business_name}`}
                                  className="w-8 h-8 rounded-full border border-outline bg-surface hover:bg-surface-muted inline-flex items-center justify-center text-on-surface transition-colors"
                                >
                                  <span className="material-symbols-outlined text-[15px]">call</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onMessagePeer({
                                    id: row.owner_id || row.business_id,
                                    name: row.business_name,
                                    role: 'business',
                                    prefill: !row.bank_connected ? MISSING_WALLET_PREFILL : undefined,
                                  })
                                }
                                title={`Message ${row.business_name}`}
                                className="inline-flex items-center gap-xs px-sm py-xs rounded-full border border-outline bg-surface hover:bg-surface-muted font-label text-label-sm text-on-surface transition-colors"
                              >
                                <span className="material-symbols-outlined text-[14px]">chat_bubble</span>
                                <span>Message</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openPayoutModal(row)}
                                className="inline-flex items-center justify-center px-md py-xs rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-90 transition-opacity"
                              >
                                Record Payout
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: SETTLEMENT HISTORY */}
          {ledgerView === 'settlements' && (
            <div tabIndex={0} role="region" aria-label="Payout settlement history" className="table-scroll-region">
              <table className="w-full min-w-[920px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline">
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                      Date
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                      Salon
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                      Bank Name
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                      Account Number
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                      Reference
                    </th>
                    <th className="pb-md pr-lg font-label text-label-sm text-on-surface-variant uppercase text-right whitespace-nowrap">
                      Amount Settled
                    </th>
                    <th className="pb-md font-label text-label-sm text-on-surface-variant uppercase whitespace-nowrap">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline font-body text-body-md">
                  {(!data?.settlements || data.settlements.length === 0) ? (
                    <tr>
                      <td colSpan={7} className="py-xl text-on-surface-variant">
                        No salon payout settlements have been recorded yet.
                      </td>
                    </tr>
                  ) : (
                    data.settlements.map((s) => (
                      <tr key={s.id}>
                        <td className="py-md pr-lg text-on-surface-variant tabular-nums whitespace-nowrap">
                          {formatShortDate(s.created_at)}
                        </td>
                        <td className="py-md pr-lg font-medium text-on-surface whitespace-nowrap">
                          {s.business_name || s.business_id}
                        </td>
                        <td className="py-md pr-lg text-on-surface whitespace-nowrap">
                          {s.bank_name || 'Manual transfer'}
                        </td>
                        <td className="py-md pr-lg font-mono text-[13px] text-on-surface tabular-nums whitespace-nowrap">
                          {s.account_number || '—'}
                        </td>
                        <td className="py-md pr-lg font-mono text-[12px] text-on-surface whitespace-nowrap">
                          {s.reference || '—'}
                        </td>
                        <td className="py-md pr-lg text-right font-label text-label-md text-success tabular-nums whitespace-nowrap">
                          {formatNaira(s.amount)}
                        </td>
                        <td className="py-md whitespace-nowrap">
                          <span className="inline-flex items-center px-sm py-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm capitalize">
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>

      {/* PAYMENT PROOF VIEWER & VERIFICATION DIALOG */}
      <ModalDialog
        open={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        title="Payment Proof & Verification"
        subtitle={
          selectedPayment
            ? `${selectedPayment.business_name || 'Salon'} • ${formatNaira(selectedPayment.amount)}`
            : undefined
        }
      >
        {selectedPayment && (
          <div className="flex flex-col gap-lg">
            <div className="grid grid-cols-2 gap-md p-lg rounded-md bg-surface-subtle border border-outline font-body text-body-md">
              <div>
                <p className="text-body-sm text-on-surface-variant">Payer</p>
                <p className="font-medium text-on-surface">
                  {selectedPayment.payer_name || 'Unknown'}
                </p>
                {selectedPayment.payer_phone && (
                  <p className="text-body-sm text-on-surface-variant tabular-nums">
                    {selectedPayment.payer_phone}
                  </p>
                )}
              </div>
              <div>
                <p className="text-body-sm text-on-surface-variant">Reference / Method</p>
                <p className="font-medium text-on-surface font-mono text-[12px]">
                  {selectedPayment.reference || 'No reference'}
                </p>
                <p className="text-body-sm text-on-surface-variant capitalize">
                  {selectedPayment.method} • {selectedPayment.kind.replace('_', ' ')}
                </p>
              </div>
              <div>
                <p className="text-body-sm text-on-surface-variant">Service</p>
                <p className="font-medium text-on-surface">
                  {selectedPayment.service_name || '—'}
                </p>
              </div>
              <div>
                <p className="text-body-sm text-on-surface-variant">Current Status</p>
                <p className="font-label text-label-md capitalize text-on-surface">
                  {selectedPayment.status}
                </p>
              </div>
            </div>

            {selectedPayment.proof_url ? (
              <div className="flex flex-col gap-xs">
                <span className="font-label text-label-sm text-on-surface-variant uppercase">
                  Uploaded Transfer Receipt
                </span>
                <a
                  href={selectedPayment.proof_url}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-md overflow-hidden border border-outline bg-surface-subtle"
                >
                  <img
                    src={selectedPayment.proof_url}
                    alt="Transfer proof receipt"
                    className="w-full max-h-72 object-contain"
                  />
                </a>
              </div>
            ) : (
              <div className="p-lg rounded-md bg-surface-subtle border border-outline text-on-surface-variant font-body text-body-sm">
                No receipt screenshot attached to this payment record.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-sm pt-md border-t border-outline">
              <button
                type="button"
                disabled={verifyingId === selectedPayment.id}
                onClick={() => handleVerifyPayment(selectedPayment, 'unsuccessful')}
                className="px-lg py-sm rounded-full bg-error-container text-on-error-container font-label text-label-md hover:opacity-90 disabled:opacity-50"
              >
                Mark Unsuccessful
              </button>
              <button
                type="button"
                disabled={verifyingId === selectedPayment.id}
                onClick={() => handleVerifyPayment(selectedPayment, 'incomplete')}
                className="px-lg py-sm rounded-full bg-warning-container text-on-warning-container font-label text-label-md hover:opacity-90 disabled:opacity-50"
              >
                Mark Incomplete
              </button>
              <button
                type="button"
                disabled={verifyingId === selectedPayment.id}
                onClick={() => handleVerifyPayment(selectedPayment, 'confirmed')}
                className="px-xl py-sm rounded-full bg-success text-on-success font-label text-label-md hover:opacity-90 disabled:opacity-50"
              >
                Confirm Payment
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* RECORD SALON PAYOUT SETTLEMENT DIALOG */}
      <ModalDialog
        open={Boolean(payoutTarget)}
        onClose={() => setPayoutTarget(null)}
        title="Record Salon Payout Settlement"
        subtitle={
          payoutTarget
            ? `${payoutTarget.business_name} • Payable ${formatNaira(payoutTarget.payable_amount)}`
            : undefined
        }
      >
        {payoutTarget && (
          <form onSubmit={handleSubmitPayout} className="flex flex-col gap-lg">
            <div className="p-md rounded-md bg-surface-subtle border border-outline font-body text-body-sm">
              {payoutTarget.bank_connected ? (
                <p>
                  <strong>{payoutTarget.bank_name}</strong> — {payoutTarget.account_number} (
                  {payoutTarget.account_name})
                </p>
              ) : (
                <p className="text-on-warning-container">
                  This salon has not linked a payout bank account yet.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-xs">
              <label htmlFor="payout-amount" className="font-label text-label-md text-on-surface">
                Amount Disbursed (₦)
              </label>
              <input
                id="payout-amount"
                type="number"
                min="1"
                step="any"
                required
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
              />
            </div>

            <div className="flex flex-col gap-xs">
              <label htmlFor="payout-ref" className="font-label text-label-md text-on-surface">
                Bank Transfer Reference
              </label>
              <input
                id="payout-ref"
                type="text"
                required
                value={payoutRef}
                onChange={(e) => setPayoutRef(e.target.value)}
                className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
              />
            </div>

            <div className="flex flex-col gap-xs">
              <label htmlFor="payout-notes" className="font-label text-label-md text-on-surface">
                Notes (optional)
              </label>
              <input
                id="payout-notes"
                type="text"
                value={payoutNotes}
                onChange={(e) => setPayoutNotes(e.target.value)}
                placeholder="e.g. Weekly Friday payout batch"
                className="w-full px-lg py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
              />
            </div>

            <div className="flex items-center justify-end gap-sm pt-md border-t border-outline">
              <button
                type="button"
                onClick={() => setPayoutTarget(null)}
                className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingPayout}
                className="px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
              >
                {submittingPayout ? 'Saving…' : 'Confirm Settlement'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* MAIN ADMIN COMMISSION POLICY MODAL */}
      <ModalDialog
        open={policyModalOpen}
        onClose={() => setPolicyModalOpen(false)}
        title="Adjust Commission Policy"
        subtitle="Main Admin exclusive — update launch free mode, free trial days, or standard commission rate"
      >
        <form onSubmit={handleSavePolicy} className="flex flex-col gap-md">
          <label className="flex items-start gap-sm p-md rounded-md bg-surface-subtle border border-outline cursor-pointer">
            <input
              type="checkbox"
              checked={policyLaunchFree}
              onChange={(e) => setPolicyLaunchFree(e.target.checked)}
              className="mt-1 rounded border-outline-strong text-primary focus:ring-0"
            />
            <div>
              <p className="font-label text-label-md text-on-surface">
                Global Launch Free Mode (0% for all salons)
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Overrides per-salon timers so every salon pays 0% commission until you switch this off.
              </p>
            </div>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <div>
              <label htmlFor="comm-trial-days" className="block font-label text-label-sm text-on-surface mb-xs">
                Free Trial Days (Per Salon)
              </label>
              <input
                id="comm-trial-days"
                type="number"
                min={0}
                max={365}
                value={policyTrialDays}
                onChange={(e) => setPolicyTrialDays(e.target.value)}
                className="w-full px-md py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
              />
              <p className="font-body text-[11px] text-on-surface-variant mt-xs">
                30 = 1 full free month from signup
              </p>
            </div>
            <div>
              <label htmlFor="comm-rate-pct" className="block font-label text-label-sm text-on-surface mb-xs">
                Standard Commission Rate (%)
              </label>
              <input
                id="comm-rate-pct"
                type="number"
                min={0}
                max={50}
                step="0.5"
                value={policyRate}
                onChange={(e) => setPolicyRate(e.target.value)}
                className="w-full px-md py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
              />
              <p className="font-body text-[11px] text-on-surface-variant mt-xs">
                Applied automatically after a salon&apos;s free days end
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-sm pt-md border-t border-outline">
            <button
              type="button"
              onClick={() => setPolicyModalOpen(false)}
              className="px-lg py-sm rounded-full border border-outline bg-surface text-on-surface font-label text-label-md hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPolicy}
              className="px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
            >
              {savingPolicy ? 'Saving…' : 'Save Policy'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </>
  );
}
