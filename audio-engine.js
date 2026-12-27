/* Zero-dependency Web Audio synthesizer and custom file player. */
(function (root) {
  'use strict';

  var PRESETS = [
  {
    "id": "glass-drop",
    "name": "Glass Drop",
    "character": "Crystalline rising fifth",
    "durationMs": 320,
    "notes": [
      {
        "freq": 1046.5,
        "start": 0,
        "duration": 0.16,
        "wave": "sine",
        "gain": 0.72,
        "overtoneRatio": 2,
        "overtoneGain": 0.16
      },
      {
        "freq": 1567.98,
        "start": 0.085,
        "duration": 0.24,
        "wave": "sine",
        "gain": 0.65,
        "overtoneRatio": 2,
        "overtoneGain": 0.12
      }
    ]
  },
  {
    "id": "marimba-pop",
    "name": "Marimba Pop",
    "character": "Warm wooden double tap",
    "durationMs": 260,
    "notes": [
      {
        "freq": 659.25,
        "start": 0,
        "duration": 0.12,
        "wave": "triangle",
        "gain": 0.85,
        "overtoneRatio": 4,
        "overtoneGain": 0.08,
        "cutoff": 2600
      },
      {
        "freq": 987.77,
        "start": 0.095,
        "duration": 0.17,
        "wave": "triangle",
        "gain": 0.78,
        "overtoneRatio": 4,
        "overtoneGain": 0.06,
        "cutoff": 2800
      }
    ]
  },
  {
    "id": "soft-bell",
    "name": "Soft Bell",
    "character": "Gentle resonant harmonic",
    "durationMs": 520,
    "notes": [
      {
        "freq": 880,
        "start": 0,
        "duration": 0.52,
        "wave": "sine",
        "gain": 0.68,
        "overtoneRatio": 2.756,
        "overtoneGain": 0.18
      },
      {
        "freq": 1760,
        "start": 0.01,
        "duration": 0.22,
        "wave": "sine",
        "gain": 0.14
      }
    ]
  },
  {
    "id": "double-tap",
    "name": "Double Tap",
    "character": "Crisp muted knock",
    "durationMs": 200,
    "notes": [
      {
        "freq": 520,
        "start": 0,
        "duration": 0.065,
        "wave": "triangle",
        "gain": 0.85,
        "cutoff": 1400
      },
      {
        "freq": 680,
        "start": 0.095,
        "duration": 0.08,
        "wave": "triangle",
        "gain": 0.75,
        "cutoff": 1800
      }
    ]
  },
  {
    "id": "analog-pluck",
    "name": "Analog Pluck",
    "character": "Warm plucked synth pair",
    "durationMs": 340,
    "notes": [
      {
        "freq": 587.33,
        "start": 0,
        "duration": 0.17,
        "wave": "sawtooth",
        "gain": 0.42,
        "cutoff": 2100
      },
      {
        "freq": 880,
        "start": 0.11,
        "duration": 0.23,
        "wave": "sawtooth",
        "gain": 0.36,
        "cutoff": 2400
      }
    ]
  },
  {
    "id": "horizon",
    "name": "Horizon",
    "character": "Airy three-note chord",
    "durationMs": 560,
    "notes": [
      {
        "freq": 698.46,
        "start": 0,
        "duration": 0.36,
        "wave": "sine",
        "gain": 0.45
      },
      {
        "freq": 880,
        "start": 0.08,
        "duration": 0.38,
        "wave": "sine",
        "gain": 0.45
      },
      {
        "freq": 1046.5,
        "start": 0.16,
        "duration": 0.4,
        "wave": "sine",
        "gain": 0.5
      }
    ]
  },
  {
    "id": "minimal-ping",
    "name": "Minimal Ping",
    "character": "Short single pure tick",
    "durationMs": 150,
    "notes": [
      {
        "freq": 1318.51,
        "start": 0,
        "duration": 0.15,
        "wave": "sine",
        "gain": 0.75
      }
    ]
  },
  {
    "id": "retro-crisp",
    "name": "Retro Crisp",
    "character": "Bright filtered two-step",
    "durationMs": 270,
    "notes": [
      {
        "freq": 783.99,
        "start": 0,
        "duration": 0.085,
        "wave": "square",
        "gain": 0.28,
        "cutoff": 2600
      },
      {
        "freq": 1174.66,
        "start": 0.095,
        "duration": 0.16,
        "wave": "square",
        "gain": 0.26,
        "cutoff": 3000
      }
    ]
  }
];

  var audioCtx = null;

  function getContext() {
    if (!audioCtx) {
      var Ctor = root.AudioContext || root.webkitAudioContext;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    var master = audioCtx.createGain();
    var compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-10, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(4, audioCtx.currentTime);
    master.connect(compressor);
    compressor.connect(audioCtx.destination);
    return { ctx: audioCtx, master: master };
  }

  function scheduleTone(ctx, dest, opts) {
    var osc = ctx.createOscillator();
    osc.type = opts.wave || 'sine';
    osc.frequency.setValueAtTime(opts.freq, opts.startTime);

    var env = ctx.createGain();
    var attack = Math.min(0.012, opts.duration * 0.15);
    env.gain.setValueAtTime(0.0001, opts.startTime);
    env.gain.linearRampToValueAtTime(Math.max(0.001, opts.gain), opts.startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

    var tail = osc;
    if (opts.cutoff) {
      var filter = ctx.createBiquadFilter();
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
    env.connect(dest);
    osc.start(opts.startTime);
    osc.stop(opts.startTime + opts.duration + 0.02);

    if (opts.overtoneRatio && opts.overtoneGain) {
      var over = ctx.createOscillator();
      over.type = 'sine';
      over.frequency.setValueAtTime(opts.freq * opts.overtoneRatio, opts.startTime);
      var overEnv = ctx.createGain();
      overEnv.gain.setValueAtTime(0.0001, opts.startTime);
      overEnv.gain.linearRampToValueAtTime(opts.overtoneGain, opts.startTime + attack);
      overEnv.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration * 0.65);
      over.connect(overEnv);
      overEnv.connect(dest);
      over.start(opts.startTime);
      over.stop(opts.startTime + opts.duration * 0.68);
    }
  }

  function playPreset(presetId, volume) {
    var preset = PRESETS.find(function (p) { return p.id === presetId; }) || PRESETS[0];
    var pair = getContext();
    var vol = Math.max(0, Math.min(1, (volume != null ? volume : 80) / 100));
    pair.master.gain.setValueAtTime(vol * 0.85, pair.ctx.currentTime);
    var now = pair.ctx.currentTime + 0.01;
    preset.notes.forEach(function (note) {
      scheduleTone(pair.ctx, pair.master, {
        freq: note.freq,
        startTime: now + note.start,
        duration: note.duration,
        wave: note.wave,
        gain: note.gain,
        cutoff: note.cutoff,
        overtoneRatio: note.overtoneRatio,
        overtoneGain: note.overtoneGain
      });
    });
  }

  function playCustom(config, volume) {
    var pair = getContext();
    var vol = Math.max(0, Math.min(1, (volume != null ? volume : 80) / 100));
    var wave = config.waveform || 'sine';
    var comp = (wave === 'square' || wave === 'sawtooth') ? 0.36 : 0.72;
    pair.master.gain.setValueAtTime(vol * 0.85, pair.ctx.currentTime);

    var now = pair.ctx.currentTime + 0.01;
    var decay = Math.max(0.08, Math.min(0.95, (config.decayMs || 260) / 1000));
    var gap = Math.min(0.14, decay * 0.48);
    var hasSecond = config.interval !== null && config.interval !== undefined;
    var stride = (hasSecond ? gap : 0) + decay + 0.12;
    var repeats = Math.max(1, Math.min(3, config.repeats || 1));

    for (var r = 0; r < repeats; r++) {
      var start = now + r * stride;
      scheduleTone(pair.ctx, pair.master, {
        freq: config.frequency || 784,
        startTime: start,
        duration: decay,
        wave: wave,
        gain: comp,
        cutoff: config.brightness || 4200
      });
      if (hasSecond) {
        var secondFreq = (config.frequency || 784) * Math.pow(2, config.interval / 12);
        scheduleTone(pair.ctx, pair.master, {
          freq: secondFreq,
          startTime: start + gap,
          duration: decay * 1.05,
          wave: wave,
          gain: comp * 0.9,
          cutoff: config.brightness || 4200
        });
      }
    }
  }

  async function playDataUrl(dataUrl, volume) {
    var pair = getContext();
    var vol = Math.max(0, Math.min(1, (volume != null ? volume : 80) / 100));
    pair.master.gain.setValueAtTime(vol, pair.ctx.currentTime);
    var res = await fetch(dataUrl);
    var buf = await res.arrayBuffer();
    var decoded = await pair.ctx.decodeAudioData(buf);
    var src = pair.ctx.createBufferSource();
    src.buffer = decoded;
    src.connect(pair.master);
    src.start(pair.ctx.currentTime + 0.01);
  }

  async function playAlert(settings) {
    if (!settings || settings.volume <= 0) return;
    if (settings.toneMode === 'upload' && settings.uploadedAudio && settings.uploadedAudio.dataUrl) {
      try {
        await playDataUrl(settings.uploadedAudio.dataUrl, settings.volume);
        return;
      } catch (_err) {
        /* Fallback to selected preset if decoding fails. */
      }
    }
    if (settings.toneMode === 'custom' && settings.customSynth) {
      playCustom(settings.customSynth, settings.volume);
      return;
    }
    playPreset(settings.presetId || 'glass-drop', settings.volume);
  }

  root.PinggramAudio = {
    PRESETS: PRESETS,
    playPreset: playPreset,
    playCustom: playCustom,
    playDataUrl: playDataUrl,
    playAlert: playAlert
  };
})(globalThis);
