import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Download,
  Home,
  Moon,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import mayaAvatar from './assets/images/avatar_maya_lin_1798306365290.jpg';
import jordanAvatar from './assets/images/avatar_jordan_reyes_1798306363483.jpg';
import priyaAvatar from './assets/images/avatar_priya_nair_1798306366740.jpg';
import { ExtensionPopupPreview } from './components/ExtensionPopupPreview';
import { ExtensionSourceViewer } from './components/ExtensionSourceViewer';
import { InstallGuide } from './components/InstallGuide';
import { InstagramSimulator } from './components/InstagramSimulator';
import { PinggramIcon } from './components/PinggramIcon';
import { ToneDesigner } from './components/ToneDesigner';
import {
  DEFAULT_SETTINGS,
  formatBytes,
  getActiveToneLabel,
  playAlertSound,
  shouldTriggerAlert,
} from './lib/audioEngine';
import { downloadExtensionZip } from './lib/zipPackager';
import type { AlertLogEntry, AppView, PinggramSettings, SimThread } from './types/pinggram';

const STORAGE_KEY = 'pinggram_studio_settings_v1';

const INITIAL_THREADS: SimThread[] = [
  {
    id: 'maya',
    name: 'Maya Lin',
    handle: 'mayalin.studio',
    avatar: mayaAvatar,
    initials: 'ML',
    unread: 0,
    messages: [
      { id: 'm1', from: 'them', text: 'Did the gallery proofs arrive yet?', time: '09:14' },
      { id: 'm2', from: 'me', text: 'Just got them — sending a quick photo in a minute.', time: '09:16' },
    ],
  },
  {
    id: 'jordan',
    name: 'Jordan Reyes',
    handle: 'jordan.reyes',
    avatar: jordanAvatar,
    initials: 'JR',
    unread: 0,
    messages: [
      { id: 'j1', from: 'them', text: 'Coffee near the station at 11 still good?', time: '08:52' },
    ],
  },
  {
    id: 'priya',
    name: 'Priya Nair',
    handle: 'priyanair',
    avatar: priyaAvatar,
    initials: 'PN',
    unread: 0,
    messages: [
      { id: 'p1', from: 'them', text: 'Thanks again for sharing that playlist!', time: 'Yesterday' },
    ],
  },
];

const SAMPLE_INCOMING: Record<string, string[]> = {
  maya: [
    'Those prints look awesome, thank you!',
    'Are you free to review the layout before 3?',
    'Just tagged you in the studio reel.',
  ],
  jordan: [
    'Heading out now, see you in 15.',
    'Grabbed a table by the front window.',
    'Wait, should I bring the spare lens?',
  ],
  priya: [
    'Are you joining dinner tonight?',
    'Sent you the booking link for Friday.',
    'Quick question about the weekend hike.',
  ],
};

function loadInitialSettings(): PinggramSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PinggramSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      darkMode: Boolean(parsed.darkMode),
      customSynth: { ...DEFAULT_SETTINGS.customSynth, ...(parsed.customSynth ?? {}) },
      savedCustomTones: Array.isArray(parsed.savedCustomTones) ? parsed.savedCustomTones : [],
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function nowTimeString(withSeconds = false): string {
  const d = new Date();
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    hour12: false,
  });
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof Home }[] = [
  { id: 'studio', label: 'Studio', icon: Home },
  { id: 'tone', label: 'Custom Tone', icon: SlidersHorizontal },
  { id: 'files', label: 'Extension Files', icon: Code2 },
  { id: 'install', label: 'Install Guide', icon: BookOpen },
];

export function App() {
  const [view, setView] = useState<AppView>('studio');
  const [settings, setSettings] = useState<PinggramSettings>(loadInitialSettings);
  const [threads, setThreads] = useState<SimThread[]>(INITIAL_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string>('maya');
  const [alertLog, setAlertLog] = useState<AlertLogEntry[]>([]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [downloadNotice, setDownloadNotice] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  const playTimerRef = useRef<number | null>(null);
  const sampleCounterRef = useRef<Record<string, number>>({});

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings.darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* Ignore quota errors for large custom uploads in preview storage. */
    }
  }, [settings]);

  const unreadTotal = useMemo(
    () => threads.reduce((sum, t) => sum + t.unread, 0),
    [threads]
  );

  const triggerVisualizer = useCallback((durationMs: number) => {
    if (durationMs <= 0) return;
    setIsPlaying(true);
    if (playTimerRef.current !== null) {
      window.clearTimeout(playTimerRef.current);
    }
    playTimerRef.current = window.setTimeout(() => {
      setIsPlaying(false);
      playTimerRef.current = null;
    }, Math.max(260, durationMs));
  }, []);

  const handleTestSound = useCallback(
    async (overrideSettings?: PinggramSettings) => {
      const duration = await playAlertSound(overrideSettings ?? settings);
      triggerVisualizer(duration);
    },
    [settings, triggerVisualizer]
  );

  const handleSelectThread = useCallback((id: string) => {
    setActiveThreadId(id);
    setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, unread: 0 } : t)));
  }, []);

  const handleSimulateIncoming = useCallback(
    (threadId: string, customText?: string) => {
      const target = threads.find((t) => t.id === threadId);
      if (!target) return;

      const pool = SAMPLE_INCOMING[threadId] ?? ['Hey! Just checking in.'];
      const idx = sampleCounterRef.current[threadId] ?? 0;
      sampleCounterRef.current[threadId] = idx + 1;
      const body = customText || pool[idx % pool.length];
      const msgTime = nowTimeString(false);

      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== threadId) return t;
          return {
            ...t,
            unread: t.unread + 1,
            messages: [
              ...t.messages,
              { id: `in-${Date.now()}-${Math.random()}`, from: 'them', text: body, time: msgTime },
            ],
          };
        })
      );

      // Every new message notification triggers a ping immediately with no cooldown blocking.
      const decision = shouldTriggerAlert(settings);
      if (decision.allowed) {
        void handleTestSound();
      }

      setAlertLog((prev) => [
        {
          id: `log-${Date.now()}-${Math.random()}`,
          timestamp: nowTimeString(true),
          sender: target.name,
          handle: target.handle,
          played: decision.allowed,
          detail: decision.reason,
        },
        ...prev.slice(0, 19),
      ]);
    },
    [threads, settings, handleTestSound]
  );

  const handleSendReply = useCallback((threadId: string, text: string) => {
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t;
        return {
          ...t,
          unread: 0,
          messages: [
            ...t.messages,
            { id: `out-${Date.now()}`, from: 'me', text, time: nowTimeString(false) },
          ],
        };
      })
    );
  }, []);

  const handleDownload = useCallback(async () => {
    setIsDownloading(true);
    setDownloadNotice(null);
    try {
      const result = await downloadExtensionZip(settings);
      setDownloadNotice({
        text: `Downloaded ${result.filename} (${formatBytes(result.sizeBytes)}, ${result.fileCount} files) with ${getActiveToneLabel(settings)} pre-configured.`,
      });
    } catch {
      setDownloadNotice({
        text: 'Could not package the extension zip. Please try again.',
        isError: true,
      });
    } finally {
      setIsDownloading(false);
    }
  }, [settings]);

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Instagram Desktop-style left sidebar */}
      <aside className="hidden w-[236px] shrink-0 flex-col border-r border-line bg-surface lg:flex sticky top-0 h-screen">
        <div className="flex h-20 items-center px-6">
          <button
            type="button"
            onClick={() => setView('studio')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <PinggramIcon size={30} />
            <span className="font-display text-xl font-bold tracking-tight text-ink">
              Pinggram
            </span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-[15px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-surface-muted font-bold text-ink'
                    : 'font-normal text-ink hover:bg-surface-muted/70'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" strokeWidth={active ? 2.4 : 1.9} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-line p-3">
          <button
            type="button"
            onClick={() => setSettings((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
            className="flex w-full items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-muted whitespace-nowrap"
          >
            {settings.darkMode ? (
              <Sun className="h-5 w-5 shrink-0" />
            ) : (
              <Moon className="h-5 w-5 shrink-0" />
            )}
            <span>{settings.darkMode ? 'Light mode' : 'Dark mode'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={isDownloading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>{isDownloading ? 'Packaging...' : 'Download Extension'}</span>
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact mobile/tablet header */}
        <header className="flex h-15 items-center justify-between gap-4 border-b border-line bg-surface px-4 sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setView('studio')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <PinggramIcon size={26} />
            <span className="font-display text-lg font-bold tracking-tight text-ink">
              Pinggram
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettings((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
              aria-label={settings.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:bg-surface-muted"
            >
              {settings.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              {isDownloading ? 'Saving...' : 'Download'}
            </button>
          </div>
        </header>

        {/* Mobile/tablet tab bar */}
        <nav
          className="flex items-center gap-5 overflow-x-auto border-b border-line bg-surface px-4 py-2.5 sm:px-6 lg:hidden"
          aria-label="Primary mobile"
        >
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 ${
                  active ? 'text-accent' : 'text-ink-muted'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Download feedback banner */}
        {downloadNotice && (
          <div
            role={downloadNotice.isError ? 'alert' : 'status'}
            className={`border-b border-line px-5 py-3 text-xs sm:px-8 ${
              downloadNotice.isError ? 'bg-[#FF3040]/10 text-[#FF3040]' : 'bg-surface text-ink'
            }`}
          >
            <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4">
              <span className="flex items-center gap-2">
                {!downloadNotice.isError && <Check className="h-3.5 w-3.5 shrink-0 text-accent" />}
                <span>{downloadNotice.text}</span>
                {!downloadNotice.isError && view !== 'install' && (
                  <button
                    type="button"
                    onClick={() => setView('install')}
                    className="ml-1 font-semibold text-accent underline underline-offset-2 whitespace-nowrap"
                  >
                    View install steps
                  </button>
                )}
              </span>
              <button
                type="button"
                onClick={() => setDownloadNotice(null)}
                aria-label="Dismiss notification"
                className="text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-8 sm:px-8 lg:py-10">
          {view === 'studio' && (
            <div className="space-y-8">
              <div className="max-w-2xl">
                <p className="text-xs text-ink-muted">
                  Chrome Extension · Manifest V3 · Local only
                </p>
                <h1 className="mt-2 font-display text-[clamp(1.85rem,3vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-ink [text-wrap:balance]">
                  Hear a ping for every new Instagram message
                </h1>
                <p className="mt-2.5 text-[15px] leading-relaxed text-ink-muted">
                  Choose a built-in tone, synthesize your own chime, or upload a sound clip. Test
                  back-to-back messages across chats in the inbox sandbox, then download Pinggram
                  for Chrome.
                </p>
              </div>

              <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                <div className="lg:col-span-5 xl:col-span-4">
                  <ExtensionPopupPreview
                    settings={settings}
                    unreadCount={unreadTotal}
                    isPlaying={isPlaying}
                    onUpdate={setSettings}
                    onTestSound={(override) => void handleTestSound(override)}
                    onOpenToneStudio={() => setView('tone')}
                  />
                </div>

                <div className="lg:col-span-7 xl:col-span-8">
                  <InstagramSimulator
                    threads={threads}
                    activeThreadId={activeThreadId}
                    unreadTotal={unreadTotal}
                    alertLog={alertLog}
                    onSelectThread={handleSelectThread}
                    onSimulateIncoming={handleSimulateIncoming}
                    onSendReply={handleSendReply}
                    onClearLog={() => setAlertLog([])}
                  />
                </div>
              </div>
            </div>
          )}

          {view === 'tone' && (
            <ToneDesigner
              settings={settings}
              isPlaying={isPlaying}
              onUpdate={setSettings}
              onTestSound={(override) => void handleTestSound(override)}
            />
          )}

          {view === 'files' && (
            <ExtensionSourceViewer
              settings={settings}
              onDownload={() => void handleDownload()}
              isDownloading={isDownloading}
            />
          )}

          {view === 'install' && (
            <InstallGuide
              onDownload={() => void handleDownload()}
              isDownloading={isDownloading}
            />
          )}
        </main>

        <footer className="mt-10 border-t border-line py-5">
          <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-ink-subtle sm:px-8">
            <span>Pinggram · Local-only Chrome extension for Instagram</span>
            <span>Active tone: {getActiveToneLabel(settings)}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default App;
