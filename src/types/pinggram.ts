export type ToneMode = 'preset' | 'custom' | 'upload';

export type WaveformType = 'sine' | 'triangle' | 'square' | 'sawtooth';

export type IntervalSemitones = null | 0 | 3 | 4 | 5 | 7 | 12;

export interface PresetNote {
  freq: number;
  start: number; // seconds
  duration: number; // seconds
  wave: WaveformType;
  gain: number; // 0..1 relative
  overtoneRatio?: number;
  overtoneGain?: number;
  cutoff?: number; // Hz
}

export interface TonePreset {
  id: string;
  name: string;
  character: string;
  durationMs: number;
  notes: PresetNote[];
}

export interface CustomSynthConfig {
  waveform: WaveformType;
  frequency: number; // Hz (220..1400)
  interval: IntervalSemitones; // semitones for second note, null = single note
  decayMs: number; // 80..900
  repeats: 1 | 2 | 3;
  brightness: number; // lowpass cutoff Hz (600..8000)
}

export interface SavedCustomTone {
  id: string;
  name: string;
  config: CustomSynthConfig;
}

export interface UploadedAudio {
  name: string;
  dataUrl: string;
  sizeBytes: number;
  durationSec: number;
  peaks: number[];
}

export interface PinggramSettings {
  enabled: boolean;
  darkMode: boolean;
  volume: number; // 0..100
  toneMode: ToneMode;
  presetId: string;
  customSynth: CustomSynthConfig;
  savedCustomTones: SavedCustomTone[];
  uploadedAudio: UploadedAudio | null;
}

export interface AlertLogEntry {
  id: string;
  timestamp: string;
  sender: string;
  handle: string;
  played: boolean;
  detail: string;
}

export interface SimMessage {
  id: string;
  from: 'them' | 'me';
  text: string;
  time: string;
}

export interface SimThread {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  initials: string;
  unread: number;
  messages: SimMessage[];
}

export type AppView = 'studio' | 'tone' | 'files' | 'install';

export interface ExtensionFile {
  path: string;
  language: 'json' | 'javascript' | 'html' | 'css' | 'text';
  summary: string;
  content: string;
}
