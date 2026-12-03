import React, { useEffect, useRef, useState } from 'react';
import {
  BroadcastHistoryRow,
  BroadcastSegment,
  fetchBroadcastPreview,
  formatShortDate,
  sendAdminBroadcast,
  uploadAdminMessageImage,
} from '../api/adminApi';
import { ModalDialog } from './ModalDialog';

interface BroadcastModalProps {
  open: boolean;
  defaultSegment?: BroadcastSegment;
  onClose: () => void;
  onSent: () => void;
}

const SEGMENTS: Array<{ id: BroadcastSegment; label: string; desc: string; defaultText: string }> = [
  {
    id: 'dormant_salons',
    label: 'Dormant Salons (0 services)',
    desc: 'Salons registered without any active services yet',
    defaultText:
      'Hi from TREND! We noticed your salon has not published any active services yet. Open your TREND Partner app to add your first service & portfolio photos so nearby clients can start booking you right away. Reply here if you need help!',
  },
  {
    id: 'missing_bank',
    label: 'Salons Missing Bank Account',
    desc: 'Salons that have not linked a payout bank account yet',
    defaultText:
      'Hello from TREND Support! Please link your payout bank account under Profile → Bank Details in the TREND Partner app so your booking payouts can be settled smoothly.',
  },
  {
    id: 'all_salons',
    label: 'All Salons',
    desc: 'Every registered salon owner on TREND',
    defaultText: '',
  },
  {
    id: 'all_clients',
    label: 'All Clients',
    desc: 'Every registered customer account on TREND',
    defaultText: '',
  },
  {
    id: 'all_staff',
    label: 'All Staff Members',
    desc: 'Every registered salon specialist/staff member',
    defaultText: '',
  },
];

const CITIES = [
  { value: 'all', label: 'All Cities' },
  { value: 'abuja', label: 'Abuja' },
  { value: 'lagos', label: 'Lagos' },
  { value: 'port harcourt', label: 'Port Harcourt' },
];

export const BroadcastModal: React.FC<BroadcastModalProps> = ({
  open,
  defaultSegment = 'dormant_salons',
  onClose,
  onSent,
}) => {
  const [segment, setSegment] = useState<BroadcastSegment>(defaultSegment);
  const [city, setCity] = useState('all');
  const [body, setBody] = useState('');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [sendSms, setSendSms] = useState(false);
  const [sending, setSending] = useState(false);
  const [count, setCount] = useState<number>(0);
  const [sample, setSample] = useState<Array<{ peer_id: string; name: string }>>([]);
  const [history, setHistory] = useState<BroadcastHistoryRow[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSegment(defaultSegment);
    const segObj = SEGMENTS.find((s) => s.id === defaultSegment);
    setBody(segObj?.defaultText || '');
    setCity('all');
    setMediaUrl(null);
    setSendEmail(false);
    setSendSms(false);
    setFeedback(null);
  }, [open, defaultSegment]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingPreview(true);
    fetchBroadcastPreview(segment, city)
      .then((res) => {
        if (!active) return;
        setCount(res.count);
        setSample(res.sample);
        setHistory(res.history);
      })
      .catch((err) => {
        if (!active) return;
        setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Preview failed' });
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [open, segment, city]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const { url } = await uploadAdminMessageImage(file);
      setMediaUrl(url);
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Upload failed' });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || count === 0) return;
    if (!body.trim() && !mediaUrl) return;
    setSending(true);
    setFeedback(null);
    try {
      const res = await sendAdminBroadcast({
        segment,
        city,
        body: body.trim(),
        media_url: mediaUrl,
        send_email: sendEmail,
        send_sms: sendSms,
      });
      setFeedback({
        kind: 'ok',
        text: `Broadcast delivered to ${res.recipient_count} recipient${res.recipient_count === 1 ? '' : 's'} as TREND Support.`,
      });
      setBody('');
      setMediaUrl(null);
      onSent();
      const updated = await fetchBroadcastPreview(segment, city);
      setHistory(updated.history);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to send broadcast',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Broadcast Message"
      subtitle="Send an in-app TREND Support message to a targeted group of salons, clients, or staff"
    >
      <div className="flex flex-col gap-lg max-h-[75vh] overflow-y-auto">
        {feedback && (
          <div
            className={`px-md py-sm rounded-md font-body text-body-sm ${
              feedback.kind === 'ok'
                ? 'bg-success-container text-on-success-container'
                : 'bg-error-container text-on-error-container'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-md">
          {/* Segment Pills */}
          <div>
            <p className="font-label text-label-sm text-on-surface-variant uppercase mb-xs">
              Target Audience
            </p>
            <div className="flex flex-wrap gap-xs">
              {SEGMENTS.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => {
                    setSegment(seg.id);
                    if (seg.defaultText) setBody(seg.defaultText);
                  }}
                  className={`px-md py-xs rounded-full font-label text-label-sm border transition-colors ${
                    segment === seg.id
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface-subtle text-on-surface border-outline hover:border-outline-strong'
                  }`}
                >
                  {seg.label}
                </button>
              ))}
            </div>
          </div>

          {/* City Filter + Live Count */}
          <div className="flex flex-wrap items-center justify-between gap-sm p-md rounded-md bg-surface-subtle border border-outline">
            <div className="flex flex-wrap items-center gap-xs">
              <span className="font-label text-label-sm text-on-surface-variant mr-xs">City:</span>
              {CITIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCity(c.value)}
                  className={`px-sm py-[3px] rounded-full font-label text-[11px] transition-colors ${
                    city === c.value
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface text-on-surface-variant border border-outline hover:text-on-surface'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary-tint text-on-primary-tint font-label text-label-sm tabular-nums">
              {loadingPreview ? 'Counting…' : `${count} recipient${count === 1 ? '' : 's'}`}
            </span>
          </div>

          {sample.length > 0 && (
            <p className="font-body text-body-sm text-on-surface-variant">
              Will reach: <strong className="text-on-surface">{sample.map((s) => s.name).join(', ')}</strong>
              {count > sample.length ? ` and ${count - sample.length} more` : ''}
            </p>
          )}

          {/* Message Input */}
          <div>
            <label htmlFor="broadcast-body" className="block font-label text-label-sm text-on-surface mb-xs">
              Message (appears under TREND Support; recipients can reply directly)
            </label>
            <textarea
              id="broadcast-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your announcement or nudge..."
              className="w-full px-md py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0"
            />
          </div>

          {/* Optional Attachment + Channels */}
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <div className="flex items-center gap-sm">
              <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-xs px-md py-xs rounded-full border border-outline bg-surface-subtle hover:bg-surface-muted font-label text-label-sm text-on-surface"
              >
                <span className="material-symbols-outlined text-[16px]">image</span>
                <span>{uploading ? 'Uploading…' : mediaUrl ? 'Change Image' : 'Attach Image'}</span>
              </button>
              {mediaUrl && (
                <button
                  type="button"
                  onClick={() => setMediaUrl(null)}
                  className="font-label text-label-sm text-error hover:underline"
                >
                  Remove
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-md">
              <label className="inline-flex items-center gap-xs cursor-pointer font-body text-body-sm text-on-surface">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="rounded border-outline-strong text-primary focus:ring-0"
                />
                <span>Also Email (Brevo)</span>
              </label>
              <label className="inline-flex items-center gap-xs cursor-pointer font-body text-body-sm text-on-surface">
                <input
                  type="checkbox"
                  checked={sendSms}
                  onChange={(e) => setSendSms(e.target.checked)}
                  className="rounded border-outline-strong text-primary focus:ring-0"
                />
                <span>Also SMS (Termii)</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-sm pt-sm border-t border-outline">
            <button
              type="button"
              onClick={onClose}
              className="px-lg py-sm rounded-full border border-outline font-label text-label-md text-on-surface hover:bg-surface-subtle"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={sending || uploading || count === 0 || (!body.trim() && !mediaUrl)}
              className="px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-xs"
            >
              <span className="material-symbols-outlined text-[16px]">campaign</span>
              <span>
                {sending ? 'Sending…' : `Send to ${count} Recipient${count === 1 ? '' : 's'}`}
              </span>
            </button>
          </div>
        </form>

        {/* Recent Broadcast History */}
        {history.length > 0 && (
          <div className="pt-md border-t border-outline">
            <p className="font-label text-label-sm text-on-surface-variant uppercase mb-sm">
              Recent Broadcasts
            </p>
            <div className="space-y-xs max-h-40 overflow-y-auto">
              {history.slice(0, 6).map((h) => (
                <div
                  key={h.id}
                  className="p-sm rounded-md bg-surface-subtle border border-outline flex items-start justify-between gap-sm"
                >
                  <div className="min-w-0">
                    <p className="font-label text-label-sm text-on-surface">
                      {h.segment.replace(/_/g, ' ')} • {h.recipient_count} sent
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant truncate">
                      {h.body || '[Image]'}
                    </p>
                  </div>
                  <span className="font-body text-[11px] text-on-surface-variant shrink-0">
                    {formatShortDate(h.created_at)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
};
