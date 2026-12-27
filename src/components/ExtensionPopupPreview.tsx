import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Moon,
  Play,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MAX_UPLOAD_BYTES,
  PRESET_TONES,
  decodeAudioMetadata,
  formatBytes,
  getActiveToneLabel,
  hzToNoteName,
} from '../lib/audioEngine';
import type { IntervalSemitones, PinggramSettings, WaveformType } from '../types/pinggram';
import { PinggramIcon } from './PinggramIcon';
import { WaveformVisualizer } from './WaveformVisualizer';

type PopupTab = 'presets' | 'custom' | 'upload';

interface ExtensionPopupPreviewProps {
  settings: PinggramSettings;
  unreadCount: number;
  isPlaying: boolean;
  onUpdate: (updater: (prev: PinggramSettings) => PinggramSettings) => void;
  onTestSound: (overrideSettings?: PinggramSettings) => void;
  onOpenToneStudio: () => void;
}

export function ExtensionPopupPreview({
  settings,
  unreadCount,
  isPlaying,
  onUpdate,
  onTestSound,
  onOpenToneStudio,
}: ExtensionPopupPreviewProps) {
  const [tab, setTab] = useState<PopupTab>('presets');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activeLabel = useMemo(() => getActiveToneLabel(settings), [settings]);

  const handleSelectPreset = (presetId: string) => {
    const next: PinggramSettings = { ...settings, toneMode: 'preset', presetId };
    onUpdate(() => next);
    onTestSound(next);
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(`File exceeds 1.5 MB (${formatBytes(file.size)}). Pick a shorter clip.`);
      return;
    }
    try {
      const meta = await decodeAudioMetadata(file);
      const next: PinggramSettings = {
        ...settings,
        toneMode: 'upload',
        uploadedAudio: {
          name: file.name,
          sizeBytes: file.size,
          dataUrl: meta.dataUrl,
          durationSec: meta.durationSec,
          peaks: meta.peaks,
        },
      };
      onUpdate(() => next);
      onTestSound(next);
    } catch {
      setUploadError('Could not decode this audio file. Try MP3, WAV, OGG, or M4A.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const badgeText = unreadCount > 0 ? (unreadCount > 99 ? '99+' : String(unreadCount)) : null;

  return (
    <div className="flex flex-col">
      <div className="mb-3 flex items-center justify-between text-xs text-ink-muted">
        <span className="font-medium text-ink">Extension popup preview</span>
        <span className="tabular-nums">356 px · Synced to download</span>
      </div>

      {/* Single-elevation Instagram-styled extension popup */}
      <div className="w-full overflow-hidden rounded-2xl border border-line bg-surface">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="relative shrink-0">
              <PinggramIcon size={32} />
              {badgeText && (
                <span
                  aria-label={`${badgeText} unread messages`}
                  className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF3040] px-1 font-mono text-[10px] font-medium text-white tabular-nums"
                >
                  {badgeText}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="font-display text-[15px] font-bold leading-tight tracking-tight text-ink">
                Pinggram
              </div>
              <div className="truncate text-[11.5px] text-ink-muted">
                {settings.enabled ? 'Alerts on' : 'Paused'} · {activeLabel}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUpdate((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
              aria-label={settings.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={settings.darkMode ? 'Light mode' : 'Dark mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:bg-surface-muted"
            >
              {settings.darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onTestSound()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-surface-muted px-3 text-xs font-semibold text-ink transition-colors hover:bg-line/70 whitespace-nowrap shrink-0"
            >
              <Play className="h-3 w-3 fill-current" />
              Test
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={settings.enabled}
              aria-label="Enable Instagram message alerts"
              onClick={() => onUpdate((prev) => ({ ...prev, enabled: !prev.enabled }))}
              className={`relative inline-flex h-6 w-10.5 shrink-0 items-center rounded-full transition-colors ${
                settings.enabled ? 'bg-accent' : 'bg-line-strong'
              }`}
            >
              <span
                className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.enabled ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Live waveform & volume bar */}
        <div className="border-b border-line bg-canvas px-4 py-3">
          <WaveformVisualizer settings={settings} isPlaying={isPlaying} height={34} barCount={36} />
          <div className="mt-2.5 flex items-center gap-3">
            {settings.volume === 0 ? (
              <VolumeX className="h-4 w-4 shrink-0 text-ink-subtle" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0 text-ink-muted" />
            )}
            <label htmlFor="popup-volume" className="sr-only">
              Alert volume
            </label>
            <input
              id="popup-volume"
              type="range"
              min={0}
              max={100}
              step={1}
              value={settings.volume}
              onChange={(e) => onUpdate((prev) => ({ ...prev, volume: Number(e.target.value) }))}
              className="pg-slider w-full"
            />
            <span className="w-9 text-right font-mono text-xs text-ink-muted tabular-nums">
              {settings.volume}%
            </span>
          </div>
        </div>

        {/* Instagram-style underline tabs (3 tabs, Rules removed) */}
        <div className="grid grid-cols-3 border-b border-line bg-surface" role="tablist" aria-label="Popup sections">
          {(
            [
              ['presets', 'Presets'],
              ['custom', 'Custom'],
              ['upload', 'Upload'],
            ] as const
          ).map(([key, label]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={`border-b-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-ink text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        <div className="h-[348px] overflow-y-auto px-3 py-2.5">
          {tab === 'presets' && (
            <div className="space-y-0.5">
              {PRESET_TONES.map((preset) => {
                const selected = settings.toneMode === 'preset' && settings.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors ${
                      selected ? 'bg-accent-soft' : 'hover:bg-surface-muted'
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <div className="text-sm font-semibold text-ink">{preset.name}</div>
                      <div className="truncate text-xs text-ink-muted">
                        {preset.character} · <span className="tabular-nums">{preset.durationMs} ms</span>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent whitespace-nowrap">
                      {selected ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Selected
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" />
                          Play
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'custom' && (
            <div className="space-y-3.5 px-2 py-1.5">
              <div>
                <div className="mb-1.5 text-xs font-medium text-ink">Waveform</div>
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-surface-muted p-1">
                  {(['sine', 'triangle', 'square', 'sawtooth'] as WaveformType[]).map((wave) => {
                    const active = settings.customSynth.waveform === wave;
                    return (
                      <button
                        key={wave}
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customSynth: { ...prev.customSynth, waveform: wave },
                          }))
                        }
                        className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                          active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {wave === 'sawtooth' ? 'Saw' : wave}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-ink">Pitch</span>
                  <span className="font-mono text-ink-muted tabular-nums">
                    {settings.customSynth.frequency} Hz · {hzToNoteName(settings.customSynth.frequency)}
                  </span>
                </div>
                <input
                  type="range"
                  min={220}
                  max={1400}
                  step={4}
                  value={settings.customSynth.frequency}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      customSynth: { ...prev.customSynth, frequency: Number(e.target.value) },
                    }))
                  }
                  className="pg-slider w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="popup-interval" className="mb-1 block text-xs font-medium text-ink">
                    Second note
                  </label>
                  <select
                    id="popup-interval"
                    value={settings.customSynth.interval === null ? 'none' : String(settings.customSynth.interval)}
                    onChange={(e) => {
                      const val: IntervalSemitones =
                        e.target.value === 'none' ? null : (Number(e.target.value) as IntervalSemitones);
                      onUpdate((prev) => ({
                        ...prev,
                        customSynth: { ...prev.customSynth, interval: val },
                      }));
                    }}
                    className="w-full rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink"
                  >
                    <option value="none">Single note</option>
                    <option value="0">Unison</option>
                    <option value="3">Minor 3rd</option>
                    <option value="4">Major 3rd</option>
                    <option value="5">Perfect 4th</option>
                    <option value="7">Perfect 5th</option>
                    <option value="12">Octave</option>
                  </select>
                </div>

                <div>
                  <div className="mb-1 text-xs font-medium text-ink">Repeats</div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-muted p-0.5">
                    {([1, 2, 3] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customSynth: { ...prev.customSynth, repeats: r },
                          }))
                        }
                        className={`rounded-md py-1 text-xs font-medium tabular-nums transition-colors ${
                          settings.customSynth.repeats === r
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-ink">Decay</span>
                  <span className="font-mono text-ink-muted tabular-nums">
                    {settings.customSynth.decayMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={900}
                  step={10}
                  value={settings.customSynth.decayMs}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      customSynth: { ...prev.customSynth, decayMs: Number(e.target.value) },
                    }))
                  }
                  className="pg-slider w-full"
                />
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const next: PinggramSettings = { ...settings, toneMode: 'custom' };
                    onUpdate(() => next);
                    onTestSound(next);
                  }}
                  className="w-full rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
                >
                  Preview and use custom tone
                </button>
                <button
                  type="button"
                  onClick={onOpenToneStudio}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink whitespace-nowrap"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Open full tone designer
                </button>
              </div>
            </div>
          )}

          {tab === 'upload' && (
            <div className="space-y-4 px-2 py-2">
              <p className="text-xs leading-relaxed text-ink-muted">
                Upload an MP3, WAV, OGG, or M4A clip up to 1.5 MB. It is bundled directly into your
                downloaded extension and stays local to your browser.
              </p>

              <input
                ref={fileRef}
                id="popup-audio-upload"
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />
              <label
                htmlFor="popup-audio-upload"
                className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-canvas px-4 py-8 text-center transition-colors hover:border-accent hover:bg-accent-soft"
              >
                <Upload className="h-5 w-5 text-ink-muted" />
                <span className="text-sm font-semibold text-ink">
                  {settings.uploadedAudio ? 'Replace audio clip' : 'Choose audio file'}
                </span>
                <span className="text-xs text-ink-subtle">MP3, WAV, OGG, M4A · Max 1.5 MB</span>
              </label>

              {uploadError && (
                <p role="alert" className="text-xs font-medium text-[#FF3040]">
                  {uploadError}
                </p>
              )}

              {settings.uploadedAudio && (
                <div className="border-t border-line pt-3">
                  <div className="truncate text-sm font-semibold text-ink">
                    {settings.uploadedAudio.name}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-muted tabular-nums">
                    {formatBytes(settings.uploadedAudio.sizeBytes)} ·{' '}
                    {settings.uploadedAudio.durationSec.toFixed(1)}s
                    {settings.toneMode === 'upload' ? ' · Active tone' : ''}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next: PinggramSettings = { ...settings, toneMode: 'upload' };
                        onUpdate(() => next);
                        onTestSound(next);
                      }}
                      className="flex-1 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap"
                    >
                      Play and use clip
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          uploadedAudio: null,
                          toneMode: prev.toneMode === 'upload' ? 'preset' : prev.toneMode,
                        }))
                      }
                      aria-label="Remove uploaded clip"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
