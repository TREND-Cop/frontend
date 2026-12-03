import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdminChatPeer,
  AdminConversationItem,
  AdminThreadMessage,
  fetchAdminConversations,
  fetchAdminThread,
  formatRelativeTime,
  formatShortDate,
  sendAdminMessage,
  uploadAdminMessageImage,
} from '../api/adminApi';

export interface ChatTargetHint {
  id: string;
  name?: string;
  role?: string;
  prefill?: string;
}

interface ChatDrawerProps {
  open: boolean;
  target: ChatTargetHint | null;
  onSelectTarget: (target: ChatTargetHint | null) => void;
  onClose: () => void;
  onUnreadChange: () => void;
}

const QUICK_TEMPLATES: Array<{ label: string; text: string; roles?: string[] }> = [
  {
    label: 'Dormant Salon Nudge',
    roles: ['business'],
    text: 'Hi there! Welcome to TREND. We noticed your salon has not published any active services yet. Add your first service and portfolio photos in the TREND Partner app so clients near you can start booking right away. Reply here if you need any help setting up!',
  },
  {
    label: 'Connect Payout Bank',
    roles: ['business'],
    text: 'Hello from TREND Support! Please connect your bank payout details under Profile → Bank Details in the TREND Partner app so we can settle your booking payouts smoothly.',
  },
  {
    label: 'Booking Check-in',
    text: 'Hi from TREND Support! We are checking in regarding your recent appointment on TREND. Let us know if everything went smoothly or if you need assistance.',
  },
  {
    label: 'Platform Update',
    text: 'Hello from TREND! We have an important update regarding your TREND account. Please reply here if you have any questions.',
  },
];

function roleBadge(role: string, isDormant?: boolean) {
  if (role === 'business') {
    return isDormant
      ? { label: 'Dormant Salon', cls: 'bg-warning-container text-on-warning-container' }
      : { label: 'Salon Owner', cls: 'bg-primary-tint text-on-primary-tint' };
  }
  if (role === 'staff') {
    return { label: 'Staff', cls: 'bg-surface-muted text-on-surface' };
  }
  return { label: 'Client', cls: 'bg-success-container text-on-success-container' };
}

function initialsOf(name: string): string {
  const parts = String(name || 'TR').trim().split(/\s+/);
  return ((parts[0]?.[0] || 'T') + (parts[1]?.[0] || parts[0]?.[1] || 'R')).toUpperCase();
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  open,
  target,
  onSelectTarget,
  onClose,
  onUnreadChange,
}) => {
  // Inbox list state
  const [conversations, setConversations] = useState<AdminConversationItem[]>([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxFilter, setInboxFilter] = useState<'all' | 'unread' | 'business' | 'client' | 'staff'>('all');
  const [inboxSearch, setInboxSearch] = useState('');

  // Active thread state
  const [peer, setPeer] = useState<AdminChatPeer | null>(null);
  const [messages, setMessages] = useState<AdminThreadMessage[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Composer state
  const [draft, setDraft] = useState('');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [sendSms, setSendSms] = useState(false);
  const [sending, setSending] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const onUnreadChangeRef = useRef(onUnreadChange);
  onUnreadChangeRef.current = onUnreadChange;

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const loadInbox = useCallback(
    async (silent = false) => {
      if (!silent) setInboxLoading(true);
      try {
        const res = await fetchAdminConversations({ q: inboxSearch, role: inboxFilter });
        setConversations(res.items);
      } catch (err) {
        if (!silent) setError(err instanceof Error ? err.message : 'Failed to load conversations');
      } finally {
        if (!silent) setInboxLoading(false);
      }
    },
    [inboxFilter, inboxSearch]
  );

  const loadThread = useCallback(async (targetId: string, silent = false) => {
    if (!silent) {
      setThreadLoading(true);
      setError(null);
    }
    try {
      const res = await fetchAdminThread(targetId);
      setPeer(res.peer);
      setMessages(res.messages);
      if (!silent) {
        onUnreadChangeRef.current();
      }
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Failed to load chat thread');
    } finally {
      if (!silent) setThreadLoading(false);
    }
  }, []);

  // Load thread ONLY when drawer opens or target id changes (never wipes draft on parent re-renders)
  useEffect(() => {
    if (!open || !target?.id) return;
    setPeer(null);
    setMessages([]);
    setDraft(target.prefill || '');
    setMediaUrl(null);
    setSendEmail(false);
    setSendSms(false);
    setShowTemplates(false);
    void loadThread(target.id, false);
  }, [open, target?.id, target?.prefill, loadThread]);

  // Load inbox list when drawer opens in inbox mode or inbox filters change
  useEffect(() => {
    if (!open || target?.id) return;
    void loadInbox(false);
  }, [open, target?.id, loadInbox]);

  // Poll active view every 10s while drawer is open
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      if (target?.id) {
        void loadThread(target.id, true);
      } else {
        void loadInbox(true);
      }
    }, 10000);
    return () => window.clearInterval(timer);
  }, [open, target?.id, loadThread, loadInbox]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (open && target?.id && messages.length > 0) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [open, target?.id, messages.length]);

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await uploadAdminMessageImage(file);
      setMediaUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!target?.id || sending) return;
    const trimmed = draft.trim();
    if (!trimmed && !mediaUrl) return;
    setSending(true);
    setError(null);
    try {
      const sent = await sendAdminMessage({
        to: peer?.peer_id || target.id,
        body: trimmed,
        media_url: mediaUrl,
        send_email: sendEmail,
        send_sms: sendSms,
      });
      setMessages((prev) => [...prev, sent]);
      setDraft('');
      setMediaUrl(null);
      setShowTemplates(false);
      onUnreadChangeRef.current();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  const activeBadge = peer
    ? roleBadge(peer.role, peer.is_dormant)
    : target?.role
      ? roleBadge(target.role)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-primary/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="TREND Support Chat"
    >
      <aside className="w-full max-w-lg h-[100dvh] bg-surface text-on-surface border-l border-outline shadow-2xl flex flex-col overscroll-contain overflow-hidden">
        {/* TOP HEADER */}
        <header className="px-md sm:px-xl py-md sm:py-lg border-b border-outline flex items-center justify-between gap-sm shrink-0">
          {target ? (
            <div className="flex items-center gap-sm min-w-0">
              <button
                type="button"
                onClick={() => onSelectTarget(null)}
                aria-label="Back to all conversations"
                title="All Replies"
                className="w-8 h-8 rounded-full border border-outline bg-surface-subtle hover:bg-surface-muted flex items-center justify-center text-on-surface shrink-0 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">arrow_back</span>
              </button>
              <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm shrink-0 overflow-hidden">
                {peer?.image ? (
                  <img src={peer.image} alt="" className="w-full h-full object-cover" />
                ) : (
                  initialsOf(peer?.name || target.name || 'TR')
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-xs flex-wrap">
                  <h2 className="font-title text-title-md text-on-surface truncate">
                    {peer?.name || target.name || 'Loading...'}
                  </h2>
                  {activeBadge && (
                    <span className={`px-sm py-[2px] rounded-full font-label text-[10px] ${activeBadge.cls}`}>
                      {activeBadge.label}
                    </span>
                  )}
                </div>
                <p className="font-body text-body-sm text-on-surface-variant truncate">
                  {[peer?.owner_name, peer?.city, peer?.phone || peer?.email].filter(Boolean).join(' • ') ||
                    'Messaging as TREND Support'}
                </p>
              </div>
            </div>
          ) : (
            <div className="min-w-0">
              <h2 className="font-title text-title-md text-on-surface">TREND Support Replies</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                2-way chats with salons, clients & staff
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat drawer"
            className="w-8 h-8 rounded-full border border-outline bg-surface-subtle hover:bg-surface-muted flex items-center justify-center text-on-surface shrink-0 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </header>

        {error && (
          <div className="mx-xl mt-md px-md py-sm rounded-md bg-error-container text-on-error-container font-body text-body-sm flex items-center justify-between gap-sm">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="underline text-label-sm">
              Dismiss
            </button>
          </div>
        )}

        {/* VIEW 1: REPLIES INBOX LIST */}
        {!target ? (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-xl py-md border-b border-outline flex flex-col gap-sm shrink-0">
              <div className="relative">
                <span
                  className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={inboxSearch}
                  onChange={(e) => setInboxSearch(e.target.value)}
                  placeholder="Search salon, client, phone, message..."
                  className="w-full pl-3xl pr-md py-sm rounded-full bg-surface-subtle border border-outline font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0"
                />
              </div>
              <div className="flex flex-wrap items-center gap-xs">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'unread', label: 'Unread' },
                    { id: 'business', label: 'Salons' },
                    { id: 'client', label: 'Clients' },
                    { id: 'staff', label: 'Staff' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setInboxFilter(f.id)}
                    className={`px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                      inboxFilter === f.id
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-subtle text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-outline">
              {inboxLoading && conversations.length === 0 ? (
                <div className="p-2xl text-center font-body text-body-sm text-on-surface-variant">
                  Loading conversations…
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-2xl text-center flex flex-col items-center gap-sm">
                  <span className="material-symbols-outlined text-[36px] text-on-surface-variant">
                    forum
                  </span>
                  <p className="font-label text-label-md text-on-surface">No conversations yet</p>
                  <p className="font-body text-body-sm text-on-surface-variant max-w-xs">
                    Click <strong>Message</strong> next to any salon, dormant salon, client, or staff member to start a live chat.
                  </p>
                </div>
              ) : (
                conversations.map((conv) => {
                  const badge = roleBadge(conv.role, conv.is_dormant);
                  return (
                    <button
                      key={conv.peer_id}
                      type="button"
                      onClick={() =>
                        onSelectTarget({
                          id: conv.peer_id,
                          name: conv.name,
                          role: conv.role,
                        })
                      }
                      className="w-full px-xl py-md hover:bg-surface-subtle text-left flex items-start gap-md transition-colors"
                    >
                      <div className="w-10 h-10 rounded-full bg-surface-muted text-on-surface flex items-center justify-center font-label text-label-sm shrink-0 overflow-hidden relative">
                        {conv.image ? (
                          <img src={conv.image} alt="" className="w-full h-full object-cover" />
                        ) : (
                          initialsOf(conv.name)
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-sm">
                          <div className="flex items-center gap-xs min-w-0">
                            <span className="font-label text-label-md text-on-surface truncate">
                              {conv.name}
                            </span>
                            <span className={`px-xs py-[1px] rounded-full font-label text-[10px] shrink-0 ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          <span className="font-body text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                            {formatRelativeTime(conv.last_at)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-sm mt-xs">
                          <p className="font-body text-body-sm text-on-surface-variant truncate">
                            {conv.last_from_admin ? 'You: ' : ''}
                            {conv.last_message || 'No messages'}
                          </p>
                          {conv.unread > 0 && (
                            <span className="px-sm py-[1px] rounded-full bg-error text-on-error font-label text-[11px] tabular-nums shrink-0">
                              {conv.unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          /* VIEW 2: ACTIVE 2-WAY CHAT THREAD */
          <>
            <div className="flex-1 overflow-y-auto px-xl py-lg space-y-md bg-background/60">
              {threadLoading && messages.length === 0 ? (
                <div className="py-2xl text-center font-body text-body-sm text-on-surface-variant">
                  Loading message history…
                </div>
              ) : messages.length === 0 ? (
                <div className="py-2xl text-center flex flex-col items-center gap-sm">
                  <span className="material-symbols-outlined text-[32px] text-on-surface-variant">
                    mark_chat_unread
                  </span>
                  <p className="font-label text-label-md text-on-surface">
                    Start a conversation with {peer?.name || target.name}
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant max-w-xs">
                    Your message appears inside their TREND app under <strong>TREND Support</strong>, and any reply shows up right here.
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.from_admin ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-lg px-md py-sm shadow-sm ${
                        msg.from_admin
                          ? 'bg-primary text-on-primary rounded-br-xs'
                          : 'bg-surface border border-outline text-on-surface rounded-bl-xs'
                      }`}
                    >
                      {msg.media_url && (
                        <a
                          href={msg.media_url}
                          target="_blank"
                          rel="noreferrer"
                          className="block mb-xs overflow-hidden rounded-sm"
                        >
                          <img
                            src={msg.media_url}
                            alt="Attachment"
                            className="max-h-52 w-auto rounded-sm object-cover"
                          />
                        </a>
                      )}
                      {msg.body && (
                        <p className="font-body text-body-md whitespace-pre-wrap break-words">
                          {msg.body}
                        </p>
                      )}
                    </div>
                    <div className="mt-[3px] flex items-center gap-xs text-[11px] font-body text-on-surface-variant">
                      <span>{formatShortDate(msg.created_at)}</span>
                      {msg.from_admin && msg.admin_name && (
                        <span>• Sent by {msg.admin_name}</span>
                      )}
                      {msg.from_admin && msg.broadcast_id && (
                        <span className="px-xs rounded bg-surface-muted text-on-surface font-label text-[10px]">
                          Broadcast
                        </span>
                      )}
                      {msg.from_admin && msg.channels && msg.channels !== 'in_app' && (
                        <span className="text-[10px]">
                          ({msg.channels.replace(/in_app,?/g, '').replace(/,/g, ' + ')})
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
              <div ref={endRef} />
            </div>

            {/* COMPOSER FOOTER */}
            <form
              onSubmit={handleSend}
              className="px-md sm:px-lg pt-md pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-outline bg-surface shrink-0 flex flex-col gap-sm min-w-0"
            >
              {/* Quick Templates Toggle & Chips */}
              <div className="flex flex-wrap items-center justify-between gap-xs min-w-0">
                <button
                  type="button"
                  onClick={() => setShowTemplates((v) => !v)}
                  className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface-variant hover:text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">bolt</span>
                  <span>Quick Templates</span>
                  <span className="material-symbols-outlined text-[14px]">
                    {showTemplates ? 'expand_less' : 'expand_more'}
                  </span>
                </button>
                <span className="font-body text-[11px] text-on-surface-variant truncate">
                  Sends as <strong>TREND Support</strong>
                </span>
              </div>

              {showTemplates && (
                <div className="flex flex-wrap gap-xs pb-xs">
                  {QUICK_TEMPLATES.filter(
                    (t) => !t.roles || !peer?.role || t.roles.includes(peer.role)
                  ).map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        setDraft(tpl.text);
                        setShowTemplates(false);
                      }}
                      className="px-sm py-xs rounded-full bg-surface-subtle hover:bg-surface-muted border border-outline font-label text-[11px] text-on-surface transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Attached image preview */}
              {mediaUrl && (
                <div className="flex items-center gap-sm p-xs rounded-md bg-surface-subtle border border-outline min-w-0">
                  <img
                    src={mediaUrl}
                    alt="Attachment preview"
                    className="w-12 h-12 rounded-sm object-cover shrink-0"
                  />
                  <span className="flex-1 min-w-0 font-body text-body-sm text-on-surface-variant truncate">
                    Image attached
                  </span>
                  <button
                    type="button"
                    onClick={() => setMediaUrl(null)}
                    className="px-sm py-xs rounded-full text-error hover:bg-error-container font-label text-label-sm shrink-0"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* Textarea */}
              <div className="flex items-end gap-xs sm:gap-sm min-w-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadImage}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach image"
                  aria-label="Attach image"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-outline bg-surface-subtle hover:bg-surface-muted flex items-center justify-center text-on-surface shrink-0 transition-colors disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {uploading ? 'progress_activity' : 'image'}
                  </span>
                </button>
                <textarea
                  rows={3}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={`Message ${peer?.name || target.name || 'recipient'}...`}
                  className="flex-1 min-w-0 px-sm sm:px-md py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0 resize-none"
                />
                <button
                  type="submit"
                  disabled={sending || uploading || (!draft.trim() && !mediaUrl)}
                  className="px-md sm:px-lg h-9 sm:h-10 rounded-full bg-primary text-on-primary font-label text-label-sm sm:text-label-md hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-xs shrink-0 transition-opacity"
                >
                  <span>{sending ? 'Sending' : 'Send'}</span>
                  <span className="material-symbols-outlined text-[16px]">send</span>
                </button>
              </div>

              {/* Delivery Channel Toggles */}
              <div className="flex flex-wrap items-center gap-x-md gap-y-xs pt-xs">
                <span className="font-body text-[11px] text-on-surface-variant">
                  ✓ In-App Chat & Notification
                </span>
                <label className="inline-flex items-center gap-xs cursor-pointer font-body text-[11px] text-on-surface">
                  <input
                    type="checkbox"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    disabled={!peer?.email}
                    className="rounded border-outline-strong text-primary focus:ring-0"
                  />
                  <span className={!peer?.email ? 'text-on-surface-variant line-through' : ''}>
                    Email (Brevo)
                  </span>
                </label>
                <label className="inline-flex items-center gap-xs cursor-pointer font-body text-[11px] text-on-surface">
                  <input
                    type="checkbox"
                    checked={sendSms}
                    onChange={(e) => setSendSms(e.target.checked)}
                    disabled={!peer?.phone}
                    className="rounded border-outline-strong text-primary focus:ring-0"
                  />
                  <span className={!peer?.phone ? 'text-on-surface-variant line-through' : ''}>
                    SMS (Termii)
                  </span>
                </label>
              </div>
            </form>
          </>
        )}
      </aside>
    </div>
  );
};
