import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdminChatPeer,
  AdminConversationItem,
  AdminTeamConversation,
  AdminTeamMessage,
  AdminThreadMessage,
  BroadcastSegment,
  fetchAdminConversations,
  fetchAdminThread,
  fetchTeamConversations,
  fetchTeamThread,
  formatRelativeTime,
  formatShortDate,
  resolveReviewReport,
  resolveSupportReport,
  searchChatPeers,
  SearchPeerItem,
  sendAdminMessage,
  sendTeamMessage,
  ThreadOpenReport,
  uploadAdminMessageImage,
} from '../api/adminApi';
import { ModalDialog } from '../components/ModalDialog';

type HubTab = 'all' | 'unread' | 'reports' | 'client' | 'business' | 'staff' | 'team';

interface MessagesPageProps {
  onUnreadChange: () => void;
  onOpenBroadcast: (segment?: BroadcastSegment) => void;
}

const QUICK_TEMPLATES: Array<{ label: string; text: string; roles?: string[] }> = [
  {
    label: 'Report Received',
    text: 'Thank you for reaching out to TREND Support. We have received your report and our moderation team is reviewing it now. We will follow up with an update shortly.',
  },
  {
    label: 'Dormant Salon Nudge',
    roles: ['business'],
    text: 'Hi there! Welcome to TREND. We noticed your salon has not published any active services yet. Open the TREND Partner app to add your first service & portfolio photos so nearby clients can start booking you right away.',
  },
  {
    label: 'Connect Payout Bank',
    roles: ['business'],
    text: 'Hello from TREND Support! Please connect your bank payout details under Profile → Bank Details in the TREND Partner app so your booking payouts settle smoothly.',
  },
  {
    label: 'Booking Follow-up',
    text: 'Hi from TREND Support! We are checking in regarding your recent appointment on TREND. Reply here if you need any help.',
  },
];

function initialsOf(name: string): string {
  const parts = String(name || 'TR').trim().split(/\s+/);
  return ((parts[0]?.[0] || 'T') + (parts[1]?.[0] || parts[0]?.[1] || 'R')).toUpperCase();
}

function roleBadge(role: string, isDormant?: boolean) {
  if (role === 'business') {
    return isDormant
      ? { label: 'Dormant Salon', cls: 'bg-warning-container text-on-warning-container' }
      : { label: 'Salon Admin', cls: 'bg-primary-tint text-on-primary-tint' };
  }
  if (role === 'staff') {
    return { label: 'Staff', cls: 'bg-surface-muted text-on-surface' };
  }
  return { label: 'Client', cls: 'bg-success-container text-on-success-container' };
}

export const MessagesPage: React.FC<MessagesPageProps> = ({
  onUnreadChange,
  onOpenBroadcast,
}) => {
  const [tab, setTab] = useState<HubTab>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // External Support conversations
  const [conversations, setConversations] = useState<AdminConversationItem[]>([]);
  const [tabCounts, setTabCounts] = useState({
    all: 0,
    unread: 0,
    reports: 0,
    client: 0,
    business: 0,
    staff: 0,
    team_unread: 0,
  });
  const [listLoading, setListLoading] = useState(true);

  // Internal Admin Team conversations
  const [teamConvs, setTeamConvs] = useState<AdminTeamConversation[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);

  // Selected chat (either external support peer or internal admin colleague)
  const [selectedKind, setSelectedKind] = useState<'support' | 'team' | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // External thread state
  const [peer, setPeer] = useState<AdminChatPeer | null>(null);
  const [openReports, setOpenReports] = useState<ThreadOpenReport[]>([]);
  const [supportMessages, setSupportMessages] = useState<AdminThreadMessage[]>([]);

  // Team thread state
  const [teamPeer, setTeamPeer] = useState<{
    admin_id: string;
    name: string;
    email: string;
    is_main_admin: boolean;
  } | null>(null);
  const [teamMessages, setTeamMessages] = useState<AdminTeamMessage[]>([]);

  const [threadLoading, setThreadLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolvingReportId, setResolvingReportId] = useState<string | null>(null);

  // Composer state
  const [draft, setDraft] = useState('');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [sendSms, setSendSms] = useState(false);
  const [sending, setSending] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  // New Chat modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatQuery, setNewChatQuery] = useState('');
  const [newChatPeers, setNewChatPeers] = useState<SearchPeerItem[]>([]);
  const [newChatLoading, setNewChatLoading] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const onUnreadRef = useRef(onUnreadChange);
  onUnreadRef.current = onUnreadChange;

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadSupportList = useCallback(
    async (silent = false) => {
      if (!silent) setListLoading(true);
      try {
        const res = await fetchAdminConversations({
          q: debouncedSearch,
          role: tab === 'team' ? 'all' : tab,
        });
        setConversations(res.items);
        if (res.counts) setTabCounts(res.counts);
      } catch (err) {
        if (!silent) setError(err instanceof Error ? err.message : 'Failed to load chats');
      } finally {
        if (!silent) setListLoading(false);
      }
    },
    [debouncedSearch, tab]
  );

  const loadTeamList = useCallback(async (silent = false) => {
    if (!silent) setTeamLoading(true);
    try {
      const res = await fetchTeamConversations();
      setTeamConvs(res.items);
      setTabCounts((prev) => ({ ...prev, team_unread: res.total_unread || 0 }));
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Failed to load admin team');
    } finally {
      if (!silent) setTeamLoading(false);
    }
  }, []);

  const loadSelectedThread = useCallback(
    async (kind: 'support' | 'team', id: string, silent = false) => {
      if (!silent) {
        setThreadLoading(true);
        setError(null);
      }
      try {
        if (kind === 'support') {
          const res = await fetchAdminThread(id);
          setPeer(res.peer);
          setOpenReports(res.open_reports || []);
          setSupportMessages(res.messages);
        } else {
          const res = await fetchTeamThread(id);
          setTeamPeer(res.peer);
          setTeamMessages(res.messages);
        }
        if (!silent) {
          onUnreadRef.current();
          if (kind === 'support') void loadSupportList(true);
          else void loadTeamList(true);
        }
      } catch (err) {
        if (!silent) setError(err instanceof Error ? err.message : 'Failed to load conversation');
      } finally {
        if (!silent) setThreadLoading(false);
      }
    },
    [loadSupportList, loadTeamList]
  );

  // Load lists on tab / search change
  useEffect(() => {
    if (tab === 'team') {
      void loadTeamList(false);
    } else {
      void loadSupportList(false);
    }
  }, [tab, loadSupportList, loadTeamList]);

  // Load thread when selected conversation changes
  useEffect(() => {
    if (!selectedKind || !selectedId) return;
    setDraft('');
    setMediaUrl(null);
    setSendEmail(false);
    setSendSms(false);
    setShowTemplates(false);
    if (selectedKind === 'support') {
      setPeer(null);
      setOpenReports([]);
      setSupportMessages([]);
    } else {
      setTeamPeer(null);
      setTeamMessages([]);
    }
    void loadSelectedThread(selectedKind, selectedId, false);
  }, [selectedKind, selectedId, loadSelectedThread]);

  // Background poll every 10s
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (tab === 'team') void loadTeamList(true);
      else void loadSupportList(true);
      if (selectedKind && selectedId) {
        void loadSelectedThread(selectedKind, selectedId, true);
      }
    }, 10000);
    return () => window.clearInterval(timer);
  }, [tab, selectedKind, selectedId, loadSupportList, loadTeamList, loadSelectedThread]);

  // Auto-scroll when messages arrive
  const activeMsgCount =
    selectedKind === 'team' ? teamMessages.length : supportMessages.length;
  useEffect(() => {
    if (selectedId && activeMsgCount > 0) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [selectedId, activeMsgCount]);

  // Load peers in New Chat modal
  useEffect(() => {
    if (!newChatOpen) return;
    let active = true;
    setNewChatLoading(true);
    const t = setTimeout(() => {
      searchChatPeers(newChatQuery)
        .then((res) => {
          if (active) setNewChatPeers(res.items);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setNewChatLoading(false);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [newChatOpen, newChatQuery]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
    if (!selectedKind || !selectedId || sending) return;
    const trimmed = draft.trim();
    if (!trimmed && !mediaUrl) return;
    setSending(true);
    setError(null);
    try {
      if (selectedKind === 'support') {
        const sent = await sendAdminMessage({
          to: peer?.peer_id || selectedId,
          body: trimmed,
          media_url: mediaUrl,
          send_email: sendEmail,
          send_sms: sendSms,
        });
        setSupportMessages((prev) => [...prev, sent]);
        void loadSupportList(true);
      } else {
        const sent = await sendTeamMessage({
          to: selectedId,
          body: trimmed,
          media_url: mediaUrl,
        });
        setTeamMessages((prev) => [...prev, sent]);
        void loadTeamList(true);
      }
      setDraft('');
      setMediaUrl(null);
      setShowTemplates(false);
      onUnreadRef.current();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleResolveOpenReport = async (
    rep: ThreadOpenReport,
    action: 'resolve' | 'dismiss'
  ) => {
    setResolvingReportId(rep.id);
    setError(null);
    try {
      if (rep.kind === 'review_report') {
        await resolveReviewReport(rep.id, action === 'dismiss' ? 'dismiss' : 'remove_review');
      } else {
        await resolveSupportReport(rep.id, action);
      }
      setOpenReports((prev) => prev.filter((r) => r.id !== rep.id));
      void loadSupportList(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update report');
    } finally {
      setResolvingReportId(null);
    }
  };

  const filteredTeam = debouncedSearch.trim()
    ? teamConvs.filter((t) =>
        `${t.name} ${t.email} ${t.last_message}`
          .toLowerCase()
          .includes(debouncedSearch.trim().toLowerCase())
      )
    : teamConvs;

  const FILTER_TABS: Array<{ id: HubTab; label: string; badge?: number }> = [
    { id: 'all', label: 'All', badge: tabCounts.all },
    { id: 'unread', label: 'Unread', badge: tabCounts.unread },
    { id: 'reports', label: 'Reports', badge: tabCounts.reports },
    { id: 'client', label: 'Clients', badge: tabCounts.client },
    { id: 'business', label: 'Salon Admins', badge: tabCounts.business },
    { id: 'staff', label: 'Staff', badge: tabCounts.staff },
    { id: 'team', label: 'Team (Admins)', badge: tabCounts.team_unread },
  ];

  const hasSelection = Boolean(selectedKind && selectedId);

  return (
    <section
      aria-label="TREND WhatsApp-Style Messages Hub"
      className="bg-surface border border-outline rounded-card shadow-[0_2px_12px_rgba(0,8,20,0.03)] overflow-hidden flex h-[calc(100dvh-168px)] min-h-[540px]"
    >
      {/* LEFT PANE: CONVERSATION LIST */}
      <div
        className={`${
          hasSelection ? 'hidden md:flex' : 'flex'
        } w-full md:w-[360px] lg:w-[400px] border-r border-outline flex-col min-h-0 shrink-0`}
      >
        {/* Top Search + New Chat + Broadcast */}
        <div className="p-md border-b border-outline flex flex-col gap-sm shrink-0">
          <div className="flex items-center gap-xs">
            <div className="relative flex-1 min-w-0">
              <span
                className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-md top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats, reports, admins..."
                className="w-full pl-3xl pr-md py-sm rounded-full bg-surface-subtle border border-outline font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setNewChatQuery('');
                setNewChatOpen(true);
              }}
              title="Start new chat with any salon, client, or staff"
              aria-label="Start new chat"
              className="w-9 h-9 rounded-full bg-primary text-on-primary hover:opacity-90 flex items-center justify-center shrink-0 transition-opacity"
            >
              <span className="material-symbols-outlined text-[18px]">edit_square</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenBroadcast('dormant_salons')}
              title="Send Broadcast"
              aria-label="Send Broadcast"
              className="w-9 h-9 rounded-full bg-surface-subtle border border-outline text-on-surface hover:bg-surface-muted flex items-center justify-center shrink-0 transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">campaign</span>
            </button>
          </div>

          {/* 7 Filter Pills */}
          <div className="flex flex-wrap items-center gap-xs">
            {FILTER_TABS.map((t) => {
              const active = tab === t.id;
              const isAlertPill =
                (t.id === 'unread' || t.id === 'reports' || t.id === 'team') && (t.badge || 0) > 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-xs px-sm py-xs rounded-full font-label text-[11px] transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-subtle text-on-surface-variant hover:text-on-surface border border-outline'
                  }`}
                >
                  <span>{t.label}</span>
                  {(t.badge || 0) > 0 && (
                    <span
                      className={`px-1.5 py-[1px] rounded-full text-[10px] tabular-nums ${
                        active
                          ? 'bg-on-primary/20 text-on-primary'
                          : isAlertPill
                            ? 'bg-error text-on-error'
                            : 'bg-surface-muted text-on-surface'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Conversations Scroll List */}
        <div className="flex-1 overflow-y-auto divide-y divide-outline">
          {tab === 'team' ? (
            teamLoading && filteredTeam.length === 0 ? (
              <div className="p-2xl text-center font-body text-body-sm text-on-surface-variant">
                Loading TREND Admin team…
              </div>
            ) : filteredTeam.length === 0 ? (
              <div className="p-2xl text-center flex flex-col items-center gap-sm">
                <span className="material-symbols-outlined text-[32px] text-on-surface-variant">
                  groups
                </span>
                <p className="font-label text-label-md text-on-surface">No other admins yet</p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Added TREND sub-admins appear here for private internal team chat.
                </p>
              </div>
            ) : (
              filteredTeam.map((tm) => {
                const isSelected = selectedKind === 'team' && selectedId === tm.admin_id;
                return (
                  <button
                    key={tm.admin_id}
                    type="button"
                    onClick={() => {
                      setSelectedKind('team');
                      setSelectedId(tm.admin_id);
                    }}
                    className={`w-full px-lg py-md text-left flex items-start gap-md transition-colors ${
                      isSelected ? 'bg-surface-muted/70' : 'hover:bg-surface-subtle'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm shrink-0">
                      {initialsOf(tm.name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-xs">
                        <div className="flex items-center gap-xs min-w-0">
                          <span className="font-label text-label-md text-on-surface truncate">
                            {tm.name}
                          </span>
                          <span className="px-xs py-[1px] rounded-full bg-primary-tint text-on-primary-tint font-label text-[10px] shrink-0">
                            {tm.is_main_admin ? 'Main Admin' : 'Admin'}
                          </span>
                        </div>
                        {tm.last_at && (
                          <span className="font-body text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                            {formatRelativeTime(tm.last_at)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-sm mt-xs">
                        <p className="font-body text-body-sm text-on-surface-variant truncate">
                          {tm.last_message
                            ? `${tm.last_from_me ? 'You: ' : ''}${tm.last_message}`
                            : tm.email}
                        </p>
                        {tm.unread > 0 && (
                          <span className="px-sm py-[1px] rounded-full bg-error text-on-error font-label text-[11px] tabular-nums shrink-0">
                            {tm.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )
          ) : listLoading && conversations.length === 0 ? (
            <div className="p-2xl text-center font-body text-body-sm text-on-surface-variant">
              Loading chats…
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-2xl text-center flex flex-col items-center gap-sm">
              <span className="material-symbols-outlined text-[36px] text-on-surface-variant">
                forum
              </span>
              <p className="font-label text-label-md text-on-surface">
                {tab === 'reports'
                  ? 'No reports in inbox'
                  : tab === 'unread'
                    ? 'All caught up!'
                    : 'No conversations yet'}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant max-w-xs">
                Click the <strong>New Chat</strong> button above or click <strong>Message</strong> next to any Salon or Client in Users &amp; Salons.
              </p>
            </div>
          ) : (
            conversations.map((conv) => {
              const badge = roleBadge(conv.role, conv.is_dormant);
              const isSelected = selectedKind === 'support' && selectedId === conv.peer_id;
              return (
                <button
                  key={conv.peer_id}
                  type="button"
                  onClick={() => {
                    setSelectedKind('support');
                    setSelectedId(conv.peer_id);
                  }}
                  className={`w-full px-lg py-md text-left flex items-start gap-md transition-colors ${
                    isSelected ? 'bg-surface-muted/70' : 'hover:bg-surface-subtle'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm shrink-0 overflow-hidden">
                    {conv.image ? (
                      <img src={conv.image} alt="" className="w-full h-full object-cover" />
                    ) : (
                      initialsOf(conv.name)
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-xs">
                      <div className="flex items-center gap-xs min-w-0 flex-wrap">
                        <span className="font-label text-label-md text-on-surface truncate">
                          {conv.name}
                        </span>
                        <span className={`px-xs py-[1px] rounded-full font-label text-[10px] shrink-0 ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {(conv.open_reports_count || 0) > 0 && (
                          <span className="px-xs py-[1px] rounded-full bg-error-container text-on-error-container font-label text-[10px] shrink-0">
                            Report
                          </span>
                        )}
                      </div>
                      <span className="font-body text-[11px] text-on-surface-variant shrink-0 tabular-nums">
                        {formatRelativeTime(conv.last_at)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-sm mt-xs">
                      <p className="font-body text-body-sm text-on-surface-variant truncate">
                        {conv.last_from_admin ? 'You: ' : ''}
                        {conv.last_message || 'No messages yet'}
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

      {/* RIGHT PANE: ACTIVE CHAT VIEW */}
      <div
        className={`${
          hasSelection ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col min-w-0 min-h-0 bg-background/50`}
      >
        {!hasSelection ? (
          <div className="flex-1 flex flex-col items-center justify-center p-2xl text-center gap-md">
            <div className="w-16 h-16 rounded-full bg-surface border border-outline flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-[32px] text-primary">chat</span>
            </div>
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                TREND Messages &amp; Reports Hub
              </h2>
              <p className="font-body text-body-md text-on-surface-variant max-w-md mt-xs">
                Select any conversation on the left to reply to Clients, Salon Admins, Staff, or incoming Reports — or switch to <strong>Team (Admins)</strong> to message your fellow admins.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-sm">
              <button
                type="button"
                onClick={() => {
                  setNewChatQuery('');
                  setNewChatOpen(true);
                }}
                className="inline-flex items-center gap-xs px-xl py-sm rounded-full bg-primary text-on-primary font-label text-label-md hover:opacity-90"
              >
                <span className="material-symbols-outlined text-[16px]">edit_square</span>
                <span>Start New Chat</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenBroadcast('dormant_salons')}
                className="inline-flex items-center gap-xs px-xl py-sm rounded-full bg-surface border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted"
              >
                <span className="material-symbols-outlined text-[16px]">campaign</span>
                <span>Broadcast Message</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* ACTIVE CHAT HEADER */}
            <header className="px-md sm:px-xl py-md bg-surface border-b border-outline flex items-center justify-between gap-sm shrink-0">
              <div className="flex items-center gap-sm min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedKind(null);
                    setSelectedId(null);
                  }}
                  aria-label="Back to conversations"
                  className="md:hidden w-8 h-8 rounded-full border border-outline bg-surface-subtle flex items-center justify-center text-on-surface shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                </button>
                <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm shrink-0 overflow-hidden">
                  {selectedKind === 'support' && peer?.image ? (
                    <img src={peer.image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    initialsOf(
                      selectedKind === 'team' ? teamPeer?.name || 'AD' : peer?.name || 'TR'
                    )
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-xs flex-wrap">
                    <h2 className="font-title text-title-md text-on-surface truncate">
                      {selectedKind === 'team'
                        ? teamPeer?.name || 'Loading...'
                        : peer?.name || 'Loading...'}
                    </h2>
                    {selectedKind === 'team' ? (
                      <span className="px-sm py-[2px] rounded-full bg-primary-tint text-on-primary-tint font-label text-[10px]">
                        {teamPeer?.is_main_admin ? 'Main Admin' : 'Admin Team'}
                      </span>
                    ) : peer ? (
                      <span
                        className={`px-sm py-[2px] rounded-full font-label text-[10px] ${
                          roleBadge(peer.role, peer.is_dormant).cls
                        }`}
                      >
                        {roleBadge(peer.role, peer.is_dormant).label}
                      </span>
                    ) : null}
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant truncate">
                    {selectedKind === 'team'
                      ? `${teamPeer?.email || ''} • Private Admin Team Chat`
                      : [peer?.owner_name, peer?.city, peer?.phone || peer?.email]
                          .filter(Boolean)
                          .join(' • ') || 'Messaging as TREND Support'}
                  </p>
                </div>
              </div>
            </header>

            {error && (
              <div className="mx-lg mt-sm px-md py-sm rounded-md bg-error-container text-on-error-container font-body text-body-sm flex items-center justify-between gap-sm">
                <span>{error}</span>
                <button type="button" onClick={() => setError(null)} className="underline text-label-sm">
                  Dismiss
                </button>
              </div>
            )}

            {/* PINNED OPEN REPORTS BANNER INSIDE CHAT */}
            {selectedKind === 'support' && openReports.length > 0 && (
              <div className="px-md sm:px-xl py-sm bg-warning-container/60 border-b border-outline flex flex-col gap-xs shrink-0">
                {openReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="flex flex-wrap items-center justify-between gap-sm bg-surface border border-outline rounded-md px-md py-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-xs flex-wrap">
                        <span className="px-xs py-[1px] rounded-full bg-error-container text-on-error-container font-label text-[10px] uppercase">
                          Open {rep.category.replace(/_/g, ' ')}
                        </span>
                        <span className="font-label text-label-sm text-on-surface">
                          {rep.reason}
                        </span>
                        {rep.target_name && (
                          <span className="font-body text-body-sm text-on-surface-variant">
                            • Target: {rep.target_name}
                          </span>
                        )}
                      </div>
                      {rep.details && (
                        <p className="font-body text-body-sm text-on-surface-variant truncate mt-[2px]">
                          {rep.details}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-xs shrink-0">
                      <button
                        type="button"
                        disabled={resolvingReportId === rep.id}
                        onClick={() => void handleResolveOpenReport(rep, 'resolve')}
                        className="px-md py-xs rounded-full bg-success text-on-success font-label text-[11px] hover:opacity-90 disabled:opacity-40"
                      >
                        {rep.kind === 'review_report' ? 'Remove Review' : 'Mark Resolved'}
                      </button>
                      <button
                        type="button"
                        disabled={resolvingReportId === rep.id}
                        onClick={() => void handleResolveOpenReport(rep, 'dismiss')}
                        className="px-md py-xs rounded-full bg-surface border border-outline text-on-surface font-label text-[11px] hover:bg-surface-muted disabled:opacity-40"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* MESSAGE TIMELINE */}
            <div className="flex-1 overflow-y-auto px-md sm:px-xl py-lg space-y-md">
              {threadLoading && activeMsgCount === 0 ? (
                <div className="py-2xl text-center font-body text-body-sm text-on-surface-variant">
                  Loading messages…
                </div>
              ) : selectedKind === 'team' ? (
                teamMessages.length === 0 ? (
                  <div className="py-2xl text-center font-body text-body-sm text-on-surface-variant">
                    Start a private internal conversation with <strong>{teamPeer?.name}</strong>.
                  </div>
                ) : (
                  teamMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.from_me ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-lg px-md py-sm shadow-sm ${
                          msg.from_me
                            ? 'bg-primary text-on-primary rounded-br-xs'
                            : 'bg-surface border border-outline text-on-surface rounded-bl-xs'
                        }`}
                      >
                        {msg.media_url && (
                          <a href={msg.media_url} target="_blank" rel="noreferrer" className="block mb-xs">
                            <img src={msg.media_url} alt="Attachment" className="max-h-56 rounded-sm object-cover" />
                          </a>
                        )}
                        {msg.body && (
                          <p className="font-body text-body-md whitespace-pre-wrap break-words">
                            {msg.body}
                          </p>
                        )}
                      </div>
                      <span className="mt-[3px] text-[11px] font-body text-on-surface-variant">
                        {formatShortDate(msg.created_at)}
                      </span>
                    </div>
                  ))
                )
              ) : supportMessages.length === 0 ? (
                <div className="py-2xl text-center font-body text-body-sm text-on-surface-variant">
                  No messages yet. Send the first message as <strong>TREND Support</strong>.
                </div>
              ) : (
                supportMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.from_admin ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-lg px-md py-sm shadow-sm ${
                        msg.from_admin
                          ? 'bg-primary text-on-primary rounded-br-xs'
                          : 'bg-surface border border-outline text-on-surface rounded-bl-xs'
                      }`}
                    >
                      {msg.media_url && (
                        <a href={msg.media_url} target="_blank" rel="noreferrer" className="block mb-xs">
                          <img src={msg.media_url} alt="Attachment" className="max-h-56 rounded-sm object-cover" />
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
                      {msg.from_admin && msg.admin_name && <span>• Sent by {msg.admin_name}</span>}
                      {msg.from_admin && msg.broadcast_id && (
                        <span className="px-xs rounded bg-surface-muted text-on-surface font-label text-[10px]">
                          Broadcast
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
              className="px-md sm:px-lg py-md bg-surface border-t border-outline shrink-0 flex flex-col gap-sm min-w-0"
            >
              {selectedKind === 'support' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-xs">
                    <button
                      type="button"
                      onClick={() => setShowTemplates((v) => !v)}
                      className="inline-flex items-center gap-xs font-label text-label-sm text-on-surface-variant hover:text-on-surface"
                    >
                      <span className="material-symbols-outlined text-[16px]">bolt</span>
                      <span>Quick Templates</span>
                      <span className="material-symbols-outlined text-[14px]">
                        {showTemplates ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>
                    <span className="font-body text-[11px] text-on-surface-variant">
                      Sends as <strong>TREND Support</strong>
                    </span>
                  </div>
                  {showTemplates && (
                    <div className="flex flex-wrap gap-xs">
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
                          className="px-sm py-xs rounded-full bg-surface-subtle hover:bg-surface-muted border border-outline font-label text-[11px] text-on-surface"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {mediaUrl && (
                <div className="flex items-center gap-sm p-xs rounded-md bg-surface-subtle border border-outline min-w-0">
                  <img src={mediaUrl} alt="Attachment" className="w-11 h-11 rounded-sm object-cover shrink-0" />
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

              <div className="flex items-end gap-xs sm:gap-sm min-w-0">
                <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  aria-label="Attach image"
                  title="Attach image"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-outline bg-surface-subtle hover:bg-surface-muted flex items-center justify-center text-on-surface shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {uploading ? 'progress_activity' : 'image'}
                  </span>
                </button>
                <textarea
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={
                    selectedKind === 'team'
                      ? `Message ${teamPeer?.name || 'admin'}...`
                      : `Reply to ${peer?.name || 'recipient'}...`
                  }
                  className="flex-1 min-w-0 px-sm sm:px-md py-sm rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0 resize-none"
                />
                <button
                  type="submit"
                  disabled={sending || uploading || (!draft.trim() && !mediaUrl)}
                  className="px-md sm:px-lg h-9 sm:h-10 rounded-full bg-primary text-on-primary font-label text-label-sm sm:text-label-md hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-xs shrink-0"
                >
                  <span>{sending ? 'Sending' : 'Send'}</span>
                  <span className="material-symbols-outlined text-[16px]">send</span>
                </button>
              </div>

              {selectedKind === 'support' ? (
                <div className="flex flex-wrap items-center gap-x-md gap-y-xs">
                  <span className="font-body text-[11px] text-on-surface-variant">
                    ✓ In-App Chat &amp; Notification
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
              ) : (
                <p className="font-body text-[11px] text-on-surface-variant">
                  🔒 Private internal admin chat — not visible to salons or clients.
                </p>
              )}
            </form>
          </>
        )}
      </div>

      {/* START NEW CHAT MODAL */}
      <ModalDialog
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="Start New Chat"
        subtitle="Search any Salon Admin, Client, or Staff member to message as TREND Support"
      >
        <div className="flex flex-col gap-md">
          <input
            type="search"
            value={newChatQuery}
            onChange={(e) => setNewChatQuery(e.target.value)}
            placeholder="Search by salon name, client name, phone, email, city..."
            autoFocus
            className="w-full px-md py-sm rounded-full bg-surface-subtle border border-outline font-body text-body-md text-on-surface focus:border-primary focus:ring-0"
          />
          <div className="max-h-72 overflow-y-auto divide-y divide-outline border border-outline rounded-md">
            {newChatLoading && newChatPeers.length === 0 ? (
              <div className="p-lg text-center font-body text-body-sm text-on-surface-variant">
                Searching accounts…
              </div>
            ) : newChatPeers.length === 0 ? (
              <div className="p-lg text-center font-body text-body-sm text-on-surface-variant">
                No matching accounts found.
              </div>
            ) : (
              newChatPeers.map((p) => {
                const badge = roleBadge(p.role);
                return (
                  <button
                    key={`${p.role}-${p.id}`}
                    type="button"
                    onClick={() => {
                      setNewChatOpen(false);
                      setTab('all');
                      setSelectedKind('support');
                      setSelectedId(p.id);
                    }}
                    className="w-full px-md py-sm hover:bg-surface-subtle text-left flex items-center gap-md transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-sm shrink-0 overflow-hidden">
                      {p.image ? (
                        <img src={p.image} alt="" className="w-full h-full object-cover" />
                      ) : (
                        initialsOf(p.name)
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-xs">
                        <span className="font-label text-label-md text-on-surface truncate">
                          {p.name}
                        </span>
                        <span className={`px-xs py-[1px] rounded-full font-label text-[10px] ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-on-surface-variant truncate">
                        {p.subtitle}
                      </p>
                    </div>
                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                      chevron_right
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </ModalDialog>
    </section>
  );
};
