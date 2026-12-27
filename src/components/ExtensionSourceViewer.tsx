import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileText } from 'lucide-react';
import { formatBytes } from '../lib/audioEngine';
import { buildExtensionFiles } from '../lib/extensionFiles';
import { generateIconDataUrl } from '../lib/iconGenerator';
import type { PinggramSettings } from '../types/pinggram';

interface ExtensionSourceViewerProps {
  settings: PinggramSettings;
  onDownload: () => void;
  isDownloading: boolean;
}

export function ExtensionSourceViewer({
  settings,
  onDownload,
  isDownloading,
}: ExtensionSourceViewerProps) {
  const files = useMemo(() => buildExtensionFiles(settings), [settings]);
  const [selectedPath, setSelectedPath] = useState<string>(files[0].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [iconUrls, setIconUrls] = useState<{ s16: string; s48: string; s128: string } | null>(null);

  useEffect(() => {
    setIconUrls({
      s16: generateIconDataUrl(16),
      s48: generateIconDataUrl(48),
      s128: generateIconDataUrl(128),
    });
  }, []);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];
  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile.content]);
  const byteSize = useMemo(() => new Blob([activeFile.content]).size, [activeFile.content]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath((prev) => (prev === activeFile.path ? null : prev)), 1800);
    } catch {
      /* Clipboard unavailable in restricted context. */
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Extension source files
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
            Every file packaged into the Pinggram Manifest V3 archive, with zero external
            dependencies. <span className="font-mono text-xs text-ink">defaults.js</span> updates
            live to match your tone and theme.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownload}
          disabled={isDownloading}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60 sm:self-auto whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          {isDownloading ? 'Packaging...' : 'Download .zip'}
        </button>
      </div>

      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-12">
        <aside className="border-b border-line bg-canvas lg:col-span-3 lg:border-b-0 lg:border-r">
          <div className="border-b border-line px-4 py-3 text-xs font-semibold text-ink">
            Package contents ·{' '}
            <span className="tabular-nums">
              {files.length + 3 + (settings.uploadedAudio ? 1 : 0)} files
            </span>
          </div>
          <nav
            className="max-h-[300px] overflow-y-auto py-1.5 lg:max-h-[560px]"
            aria-label="Extension files"
          >
            {files.map((file) => {
              const active = file.path === activeFile.path;
              const Icon = file.language === 'text' ? FileText : FileCode2;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`flex w-full items-center gap-2.5 px-4 py-2 text-left font-mono text-xs transition-colors ${
                    active
                      ? 'bg-accent-soft font-medium text-accent'
                      : 'text-ink-muted hover:bg-surface hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{file.path}</span>
                </button>
              );
            })}

            {settings.uploadedAudio && (
              <div className="mt-1 border-t border-line px-4 py-2.5 text-[11.5px] text-ink-muted">
                <div className="font-mono text-ink">custom-tone.json</div>
                <div className="truncate text-[11px] text-ink-subtle tabular-nums">
                  {settings.uploadedAudio.name} · {formatBytes(settings.uploadedAudio.sizeBytes)}
                </div>
              </div>
            )}

            {iconUrls && (
              <div className="mt-2 border-t border-line px-4 py-3">
                <div className="mb-2 text-[11px] font-medium text-ink-muted">
                  Generated PNG icons
                </div>
                <div className="flex items-end gap-3">
                  <div className="flex flex-col items-center gap-1">
                    <img src={iconUrls.s16} alt="16px Pinggram icon" className="h-4 w-4 rounded-[3px]" />
                    <span className="font-mono text-[10px] text-ink-subtle">16</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <img src={iconUrls.s48} alt="48px Pinggram icon" className="h-7 w-7 rounded-md" />
                    <span className="font-mono text-[10px] text-ink-subtle">48</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <img src={iconUrls.s128} alt="128px Pinggram icon" className="h-10 w-10 rounded-lg" />
                    <span className="font-mono text-[10px] text-ink-subtle">128</span>
                  </div>
                </div>
              </div>
            )}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-col lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
            <div className="min-w-0">
              <div className="font-mono text-xs font-semibold text-ink">{activeFile.path}</div>
              <div className="truncate text-xs text-ink-muted">
                {activeFile.summary} · <span className="tabular-nums">{lines.length} lines</span> ·{' '}
                <span className="tabular-nums">{formatBytes(byteSize)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-line/70 whitespace-nowrap shrink-0"
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="h-3.5 w-3.5 text-accent" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy file
                </>
              )}
            </button>
          </div>

          <div className="max-h-[560px] overflow-auto bg-[#0D1117] text-[#E6EDF3]">
            <pre className="p-5 font-mono text-[12px] leading-relaxed">
              <code>
                {lines.map((line, i) => (
                  <div key={i} className="table-row">
                    <span className="table-cell select-none pr-5 text-right text-[#6E7681] tabular-nums">
                      {i + 1}
                    </span>
                    <span className="table-cell whitespace-pre">{line || ' '}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
