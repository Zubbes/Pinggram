import type {
  CustomSynthConfig,
  IntervalSemitones,
  PinggramSettings,
  TonePreset,
} from '../types/pinggram';

export const MAX_UPLOAD_BYTES = 1.5 * 1024 * 1024; // 1.5 MB for chrome.storage.local headroom

export const PRESET_TONES: TonePreset[] = [
  {
    id: 'glass-drop',
    name: 'Glass Drop',
    character: 'Crystalline rising fifth',
    durationMs: 320,
    notes: [
      { freq: 1046.5, start: 0, duration: 0.16, wave: 'sine', gain: 0.72, overtoneRatio: 2, overtoneGain: 0.16 },
      { freq: 1567.98, start: 0.085, duration: 0.24, wave: 'sine', gain: 0.65, overtoneRatio: 2, overtoneGain: 0.12 },
    ],
  },
  {
    id: 'marimba-pop',
    name: 'Marimba Pop',
    character: 'Warm wooden double tap',
    durationMs: 260,
    notes: [
      { freq: 659.25, start: 0, duration: 0.12, wave: 'triangle', gain: 0.85, overtoneRatio: 4, overtoneGain: 0.08, cutoff: 2600 },
      { freq: 987.77, start: 0.095, duration: 0.17, wave: 'triangle', gain: 0.78, overtoneRatio: 4, overtoneGain: 0.06, cutoff: 2800 },
    ],
  },
  {
    id: 'soft-bell',
    name: 'Soft Bell',
    character: 'Gentle resonant harmonic',
    durationMs: 520,
    notes: [
      { freq: 880, start: 0, duration: 0.52, wave: 'sine', gain: 0.68, overtoneRatio: 2.756, overtoneGain: 0.18 },
      { freq: 1760, start: 0.01, duration: 0.22, wave: 'sine', gain: 0.14 },
    ],
  },
  {
    id: 'double-tap',
    name: 'Double Tap',
    character: 'Crisp muted knock',
    durationMs: 200,
    notes: [
      { freq: 520, start: 0, duration: 0.065, wave: 'triangle', gain: 0.85, cutoff: 1400 },
      { freq: 680, start: 0.095, duration: 0.08, wave: 'triangle', gain: 0.75, cutoff: 1800 },
    ],
  },
  {
    id: 'analog-pluck',
    name: 'Analog Pluck',
    character: 'Warm plucked synth pair',
    durationMs: 340,
    notes: [
      { freq: 587.33, start: 0, duration: 0.17, wave: 'sawtooth', gain: 0.42, cutoff: 2100 },
      { freq: 880, start: 0.11, duration: 0.23, wave: 'sawtooth', gain: 0.36, cutoff: 2400 },
    ],
  },
  {
    id: 'horizon',
    name: 'Horizon',
    character: 'Airy three-note chord',
    durationMs: 560,
    notes: [
      { freq: 698.46, start: 0, duration: 0.36, wave: 'sine', gain: 0.45 },
      { freq: 880, start: 0.08, duration: 0.38, wave: 'sine', gain: 0.45 },
      { freq: 1046.5, start: 0.16, duration: 0.4, wave: 'sine', gain: 0.5 },
    ],
  },
  {
    id: 'minimal-ping',
    name: 'Minimal Ping',
    character: 'Short single pure tick',
    durationMs: 150,
    notes: [
      { freq: 1318.51, start: 0, duration: 0.15, wave: 'sine', gain: 0.75 },
    ],
  },
  {
    id: 'retro-crisp',
    name: 'Retro Crisp',
    character: 'Bright filtered two-step',
    durationMs: 270,
    notes: [
      { freq: 783.99, start: 0, duration: 0.085, wave: 'square', gain: 0.28, cutoff: 2600 },
      { freq: 1174.66, start: 0.095, duration: 0.16, wave: 'square', gain: 0.26, cutoff: 3000 },
    ],
  },
];

export const INTERVAL_OPTIONS: { value: IntervalSemitones; label: string }[] = [
  { value: null, label: 'Single' },
  { value: 0, label: 'Unison' },
  { value: 3, label: 'Min 3rd' },
  { value: 4, label: 'Maj 3rd' },
  { value: 5, label: '4th' },
  { value: 7, label: '5th' },
  { value: 12, label: 'Octave' },
];

export const DEFAULT_CUSTOM_SYNTH: CustomSynthConfig = {
  waveform: 'sine',
  frequency: 784,
  interval: 7,
  decayMs: 260,
  repeats: 1,
  brightness: 4200,
};

export const DEFAULT_SETTINGS: PinggramSettings = {
  enabled: true,
  darkMode: false,
  volume: 80,
  toneMode: 'preset',
  presetId: 'glass-drop',
  customSynth: DEFAULT_CUSTOM_SYNTH,
  savedCustomTones: [],
  uploadedAudio: null,
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function hzToNoteName(hz: number): string {
  const midi = Math.round(12 * Math.log2(hz / 440) + 69);
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function getActiveToneLabel(settings: PinggramSettings): string {
  if (settings.toneMode === 'upload' && settings.uploadedAudio) {
    return settings.uploadedAudio.name;
  }
  if (settings.toneMode === 'custom') {
    const matched = settings.savedCustomTones.find(
      (t) => JSON.stringify(t.config) === JSON.stringify(settings.customSynth)
    );
    return matched ? matched.name : `Custom (${hzToNoteName(settings.customSynth.frequency)})`;
  }
  const preset = PRESET_TONES.find((p) => p.id === settings.presetId);
  return preset ? preset.name : 'Glass Drop';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function shouldTriggerAlert(
  settings: PinggramSettings
): { allowed: boolean; reason: string } {
  if (!settings.enabled) {
    return { allowed: false, reason: 'Muted (alerts paused)' };
  }
  if (settings.volume <= 0) {
    return { allowed: false, reason: 'Volume set to 0%' };
  }
  return {
    allowed: true,
    reason: `Played ${getActiveToneLabel(settings)} at ${settings.volume}%`,
  };
}

let sharedCtx: AudioContext | null = null;
let sharedAnalyser: AnalyserNode | null = null;

function getAudioContext(): { ctx: AudioContext; analyser: AnalyserNode; master: GainNode } {
  if (!sharedCtx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedCtx = new AudioCtor();
    sharedAnalyser = sharedCtx.createAnalyser();
    sharedAnalyser.fftSize = 64;
    sharedAnalyser.smoothingTimeConstant = 0.72;
    sharedAnalyser.connect(sharedCtx.destination);
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume();
  }
  const master = sharedCtx.createGain();
  const compressor = sharedCtx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-10, sharedCtx.currentTime);
  compressor.ratio.setValueAtTime(4, sharedCtx.currentTime);
  master.connect(compressor);
  compressor.connect(sharedAnalyser!);
  return { ctx: sharedCtx, analyser: sharedAnalyser!, master };
}

export function getAnalyserNode(): AnalyserNode | null {
  return sharedAnalyser;
}

function scheduleTone(
  ctx: AudioContext,
  destination: AudioNode,
  opts: {
    freq: number;
    startTime: number;
    duration: number;
    wave: OscillatorType;
    gain: number;
    cutoff?: number;
    overtoneRatio?: number;
    overtoneGain?: number;
  }
) {
  const osc = ctx.createOscillator();
  osc.type = opts.wave;
  osc.frequency.setValueAtTime(opts.freq, opts.startTime);

  const env = ctx.createGain();
  const attack = Math.min(0.012, opts.duration * 0.15);
  env.gain.setValueAtTime(0.0001, opts.startTime);
  env.gain.linearRampToValueAtTime(Math.max(0.001, opts.gain), opts.startTime + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

  let tail: AudioNode = osc;
  if (opts.cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.cutoff, opts.startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(280, opts.cutoff * 0.45),
      opts.startTime + opts.duration
    );
    osc.connect(filter);
    tail = filter;
  }

  tail.connect(env);
  env.connect(destination);
  osc.start(opts.startTime);
  osc.stop(opts.startTime + opts.duration + 0.02);

  if (opts.overtoneRatio && opts.overtoneGain) {
    const overOsc = ctx.createOscillator();
    overOsc.type = 'sine';
    overOsc.frequency.setValueAtTime(opts.freq * opts.overtoneRatio, opts.startTime);
    const overEnv = ctx.createGain();
    overEnv.gain.setValueAtTime(0.0001, opts.startTime);
    overEnv.gain.linearRampToValueAtTime(opts.overtoneGain, opts.startTime + attack);
    overEnv.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration * 0.65);
    overOsc.connect(overEnv);
    overEnv.connect(destination);
    overOsc.start(opts.startTime);
    overOsc.stop(opts.startTime + opts.duration * 0.68);
  }
}

export async function playPresetById(presetId: string, volume = 80): Promise<number> {
  const preset = PRESET_TONES.find((p) => p.id === presetId) ?? PRESET_TONES[0];
  const { ctx, master } = getAudioContext();
  const vol = Math.max(0, Math.min(1, volume / 100));
  master.gain.setValueAtTime(vol * 0.85, ctx.currentTime);

  const now = ctx.currentTime + 0.01;
  let maxEnd = 0.2;
  for (const note of preset.notes) {
    scheduleTone(ctx, master, {
      freq: note.freq,
      startTime: now + note.start,
      duration: note.duration,
      wave: note.wave,
      gain: note.gain,
      cutoff: note.cutoff,
      overtoneRatio: note.overtoneRatio,
      overtoneGain: note.overtoneGain,
    });
    maxEnd = Math.max(maxEnd, note.start + note.duration);
  }
  return Math.round(maxEnd * 1000) + 120;
}

export async function playCustomSynth(config: CustomSynthConfig, volume = 80): Promise<number> {
  const { ctx, master } = getAudioContext();
  const vol = Math.max(0, Math.min(1, volume / 100));
  const waveComp = config.waveform === 'square' || config.waveform === 'sawtooth' ? 0.36 : 0.72;
  master.gain.setValueAtTime(vol * 0.85, ctx.currentTime);

  const now = ctx.currentTime + 0.01;
  const decaySec = Math.max(0.08, Math.min(0.95, config.decayMs / 1000));
  const pairGap = Math.min(0.14, decaySec * 0.48);
  const repeatStride = (config.interval !== null ? pairGap : 0) + decaySec + 0.12;
  let maxEnd = decaySec;

  for (let r = 0; r < config.repeats; r++) {
    const baseStart = now + r * repeatStride;
    scheduleTone(ctx, master, {
      freq: config.frequency,
      startTime: baseStart,
      duration: decaySec,
      wave: config.waveform,
      gain: waveComp,
      cutoff: config.brightness,
    });
    maxEnd = Math.max(maxEnd, r * repeatStride + decaySec);

    if (config.interval !== null) {
      const secondFreq = config.frequency * Math.pow(2, config.interval / 12);
      scheduleTone(ctx, master, {
        freq: secondFreq,
        startTime: baseStart + pairGap,
        duration: decaySec * 1.05,
        wave: config.waveform,
        gain: waveComp * 0.9,
        cutoff: config.brightness,
      });
      maxEnd = Math.max(maxEnd, r * repeatStride + pairGap + decaySec * 1.05);
    }
  }
  return Math.round(maxEnd * 1000) + 120;
}

export async function playUploadedDataUrl(dataUrl: string, volume = 80): Promise<number> {
  const { ctx, master } = getAudioContext();
  const vol = Math.max(0, Math.min(1, volume / 100));
  master.gain.setValueAtTime(vol, ctx.currentTime);

  const response = await fetch(dataUrl);
  const arrayBuffer = await response.arrayBuffer();
  const decoded = await ctx.decodeAudioData(arrayBuffer);
  const source = ctx.createBufferSource();
  source.buffer = decoded;
  source.connect(master);
  source.start(ctx.currentTime + 0.01);
  return Math.min(4000, Math.round(decoded.duration * 1000) + 120);
}

export async function playAlertSound(settings: PinggramSettings): Promise<number> {
  if (settings.volume <= 0) return 0;
  if (settings.toneMode === 'upload' && settings.uploadedAudio) {
    try {
      return await playUploadedDataUrl(settings.uploadedAudio.dataUrl, settings.volume);
    } catch {
      return playPresetById(settings.presetId, settings.volume);
    }
  }
  if (settings.toneMode === 'custom') {
    return playCustomSynth(settings.customSynth, settings.volume);
  }
  return playPresetById(settings.presetId, settings.volume);
}

export async function decodeAudioMetadata(
  file: File,
  barCount = 48
): Promise<{ dataUrl: string; durationSec: number; peaks: number[] }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read audio file'));
    reader.readAsDataURL(file);
  });

  const arrayBuffer = await file.arrayBuffer();
  const { ctx } = getAudioContext();
  const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  const channel = decoded.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / barCount));
  const peaks: number[] = [];
  let maxPeak = 0.01;
  for (let i = 0; i < barCount; i++) {
    let sum = 0;
    const start = i * blockSize;
    for (let j = 0; j < blockSize; j++) {
      const val = Math.abs(channel[start + j] || 0);
      if (val > sum) sum = val;
    }
    peaks.push(sum);
    if (sum > maxPeak) maxPeak = sum;
  }
  return {
    dataUrl,
    durationSec: decoded.duration,
    peaks: peaks.map((p) => Math.max(0.08, p / maxPeak)),
  };
}
