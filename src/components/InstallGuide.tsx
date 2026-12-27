import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

interface InstallGuideProps {
  onDownload: () => void;
  isDownloading: boolean;
}

const STEPS = [
  {
    num: '01',
    title: 'Download and extract the zip',
    body: 'Click Download Extension to save pinggram-instagram-alerts-extension.zip. Unzip it into a permanent folder (for example, inside Documents) so Chrome can keep reading it.',
  },
  {
    num: '02',
    title: 'Open your browser extensions page',
    body: 'Open a new tab and navigate to chrome://extensions. Chrome blocks direct web links to internal settings pages, so paste it into the address bar.',
    copyValue: 'chrome://extensions',
  },
  {
    num: '03',
    title: 'Turn on Developer mode',
    body: 'Enable the Developer mode switch in the top-right corner of the Extensions page. This reveals the Load unpacked button for local Manifest V3 extensions.',
  },
  {
    num: '04',
    title: 'Load unpacked and keep Instagram open',
    body: 'Click Load unpacked, select the extracted folder, and pin Pinggram from the puzzle-piece toolbar icon. Open instagram.com in a tab (or pinned tab) to hear every incoming DM notification.',
  },
];

const PERMISSIONS = [
  {
    scope: 'storage',
    purpose:
      'Saves your chosen tone, volume, dark mode preference, and optional uploaded audio clip locally in Chrome.',
  },
  {
    scope: 'offscreen',
    purpose:
      'Opens a lightweight hidden document (offscreen.html) so alert tones play reliably for every message even when Instagram is in a background tab.',
  },
  {
    scope: 'https://www.instagram.com/*',
    purpose:
      'Allows content.js to detect unread badge counts, blue unread dots, new conversation previews, and incoming chat rows across all Instagram conversations.',
  },
];

export function InstallGuide({ onDownload, isDownloading }: InstallGuideProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* Clipboard unavailable. */
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs text-ink-muted">Chrome · Brave · Edge · Arc · Opera</p>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Install Pinggram in under a minute
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
            Pinggram loads directly as an unpacked Manifest V3 extension. Your current tone, theme,
            and any uploaded audio clip are pre-loaded into the archive.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownload}
          disabled={isDownloading}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60 sm:self-auto whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          {isDownloading ? 'Packaging...' : 'Download Extension'}
        </button>
      </div>

      <ol className="grid grid-cols-1 gap-x-10 gap-y-8 border-t border-line pt-8 md:grid-cols-2">
        {STEPS.map((step) => (
          <li key={step.num} className="space-y-2">
            <div className="font-mono text-xs font-semibold text-accent tabular-nums">
              {step.num}.
            </div>
            <h2 className="font-display text-lg font-semibold text-ink">{step.title}</h2>
            <p className="text-sm leading-relaxed text-ink-muted">{step.body}</p>
            {step.copyValue && (
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyUrl(step.copyValue!)}
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 font-mono text-xs text-ink transition-colors hover:bg-surface-muted whitespace-nowrap"
                >
                  <span>{step.copyValue}</span>
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-accent" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-ink-muted" />
                  )}
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Permissions and privacy</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Pinggram does not read your password, send network requests, or transmit message
            contents. Everything runs locally inside your browser.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[520px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-canvas text-xs font-medium text-ink-muted">
                <th className="w-64 px-5 py-3 font-medium">Permission</th>
                <th className="px-5 py-3 font-medium">Why it is required</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {PERMISSIONS.map((perm) => (
                <tr key={perm.scope}>
                  <td className="px-5 py-3.5 align-top font-mono text-xs font-medium text-ink">
                    {perm.scope}
                  </td>
                  <td className="px-5 py-3.5 text-sm text-ink-muted">{perm.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="max-w-3xl space-y-2 border-t border-line pt-6 text-sm text-ink-muted">
        <h2 className="font-display text-base font-semibold text-ink">
          If Chrome says “Manifest file is missing or unreadable”
        </h2>
        <p>
          Make sure you extract the <span className="font-mono text-xs text-ink">.zip</span> first
          (Chrome cannot load a zip file directly), then select the folder that directly contains{' '}
          <span className="font-mono text-xs text-ink">manifest.json</span>,{' '}
          <span className="font-mono text-xs text-ink">background.js</span>,{' '}
          <span className="font-mono text-xs text-ink">content.js</span>,{' '}
          <span className="font-mono text-xs text-ink">popup.html</span>, and{' '}
          <span className="font-mono text-xs text-ink">icons/</span>.
        </p>
      </section>

      <section className="max-w-3xl space-y-2 border-t border-line pt-6 text-sm text-ink-muted">
        <h2 className="font-display text-base font-semibold text-ink">Multi-chat reliability</h2>
        <p>
          Right-click your Instagram tab and choose <span className="font-semibold text-ink">Pin</span>{' '}
          so it stays running quietly in the background. Every new message notification across any
          chat triggers a ping immediately with no cooldown blocking back-to-back conversations.
        </p>
      </section>
    </div>
  );
}
