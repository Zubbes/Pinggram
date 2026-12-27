import { useEffect, useRef } from 'react';
import { getAnalyserNode } from '../lib/audioEngine';
import type { PinggramSettings } from '../types/pinggram';

interface WaveformVisualizerProps {
  settings: PinggramSettings;
  isPlaying: boolean;
  height?: number;
  barCount?: number;
  className?: string;
}

function computeIdleProfile(settings: PinggramSettings, barCount: number): number[] {
  if (settings.toneMode === 'upload' && settings.uploadedAudio?.peaks?.length) {
    const src = settings.uploadedAudio.peaks;
    return Array.from({ length: barCount }, (_, i) => {
      const idx = Math.min(src.length - 1, Math.floor((i / barCount) * src.length));
      return Math.max(0.08, src[idx] * 0.85);
    });
  }

  const bars: number[] = [];
  const repeats = settings.toneMode === 'custom' ? settings.customSynth.repeats : 1;
  const hasSecond =
    settings.toneMode === 'custom'
      ? settings.customSynth.interval !== null
      : settings.presetId !== 'minimal-ping' && settings.presetId !== 'soft-bell';
  const decayFactor =
    settings.toneMode === 'custom' ? Math.max(0.25, settings.customSynth.decayMs / 900) : 0.45;

  for (let i = 0; i < barCount; i++) {
    const t = i / (barCount - 1);
    let val = 0.06;
    for (let r = 0; r < repeats; r++) {
      const offset = r / repeats;
      const localT = (t - offset) * repeats;
      if (localT >= 0 && localT <= 1) {
        const p1 = Math.exp(-localT / (0.16 + decayFactor * 0.28)) * Math.min(1, localT * 18);
        val = Math.max(val, p1 * 0.72);
        if (hasSecond) {
          const secondStart = 0.24;
          if (localT >= secondStart) {
            const lt2 = localT - secondStart;
            const p2 = Math.exp(-lt2 / (0.18 + decayFactor * 0.32)) * Math.min(1, lt2 * 18);
            val = Math.max(val, p2 * 0.64);
          }
        }
      }
    }
    bars.push(Math.max(0.07, Math.min(0.92, val)));
  }
  return bars;
}

export function WaveformVisualizer({
  settings,
  isPlaying,
  height = 56,
  barCount = 40,
  className = '',
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || 320;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const idleProfile = computeIdleProfile(settings, barCount);
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const freqData = new Uint8Array(32);
    const idleColor = settings.darkMode ? '#454545' : '#C7C7C7';

    const draw = (levels: number[], active: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const gap = Math.max(2, Math.floor((width / barCount) * 0.36));
      const barW = Math.max(2, (width - gap * (barCount - 1)) / barCount);
      const centerY = height / 2;

      for (let i = 0; i < barCount; i++) {
        const amp = Math.max(0.06, Math.min(1, levels[i] ?? 0.08));
        const barH = Math.max(3, amp * (height - 8));
        const x = i * (barW + gap);
        const y = centerY - barH / 2;

        ctx.fillStyle = active ? '#0095F6' : idleColor;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, Math.min(3, barW / 2));
        ctx.fill();
      }
    };

    if (!isPlaying || prefersReduced) {
      draw(idleProfile, isPlaying);
      return;
    }

    const tick = () => {
      const analyser = getAnalyserNode();
      if (analyser) {
        analyser.getByteFrequencyData(freqData);
        const levels = Array.from({ length: barCount }, (_, i) => {
          const bin = Math.min(freqData.length - 1, Math.floor((i / barCount) * 20));
          const live = freqData[bin] / 255;
          const mirror = idleProfile[i] * 0.35;
          return Math.max(mirror, live * 1.15);
        });
        draw(levels, true);
      } else {
        draw(idleProfile, true);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [settings, isPlaying, height, barCount]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height }}
      className={`block w-full ${className}`}
      aria-hidden="true"
    />
  );
}
