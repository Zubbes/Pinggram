import { useRef, useState } from 'react';
import { Check, Play, RotateCcw, Trash2, Upload } from 'lucide-react';
import {
  DEFAULT_CUSTOM_SYNTH,
  INTERVAL_OPTIONS,
  MAX_UPLOAD_BYTES,
  decodeAudioMetadata,
  formatBytes,
  hzToNoteName,
} from '../lib/audioEngine';
import type { PinggramSettings, SavedCustomTone, WaveformType } from '../types/pinggram';
import { WaveformVisualizer } from './WaveformVisualizer';

interface ToneDesignerProps {
  settings: PinggramSettings;
  isPlaying: boolean;
  onUpdate: (updater: (prev: PinggramSettings) => PinggramSettings) => void;
  onTestSound: (overrideSettings?: PinggramSettings) => void;
}

const QUICK_NOTES = [
  { label: 'C5', hz: 523 },
  { label: 'D5', hz: 587 },
  { label: 'E5', hz: 659 },
  { label: 'G5', hz: 784 },
  { label: 'A5', hz: 880 },
  { label: 'C6', hz: 1047 },
];

export function ToneDesigner({
  settings,
  isPlaying,
  onUpdate,
  onTestSound,
}: ToneDesignerProps) {
  const [mode, setMode] = useState<'synth' | 'upload'>(
    settings.toneMode === 'upload' ? 'upload' : 'synth'
  );
  const [saveName, setSaveName] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const synth = settings.customSynth;
  const intervalLabel =
    INTERVAL_OPTIONS.find((opt) => opt.value === synth.interval)?.label ?? 'Single';

  const previewSettings: PinggramSettings =
    mode === 'upload' && settings.uploadedAudio
      ? { ...settings, toneMode: 'upload' }
      : { ...settings, toneMode: 'custom' };

  const updateSynth = (patch: Partial<PinggramSettings['customSynth']>) => {
    onUpdate((prev) => ({
      ...prev,
      toneMode: 'custom',
      customSynth: { ...prev.customSynth, ...patch },
    }));
  };

  const handleSaveTone = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = saveName.trim();
    if (!trimmed) return;
    const entry: SavedCustomTone = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      config: { ...synth },
    };
    onUpdate((prev) => ({
      ...prev,
      toneMode: 'custom',
      savedCustomTones: [entry, ...prev.savedCustomTones.slice(0, 11)],
    }));
    setSaveName('');
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(`File is ${formatBytes(file.size)}. Maximum supported size is 1.5 MB.`);
      return;
    }
    try {
      const meta = await decodeAudioMetadata(file, 64);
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
      setMode('upload');
      onTestSound(next);
    } catch {
      setUploadError('Unsupported audio format. Please choose an MP3, WAV, OGG, or M4A file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Custom tone designer
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
            Synthesize your own notification chime with Web Audio or attach a short audio file.
            Changes are automatically embedded in your downloaded Pinggram extension.
          </p>
        </div>

        <div className="inline-flex self-start rounded-lg bg-surface-muted p-1 sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('synth')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'synth' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Tone synthesizer
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'upload' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Upload audio file
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-6 py-4 text-xs text-ink-muted">
              <span className="font-semibold text-ink">
                {mode === 'synth'
                  ? 'Synthesizer output'
                  : settings.uploadedAudio
                  ? settings.uploadedAudio.name
                  : 'No audio clip loaded'}
              </span>
              <span className="font-mono tabular-nums">
                {mode === 'synth'
                  ? `${synth.frequency} Hz (${hzToNoteName(synth.frequency)}) · ${intervalLabel} · ${synth.decayMs} ms`
                  : settings.uploadedAudio
                  ? `${settings.uploadedAudio.durationSec.toFixed(2)}s · ${formatBytes(
                      settings.uploadedAudio.sizeBytes
                    )}`
                  : 'Up to 1.5 MB'}
              </span>
            </div>

            <div className="bg-canvas px-6 py-10">
              <WaveformVisualizer
                settings={previewSettings}
                isPlaying={isPlaying}
                height={144}
                barCount={56}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-4">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={mode === 'upload' && !settings.uploadedAudio}
                  onClick={() => onTestSound(previewSettings)}
                  className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Play preview
                </button>

                {mode === 'synth' && settings.toneMode !== 'custom' && (
                  <button
                    type="button"
                    onClick={() => {
                      const next: PinggramSettings = { ...settings, toneMode: 'custom' };
                      onUpdate(() => next);
                      onTestSound(next);
                    }}
                    className="rounded-lg bg-surface-muted px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-line/70 whitespace-nowrap shrink-0"
                  >
                    Set as active alert
                  </button>
                )}

                {((mode === 'synth' && settings.toneMode === 'custom') ||
                  (mode === 'upload' && settings.toneMode === 'upload')) && (
                  <span className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-ink">
                    <Check className="h-3.5 w-3.5 text-accent" />
                    Active alert tone
                  </span>
                )}
              </div>

              {mode === 'synth' && (
                <button
                  type="button"
                  onClick={() => updateSynth(DEFAULT_CUSTOM_SYNTH)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset parameters
                </button>
              )}
            </div>
          </div>

          {mode === 'synth' && (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-lg font-semibold text-ink">Saved custom tones</h2>
                <span className="text-xs text-ink-muted tabular-nums">
                  {settings.savedCustomTones.length} saved locally
                </span>
              </div>

              <form onSubmit={handleSaveTone} className="flex gap-2.5">
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  maxLength={32}
                  placeholder="Name this tone (e.g. Late Night Ping)"
                  className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-surface-muted px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-line/70 whitespace-nowrap shrink-0"
                >
                  Save tone
                </button>
              </form>

              {settings.savedCustomTones.length === 0 ? (
                <p className="text-sm text-ink-subtle">
                  Dial in a pitch and decay you like, then save it here for quick switching.
                </p>
              ) : (
                <ul className="divide-y divide-line border-t border-b border-line">
                  {settings.savedCustomTones.map((tone) => {
                    const isCurrent =
                      settings.toneMode === 'custom' &&
                      JSON.stringify(settings.customSynth) === JSON.stringify(tone.config);
                    return (
                      <li key={tone.id} className="flex items-center justify-between gap-3 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            const next: PinggramSettings = {
                              ...settings,
                              toneMode: 'custom',
                              customSynth: { ...tone.config },
                            };
                            onUpdate(() => next);
                            onTestSound(next);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-sm font-semibold text-ink">{tone.name}</div>
                          <div className="mt-0.5 text-xs text-ink-muted tabular-nums">
                            {tone.config.waveform} · {tone.config.frequency} Hz (
                            {hzToNoteName(tone.config.frequency)}) · {tone.config.decayMs} ms
                            {isCurrent ? ' · Active' : ''}
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${tone.name}`}
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              savedCustomTones: prev.savedCustomTones.filter((t) => t.id !== tone.id),
                            }))
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface p-6 lg:col-span-5">
          {mode === 'synth' ? (
            <div className="space-y-6">
              <div>
                <div className="mb-2 text-xs font-medium text-ink">Oscillator waveform</div>
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-surface-muted p-1">
                  {(['sine', 'triangle', 'square', 'sawtooth'] as WaveformType[]).map((wave) => (
                    <button
                      key={wave}
                      type="button"
                      onClick={() => updateSynth({ waveform: wave })}
                      className={`rounded-md py-2 text-xs font-medium capitalize transition-colors ${
                        synth.waveform === wave
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {wave === 'sawtooth' ? 'Saw' : wave}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-ink">Base pitch</span>
                  <span className="font-mono text-ink-muted tabular-nums">
                    {synth.frequency} Hz · {hzToNoteName(synth.frequency)}
                  </span>
                </div>
                <input
                  type="range"
                  min={220}
                  max={1400}
                  step={4}
                  value={synth.frequency}
                  onChange={(e) => updateSynth({ frequency: Number(e.target.value) })}
                  className="pg-slider w-full"
                />
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {QUICK_NOTES.map((note) => (
                    <button
                      key={note.label}
                      type="button"
                      onClick={() => {
                        const next: PinggramSettings = {
                          ...settings,
                          toneMode: 'custom',
                          customSynth: { ...synth, frequency: note.hz },
                        };
                        onUpdate(() => next);
                        onTestSound(next);
                      }}
                      className="rounded-md border border-line bg-canvas px-2.5 py-1 font-mono text-[11px] text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
                    >
                      {note.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-ink">Second note interval</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {INTERVAL_OPTIONS.map((opt) => {
                    const active = synth.interval === opt.value;
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        onClick={() => updateSynth({ interval: opt.value })}
                        className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-surface text-ink-muted hover:bg-canvas hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-ink">Note decay</span>
                  <span className="font-mono text-ink-muted tabular-nums">{synth.decayMs} ms</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={900}
                  step={10}
                  value={synth.decayMs}
                  onChange={(e) => updateSynth({ decayMs: Number(e.target.value) })}
                  className="pg-slider w-full"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-ink">Brightness (low-pass filter)</span>
                  <span className="font-mono text-ink-muted tabular-nums">
                    {synth.brightness} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={600}
                  max={8000}
                  step={100}
                  value={synth.brightness}
                  onChange={(e) => updateSynth({ brightness: Number(e.target.value) })}
                  className="pg-slider w-full"
                />
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-ink">Chime repeats</div>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-muted p-1">
                  {([1, 2, 3] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => updateSynth({ repeats: r })}
                      className={`rounded-md py-1.5 text-xs font-medium tabular-nums transition-colors ${
                        synth.repeats === r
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
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">Upload an audio clip</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Use any short sound effect, voice drop, or notification chime. Files stay strictly
                  on your device and are packed inside the downloaded extension as{' '}
                  <span className="font-mono text-xs text-ink">custom-tone.json</span>.
                </p>
              </div>

              <input
                ref={fileRef}
                id="studio-audio-upload"
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(e) => void handleFile(e.target.files?.[0])}
              />
              <label
                htmlFor="studio-audio-upload"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void handleFile(e.dataTransfer.files?.[0]);
                }}
                className={`flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed px-6 py-12 text-center transition-colors ${
                  isDragging
                    ? 'border-accent bg-accent-soft'
                    : 'border-line-strong bg-canvas hover:border-accent hover:bg-accent-soft'
                }`}
              >
                <Upload className="h-6 w-6 text-ink-muted" />
                <span className="text-sm font-semibold text-ink">
                  Drop an audio file here, or click to browse
                </span>
                <span className="text-xs text-ink-subtle">MP3, WAV, OGG, M4A · Maximum 1.5 MB</span>
              </label>

              {uploadError && (
                <p role="alert" className="text-xs font-medium text-[#FF3040]">
                  {uploadError}
                </p>
              )}

              {settings.uploadedAudio && (
                <div className="flex items-center justify-between border-t border-line pt-4">
                  <div className="min-w-0 pr-3">
                    <div className="truncate text-sm font-semibold text-ink">
                      {settings.uploadedAudio.name}
                    </div>
                    <div className="text-xs text-ink-muted tabular-nums">
                      {formatBytes(settings.uploadedAudio.sizeBytes)} ·{' '}
                      {settings.uploadedAudio.durationSec.toFixed(2)}s
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        uploadedAudio: null,
                        toneMode: prev.toneMode === 'upload' ? 'preset' : prev.toneMode,
                      }))
                    }
                    className="rounded-lg bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-line/70 whitespace-nowrap shrink-0"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
