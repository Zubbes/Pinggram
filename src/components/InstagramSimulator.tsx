import { useEffect, useRef, useState } from 'react';
import { Lock, MessageCircle, Send } from 'lucide-react';
import type { AlertLogEntry, SimThread } from '../types/pinggram';
import { PinggramIcon } from './PinggramIcon';

interface InstagramSimulatorProps {
  threads: SimThread[];
  activeThreadId: string;
  unreadTotal: number;
  alertLog: AlertLogEntry[];
  onSelectThread: (id: string) => void;
  onSimulateIncoming: (threadId: string, customText?: string) => void;
  onSendReply: (threadId: string, text: string) => void;
  onClearLog: () => void;
}

function Avatar({
  src,
  name,
  initials,
  size = 'md',
}: {
  src: string;
  name: string;
  initials: string;
  size?: 'sm' | 'md';
}) {
  const [failed, setFailed] = useState(false);
  const dim = size === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-11 w-11 text-xs';

  if (failed || !src) {
    return (
      <div
        className={`${dim} flex shrink-0 items-center justify-center rounded-full bg-surface-muted font-semibold text-ink`}
        aria-hidden="true"
      >
        {initials}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dim} shrink-0 rounded-full object-cover`}
    />
  );
}

export function InstagramSimulator({
  threads,
  activeThreadId,
  unreadTotal,
  alertLog,
  onSelectThread,
  onSimulateIncoming,
  onSendReply,
  onClearLog,
}: InstagramSimulatorProps) {
  const [simSenderId, setSimSenderId] = useState<string>(threads[1]?.id ?? threads[0]?.id ?? '');
  const [simText, setSimText] = useState('');
  const [replyText, setReplyText] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeThread?.messages.length, activeThreadId]);

  const tabTitle = unreadTotal > 0 ? `(${unreadTotal}) Inbox • Chats` : 'Inbox • Chats';

  const handleTrigger = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simSenderId) return;
    onSimulateIncoming(simSenderId, simText.trim() || undefined);
    setSimText('');
  };

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;
    onSendReply(activeThread.id, replyText.trim());
    setReplyText('');
  };

  return (
    <div className="flex flex-col">
      <div className="mb-3 flex items-center justify-between text-xs text-ink-muted">
        <span className="font-medium text-ink">Instagram Direct sandbox</span>
        <span>Every new message triggers a ping</span>
      </div>

      {/* Simulated Chrome window */}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {/* Browser tab strip */}
        <div className="flex items-center justify-between border-b border-line bg-surface-muted px-3 pt-2">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-1 pb-2" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
              <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
              <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
            </div>
            <div className="flex max-w-[240px] items-center gap-2 rounded-t-lg border-t border-l border-r border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink">
              <MessageCircle className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
              <span className="truncate tabular-nums">{tabTitle}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const other = threads.find((t) => t.id !== activeThreadId) ?? threads[0];
              if (other) onSimulateIncoming(other.id);
            }}
            className="mb-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-accent transition-colors hover:bg-surface whitespace-nowrap shrink-0"
          >
            Ping another chat
          </button>
        </div>

        {/* Address bar */}
        <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-surface-muted px-3 py-1.5 text-xs text-ink-muted">
            <Lock className="h-3 w-3 shrink-0 text-ink-subtle" />
            <span className="truncate font-mono text-[11.5px]">
              https://www.instagram.com/direct/t/{activeThread?.id ?? 'inbox'}/
            </span>
          </div>
          {/* Pinned Pinggram icon inside simulated Chrome toolbar */}
          <div className="relative shrink-0" title="Pinggram pinned in Chrome toolbar">
            <PinggramIcon size={24} />
            {unreadTotal > 0 && (
              <span className="absolute -right-1.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#FF3040] px-1 font-mono text-[9px] font-medium text-white tabular-nums">
                {unreadTotal > 99 ? '99+' : unreadTotal}
              </span>
            )}
          </div>
        </div>

        {/* Instagram Direct split pane */}
        <div className="grid h-[380px] grid-cols-1 sm:grid-cols-12">
          {/* Thread list */}
          <div className="hidden sm:flex sm:col-span-5 flex-col border-r border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-sm font-bold text-ink">Messages</span>
              <span className="text-xs font-medium text-ink-muted tabular-nums">
                {unreadTotal === 0 ? 'All read' : `${unreadTotal} unread`}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto py-1">
              {threads.map((thread) => {
                const isActive = thread.id === activeThread?.id;
                const last = thread.messages[thread.messages.length - 1];
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => onSelectThread(thread.id)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                      isActive ? 'bg-surface-muted' : 'hover:bg-canvas'
                    }`}
                  >
                    <Avatar src={thread.avatar} name={thread.name} initials={thread.initials} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`truncate text-sm ${
                            thread.unread > 0 ? 'font-bold text-ink' : 'font-medium text-ink'
                          }`}
                        >
                          {thread.name}
                        </span>
                        <span className="shrink-0 font-mono text-[10.5px] text-ink-subtle tabular-nums">
                          {last?.time ?? ''}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span
                          className={`truncate text-xs ${
                            thread.unread > 0 ? 'font-semibold text-ink' : 'text-ink-muted'
                          }`}
                        >
                          {last?.from === 'me' ? `You: ${last.text}` : last?.text}
                        </span>
                        {thread.unread > 0 && (
                          <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-semibold text-accent tabular-nums">
                            {thread.unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active conversation */}
          <div className="col-span-1 sm:col-span-7 flex min-h-0 flex-col bg-surface">
            {activeThread && (
              <>
                <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar
                      src={activeThread.avatar}
                      name={activeThread.name}
                      initials={activeThread.initials}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold leading-tight text-ink">
                        {activeThread.name}
                      </div>
                      <div className="truncate text-[11.5px] text-ink-muted">
                        @{activeThread.handle}
                      </div>
                    </div>
                  </div>
                  <select
                    aria-label="Switch conversation"
                    value={activeThread.id}
                    onChange={(e) => onSelectThread(e.target.value)}
                    className="sm:hidden rounded-lg border border-line bg-canvas px-2 py-1 text-xs text-ink"
                  >
                    {threads.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} {t.unread > 0 ? `(${t.unread})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
                  {activeThread.messages.map((msg) => {
                    const isMe = msg.from === 'me';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-[20px] px-3.5 py-2 text-sm leading-snug ${
                            isMe
                              ? 'bg-[#3797F0] text-white'
                              : 'bg-surface-muted text-ink'
                          }`}
                        >
                          {msg.text}
                        </div>
                        <span className="mt-1 px-1 font-mono text-[10px] text-ink-subtle tabular-nums">
                          {msg.time}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleReply}
                  className="border-t border-line px-3 py-2.5"
                >
                  <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1.5">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Message..."
                      className="min-w-0 flex-1 bg-transparent text-xs text-ink placeholder:text-ink-subtle focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Send reply"
                      className="inline-flex h-6 items-center gap-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80 whitespace-nowrap shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>

        {/* Incoming DM trigger bar */}
        <form
          onSubmit={handleTrigger}
          className="flex flex-col gap-2 border-t border-line bg-canvas px-4 py-3 sm:flex-row sm:items-center"
        >
          <select
            aria-label="Sender for simulated message"
            value={simSenderId}
            onChange={(e) => setSimSenderId(e.target.value)}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink sm:w-40"
          >
            {threads.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={simText}
            onChange={(e) => setSimText(e.target.value)}
            placeholder="Optional message text (or leave blank for sample)"
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-subtle"
          />
          <button
            type="submit"
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
          >
            Simulate message
          </button>
        </form>
      </div>

      {/* Quiet inline alert activity log */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs text-ink-muted">
          <span className="font-medium text-ink">Recent pings</span>
          {alertLog.length > 0 && (
            <button
              type="button"
              onClick={onClearLog}
              className="text-ink-subtle transition-colors hover:text-ink"
            >
              Clear
            </button>
          )}
        </div>
        {alertLog.length === 0 ? (
          <p className="text-xs text-ink-subtle">
            Send a simulated message from any chat above to verify that every notification triggers
            your selected tone.
          </p>
        ) : (
          <ul className="divide-y divide-line border-t border-line text-xs">
            {alertLog.slice(0, 5).map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                <span className="text-ink">
                  <span className="font-mono text-[11px] text-ink-subtle tabular-nums">
                    {entry.timestamp}
                  </span>
                  <span className="mx-2 text-ink-subtle" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-semibold">{entry.sender}</span>
                </span>
                <span className={entry.played ? 'font-medium text-ink' : 'text-ink-muted'}>
                  {entry.detail}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
