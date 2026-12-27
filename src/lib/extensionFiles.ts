import { PRESET_TONES } from './audioEngine';
import type { ExtensionFile, PinggramSettings } from '../types/pinggram';

export function buildExtensionFiles(settings: PinggramSettings): ExtensionFile[] {
  const hasUploaded = Boolean(settings.uploadedAudio);

  const sanitizedDefaults = {
    enabled: settings.enabled,
    darkMode: settings.darkMode,
    volume: settings.volume,
    toneMode: hasUploaded || settings.toneMode !== 'upload' ? settings.toneMode : 'preset',
    presetId: settings.presetId,
    customSynth: settings.customSynth,
    uploadedAudio: null,
    bundledAudioFile: hasUploaded ? 'custom-tone.json' : null,
  };

  const manifestJson = JSON.stringify(
    {
      manifest_version: 3,
      name: 'Pinggram — Instagram Message Alerts',
      short_name: 'Pinggram',
      version: '1.1.0',
      description:
        'Plays a customizable sound alert for every new direct message notification on Instagram.',
      permissions: ['storage', 'offscreen'],
      host_permissions: ['https://www.instagram.com/*'],
      action: {
        default_title: 'Pinggram — Instagram Alerts',
        default_popup: 'popup.html',
        default_icon: {
          '16': 'icons/icon16.png',
          '48': 'icons/icon48.png',
          '128': 'icons/icon128.png',
        },
      },
      icons: {
        '16': 'icons/icon16.png',
        '48': 'icons/icon48.png',
        '128': 'icons/icon128.png',
      },
      background: {
        service_worker: 'background.js',
      },
      content_scripts: [
        {
          matches: ['https://www.instagram.com/*'],
          js: ['content.js'],
          run_at: 'document_idle',
        },
      ],
    },
    null,
    2
  );

  const defaultsJs = `/* Pre-configured defaults exported from Pinggram Studio. */
globalThis.PINGGRAM_DEFAULTS = ${JSON.stringify(sanitizedDefaults, null, 2)};
`;

  const audioEngineJs = `/* Zero-dependency Web Audio synthesizer and custom file player. */
(function (root) {
  'use strict';

  var PRESETS = ${JSON.stringify(PRESET_TONES, null, 2)};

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
`;

  const offscreenHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Pinggram Audio Playback</title>
  </head>
  <body>
    <script src="audio-engine.js"></script>
    <script src="offscreen.js"></script>
  </body>
</html>
`;

  const offscreenJs = `/* Handles reliable background audio playback in Manifest V3. */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.target !== 'offscreen' || message.type !== 'PLAY_ALERT') {
    return false;
  }

  globalThis.PinggramAudio.playAlert(message.settings)
    .then(() => sendResponse({ ok: true }))
    .catch((err) => sendResponse({ ok: false, error: String(err) }));

  return true;
});
`;

  const backgroundJs = `/* Background service worker: plays a ping for every new Instagram message notification. */
importScripts('defaults.js');

const STORAGE_KEY = 'pinggramSettings';
let creatingOffscreen = null;
const recentEventKeys = new Map();

async function getSettings() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return Object.assign({}, globalThis.PINGGRAM_DEFAULTS, result[STORAGE_KEY] || {});
}

async function seedDefaults() {
  const existing = await chrome.storage.local.get(STORAGE_KEY);
  const merged = Object.assign({}, globalThis.PINGGRAM_DEFAULTS, existing[STORAGE_KEY] || {});

  if (!merged.uploadedAudio && merged.bundledAudioFile) {
    try {
      const res = await fetch(chrome.runtime.getURL(merged.bundledAudioFile));
      if (res.ok) {
        const audioData = await res.json();
        if (audioData && audioData.dataUrl) {
          merged.uploadedAudio = audioData;
        }
      }
    } catch (_err) {
      /* Bundled custom audio is optional. */
    }
  }

  await chrome.storage.local.set({ [STORAGE_KEY]: merged });
}

chrome.runtime.onInstalled.addListener(() => {
  void seedDefaults();
});

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL('offscreen.html');

  if (chrome.runtime.getContexts) {
    const existing = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [offscreenUrl],
    });
    if (existing.length > 0) return;
  } else {
    const matched = await clients.matchAll();
    for (const client of matched) {
      if (client.url === offscreenUrl) return;
    }
  }

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['AUDIO_PLAYBACK'],
    justification: 'Play customizable Instagram message alert tones for every new notification.',
  });

  try {
    await creatingOffscreen;
  } finally {
    creatingOffscreen = null;
  }
}

async function updateBadge(count) {
  if (!count || count <= 0) {
    await chrome.action.setBadgeText({ text: '' });
    return;
  }
  await chrome.action.setBadgeBackgroundColor({ color: '#FF3040' });
  await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
  await chrome.action.setBadgeText({ text: count > 99 ? '99+' : String(count) });
}

function isDuplicateEventKey(eventKey) {
  if (!eventKey) return false;
  const now = Date.now();
  // Clean expired keys
  for (const [k, ts] of recentEventKeys.entries()) {
    if (now - ts > 1600) recentEventKeys.delete(k);
  }
  const prev = recentEventKeys.get(eventKey);
  if (prev && now - prev < 1600) {
    return true;
  }
  recentEventKeys.set(eventKey, now);
  return false;
}

async function handleNewMessage(message) {
  const settings = await getSettings();

  if (typeof message.unreadCount === 'number') {
    await updateBadge(message.unreadCount);
  }

  if (!settings.enabled || settings.volume <= 0) return;

  // Dedupe only the exact same notification event (never block different chats or new messages).
  if (isDuplicateEventKey(message.eventKey)) return;

  await ensureOffscreenDocument();
  await chrome.runtime.sendMessage({
    target: 'offscreen',
    type: 'PLAY_ALERT',
    settings,
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === 'NEW_MESSAGE') {
    handleNewMessage(message)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'UNREAD_COUNT_SYNC') {
    updateBadge(message.unreadCount)
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  if (message.type === 'SETTINGS_UPDATED') {
    sendResponse({ ok: true });
    return false;
  }

  return false;
});
`;

  const contentJs = `/* Content script injected on instagram.com.
 * Tracks ALL chats, unread indicators (numbers and blue dots), inbox previews,
 * tab title counts, and active thread messages so every new message triggers a ping. */
(function () {
  'use strict';

  const WARMUP_MS = 2500;
  const startedAt = Date.now();
  let lastBadgeTotal = null;
  let lastTitleCount = null;
  let lastUrl = location.href;
  let knownRowNodes = new WeakSet();
  let threadStates = new Map(); // threadKey -> { snippet, unread, count }
  let seenToastKeys = new WeakSet();
  let scanTimer = null;
  let bodyObserver = null;
  let titleObserver = null;
  let pollInterval = null;
  let hasSeededThreads = false;

  function teardown() {
    if (bodyObserver) bodyObserver.disconnect();
    if (titleObserver) titleObserver.disconnect();
    if (pollInterval) clearInterval(pollInterval);
    if (scanTimer) clearTimeout(scanTimer);
  }

  function safeSend(payload) {
    try {
      chrome.runtime.sendMessage(payload, () => {
        if (chrome.runtime.lastError) {
          /* Service worker may be waking up; ignore transient errors. */
        }
      });
    } catch (_err) {
      teardown();
    }
  }

  function isWarmedUp() {
    return Date.now() - startedAt > WARMUP_MS;
  }

  function isThreadRoute() {
    return location.pathname.startsWith('/direct/t/');
  }

  function parseNumericBadge(el) {
    let max = 0;
    const aria = el.getAttribute('aria-label') || '';
    const ariaMatch = aria.match(/(\\d+)\\s*(new|unread|message)/i) || aria.match(/\\((\\d+)\\)/);
    if (ariaMatch) max = Math.max(max, parseInt(ariaMatch[1], 10));

    const leaves = el.querySelectorAll('span, div');
    for (const node of leaves) {
      if (node.children.length > 0) continue;
      const txt = (node.textContent || '').trim();
      if (/^\\d{1,3}\\+?$/.test(txt)) {
        const val = parseInt(txt, 10);
        if (!Number.isNaN(val) && val > max) max = val;
      }
    }
    return max;
  }

  function hasUnreadIndicator(el) {
    const aria = (el.getAttribute('aria-label') || '').toLowerCase();
    if (aria.includes('unread') || aria.includes('new message')) return true;

    const text = (el.textContent || '').toLowerCase();
    if (text.includes('unread message')) return true;

    // Detect Instagram's blue unread dot or bold unread preview
    const nodes = el.querySelectorAll('div, span');
    for (const node of nodes) {
      const style = window.getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      if (
        rect.width >= 6 &&
        rect.width <= 12 &&
        rect.height >= 6 &&
        rect.height <= 12 &&
        (style.backgroundColor === 'rgb(0, 149, 246)' ||
          style.backgroundColor === 'rgb(55, 151, 240)' ||
          style.backgroundColor === 'rgb(74, 93, 249)')
      ) {
        return true;
      }
      if (
        node.children.length === 0 &&
        rect.width > 12 &&
        parseInt(style.fontWeight, 10) >= 600 &&
        (node.textContent || '').trim().length > 0
      ) {
        const lower = (node.textContent || '').trim().toLowerCase();
        if (lower !== 'messages' && lower !== 'requests' && lower !== 'primary' && lower !== 'general') {
          if (style.color === 'rgb(0, 0, 0)' || style.color === 'rgb(245, 245, 245)' || style.color === 'rgb(15, 15, 15)') {
            return true;
          }
        }
      }
    }
    return false;
  }

  function getDirectInboxTotal() {
    const navLinks = document.querySelectorAll('a[href*="/direct/inbox"]');
    let found = false;
    let total = 0;

    for (const link of navLinks) {
      found = true;
      total = Math.max(total, parseNumericBadge(link));
    }

    // Sum per-thread unread counters so two chats with 1 unread each sum to 2.
    const threadLinks = document.querySelectorAll('a[href*="/direct/t/"]');
    let summedThreads = 0;
    const seenHrefs = new Set();
    for (const link of threadLinks) {
      const href = link.getAttribute('href') || '';
      if (seenHrefs.has(href)) continue;
      seenHrefs.add(href);
      found = true;
      const n = parseNumericBadge(link);
      if (n > 0) {
        summedThreads += n;
      } else if (hasUnreadIndicator(link)) {
        summedThreads += 1;
      }
    }

    if (!found) return null;
    return Math.max(total, summedThreads);
  }

  function getTitleUnreadCount() {
    const match = (document.title || '').match(/^\\((\\d+)\\)/);
    return match ? parseInt(match[1], 10) : 0;
  }

  function getActiveThreadSender() {
    const selectors = [
      'main header a[role="link"] span',
      'main header h2 span',
      'main header h2',
      'div[role="main"] header a span',
      'div[role="main"] header span[dir="auto"]'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const text = el ? (el.textContent || '').trim() : '';
      if (text && text.length < 60 && !/^active\\b/i.test(text)) {
        return text;
      }
    }
    return '';
  }

  function emitNewMessage(sender, unreadCount, eventKey) {
    safeSend({
      type: 'NEW_MESSAGE',
      sender: sender || '',
      unreadCount: typeof unreadCount === 'number' ? unreadCount : undefined,
      eventKey: eventKey || (sender + ':' + Date.now())
    });
  }

  function extractThreadSnippet(el) {
    return (el.textContent || '')
      .replace(/\\s+/g, ' ')
      .trim()
      .slice(0, 140);
  }

  function scanThreadList(unreadTotal) {
    const items = document.querySelectorAll('a[href*="/direct/t/"]');
    const currentSnapshot = new Map();
    const events = [];

    for (const link of items) {
      const key = link.getAttribute('href') || extractThreadSnippet(link).slice(0, 32);
      if (!key) continue;

      const count = parseNumericBadge(link);
      const unread = count > 0 || hasUnreadIndicator(link);
      const snippet = extractThreadSnippet(link);
      const prev = threadStates.get(key);

      currentSnapshot.set(key, { snippet, unread, count });

      if (!hasSeededThreads || !isWarmedUp()) continue;

      if (!prev) {
        if (unread) {
          events.push({
            sender: key,
            eventKey: 'thread-new:' + key + ':' + snippet
          });
        }
        continue;
      }

      const becameUnread = !prev.unread && unread;
      const countIncreased = count > prev.count;
      const newSnippetWhileUnread = unread && snippet && snippet !== prev.snippet;
      const snippetChangedToIncoming =
        snippet &&
        snippet !== prev.snippet &&
        !/\\byou:\\s/i.test(snippet) &&
        !/\\byou sent\\b/i.test(snippet);

      if (becameUnread || countIncreased || newSnippetWhileUnread || snippetChangedToIncoming) {
        events.push({
          sender: key,
          eventKey: 'thread:' + key + ':' + count + ':' + snippet
        });
      }
    }

    if (items.length > 0) {
      threadStates = currentSnapshot;
      hasSeededThreads = true;
    }

    for (const ev of events) {
      emitNewMessage(ev.sender, unreadTotal, ev.eventKey);
    }

    return events.length > 0;
  }

  function seedActiveRows() {
    knownRowNodes = new WeakSet();
    if (!isThreadRoute()) return;
    const rows = document.querySelectorAll('div[role="grid"] div[role="row"], div[role="main"] div[role="row"]');
    rows.forEach((row) => knownRowNodes.add(row));
  }

  function scanActiveThread(unreadTotal) {
    if (!isThreadRoute()) return false;
    const container = document.querySelector('div[role="grid"]') || document.querySelector('div[role="main"]');
    if (!container) return false;

    const containerRect = container.getBoundingClientRect();
    const midX = containerRect.left + containerRect.width / 2;
    const rows = container.querySelectorAll('div[role="row"]');
    const sender = getActiveThreadSender();
    let emitted = false;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (knownRowNodes.has(row)) continue;
      knownRowNodes.add(row);

      if (!isWarmedUp()) continue;

      const text = (row.textContent || '').replace(/\\s+/g, ' ').trim();
      if (!text) continue;
      if (/^(seen|sent|delivered|typing|active)/i.test(text) && text.length < 26) continue;

      // Skip the user's own outgoing bubbles (aligned to the right half of the thread).
      const bubble = row.querySelector('div[dir="auto"], span[dir="auto"]');
      if (bubble) {
        const bRect = bubble.getBoundingClientRect();
        if (bRect.width > 0 && bRect.left + bRect.width / 2 > midX + 36) {
          continue;
        }
      }

      emitted = true;
      emitNewMessage(
        sender,
        unreadTotal,
        'row:' + location.pathname + ':' + i + ':' + text.slice(0, 100)
      );
    }

    return emitted;
  }

  function scanToasts(unreadTotal) {
    const alerts = document.querySelectorAll('div[role="alert"], div[role="status"]');
    for (const el of alerts) {
      if (seenToastKeys.has(el)) continue;
      seenToastKeys.add(el);
      if (!isWarmedUp()) continue;
      const text = (el.textContent || '').toLowerCase();
      if (text.includes('sent you a message') || text.includes('new message') || text.includes('replied to')) {
        emitNewMessage('', unreadTotal, 'toast:' + text.slice(0, 80));
      }
    }
  }

  function scan() {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      seedActiveRows();
    }

    const badgeTotal = getDirectInboxTotal();
    const threadFired = scanThreadList(badgeTotal);
    const activeFired = scanActiveThread(badgeTotal);
    scanToasts(badgeTotal);

    if (badgeTotal !== null) {
      if (lastBadgeTotal === null) {
        lastBadgeTotal = badgeTotal;
        safeSend({ type: 'UNREAD_COUNT_SYNC', unreadCount: badgeTotal });
      } else if (badgeTotal !== lastBadgeTotal) {
        const increased = badgeTotal > lastBadgeTotal;
        lastBadgeTotal = badgeTotal;
        safeSend({ type: 'UNREAD_COUNT_SYNC', unreadCount: badgeTotal });
        if (increased && isWarmedUp() && !threadFired && !activeFired) {
          emitNewMessage('', badgeTotal, 'badge:' + badgeTotal + ':' + Date.now());
        }
      }
    }

    const titleCount = getTitleUnreadCount();
    if (lastTitleCount === null) {
      lastTitleCount = titleCount;
    } else if (titleCount !== lastTitleCount) {
      const increased = titleCount > lastTitleCount;
      lastTitleCount = titleCount;
      if (increased && isWarmedUp() && !threadFired && !activeFired) {
        emitNewMessage('', Math.max(titleCount, badgeTotal || 0), 'title:' + titleCount + ':' + Date.now());
      }
    }
  }

  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scan();
    }, 180);
  }

  function init() {
    seedActiveRows();
    scan();

    if (document.body) {
      bodyObserver = new MutationObserver(scheduleScan);
      bodyObserver.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['aria-label', 'class', 'style']
      });
    }

    const titleEl = document.querySelector('title');
    if (titleEl) {
      titleObserver = new MutationObserver(scheduleScan);
      titleObserver.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scheduleScan();
    });

    pollInterval = setInterval(scan, 2000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
`;

  const popupHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Pinggram</title>
    <link rel="stylesheet" href="popup.css" />
  </head>
  <body>
    <header class="topbar">
      <div class="brand-lockup">
        <img src="icons/icon48.png" alt="" class="brand-icon" width="28" height="28" />
        <div class="brand-text">
          <div class="brand">Pinggram</div>
          <div id="statusText" class="subtitle">Active · Glass Drop</div>
        </div>
      </div>
      <div class="topbar-actions">
        <button id="themeBtn" class="icon-btn" type="button" aria-label="Toggle dark mode" title="Toggle dark mode">
          <span id="themeIcon" aria-hidden="true">☾</span>
        </button>
        <button id="testBtn" class="btn-secondary" type="button">Test</button>
        <label class="switch" aria-label="Enable Instagram message alerts">
          <input id="enabledToggle" type="checkbox" />
          <span class="switch-track"></span>
        </label>
      </div>
    </header>

    <section class="volume-row">
      <div class="row-label">
        <span>Alert volume</span>
        <span id="volumeValue" class="mono">80%</span>
      </div>
      <input id="volumeSlider" type="range" min="0" max="100" step="1" />
    </section>

    <nav class="tabs" role="tablist" aria-label="Pinggram tone options">
      <button class="tab active" data-tab="presets" role="tab" aria-selected="true" type="button">Presets</button>
      <button class="tab" data-tab="custom" role="tab" aria-selected="false" type="button">Custom</button>
      <button class="tab" data-tab="upload" role="tab" aria-selected="false" type="button">Upload</button>
    </nav>

    <main class="content">
      <section id="panel-presets" class="panel active" role="tabpanel">
        <div id="presetList" class="preset-list"></div>
      </section>

      <section id="panel-custom" class="panel" role="tabpanel">
        <div class="field">
          <div class="row-label"><span>Waveform</span></div>
          <div id="waveGroup" class="seg-group">
            <button type="button" data-wave="sine">Sine</button>
            <button type="button" data-wave="triangle">Triangle</button>
            <button type="button" data-wave="square">Square</button>
            <button type="button" data-wave="sawtooth">Saw</button>
          </div>
        </div>

        <div class="field">
          <div class="row-label"><span>Pitch</span><span id="freqVal" class="mono">784 Hz</span></div>
          <input id="freqSlider" type="range" min="220" max="1400" step="4" />
        </div>

        <div class="field">
          <div class="row-label"><span>Second note</span></div>
          <select id="intervalSelect">
            <option value="none">Single note</option>
            <option value="0">Unison</option>
            <option value="3">Minor 3rd</option>
            <option value="4">Major 3rd</option>
            <option value="5">Perfect 4th</option>
            <option value="7">Perfect 5th</option>
            <option value="12">Octave</option>
          </select>
        </div>

        <div class="field">
          <div class="row-label"><span>Decay</span><span id="decayVal" class="mono">260 ms</span></div>
          <input id="decaySlider" type="range" min="80" max="900" step="10" />
        </div>

        <div class="field">
          <div class="row-label"><span>Brightness</span><span id="brightVal" class="mono">4200 Hz</span></div>
          <input id="brightSlider" type="range" min="600" max="8000" step="100" />
        </div>

        <div class="field">
          <div class="row-label"><span>Repeats</span></div>
          <div id="repeatGroup" class="seg-group">
            <button type="button" data-repeat="1">1x</button>
            <button type="button" data-repeat="2">2x</button>
            <button type="button" data-repeat="3">3x</button>
          </div>
        </div>

        <button id="useCustomBtn" class="btn-primary full" type="button">Preview and use custom tone</button>
      </section>

      <section id="panel-upload" class="panel" role="tabpanel">
        <p class="hint">Upload an MP3, WAV, OGG, or M4A clip up to 1.5 MB. Stored locally in your browser.</p>
        <label class="upload-box" for="audioFileInput">
          <span id="uploadLabel">Choose audio file</span>
          <input id="audioFileInput" type="file" accept="audio/*" hidden />
        </label>
        <div id="uploadStatus" class="upload-status"></div>
        <div id="uploadActions" class="upload-actions" hidden>
          <button id="useUploadBtn" class="btn-primary" type="button">Use uploaded clip</button>
          <button id="removeUploadBtn" class="btn-secondary" type="button">Remove</button>
        </div>
      </section>
    </main>

    <script src="defaults.js"></script>
    <script src="audio-engine.js"></script>
    <script src="popup.js"></script>
  </body>
</html>
`;

  const popupCss = `:root {
  --bg: #fafafa;
  --surface: #ffffff;
  --surface-muted: #efefef;
  --text: #0f0f0f;
  --text-muted: #737373;
  --border: #dbdbdb;
  --accent: #0095f6;
  --accent-hover: #1877f2;
  --accent-soft: #eef6ff;
  --switch-off: #c7c7c7;
}

html.dark {
  --bg: #000000;
  --surface: #121212;
  --surface-muted: #262626;
  --text: #f5f5f5;
  --text-muted: #a8a8a8;
  --border: #262626;
  --accent: #0095f6;
  --accent-hover: #1aa1f7;
  --accent-soft: #0f2438;
  --switch-off: #3a3a3a;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  width: 356px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  font-size: 13px;
  color: var(--text);
  background: var(--surface);
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 13px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.brand-lockup {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.brand-icon {
  border-radius: 7px;
  flex-shrink: 0;
}

.brand-text {
  min-width: 0;
}

.brand {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.2;
}

.subtitle {
  font-size: 11.5px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  font-size: 14px;
  cursor: pointer;
}

.icon-btn:hover {
  background: var(--surface-muted);
}

.volume-row {
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
}

.row-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
  font-weight: 500;
  color: var(--text);
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: var(--text-muted);
}

.tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.tab {
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  padding: 10px 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-muted);
  cursor: pointer;
}

.tab.active {
  color: var(--text);
  border-bottom-color: var(--text);
}

.content {
  padding: 12px 16px 16px;
  max-height: 340px;
  overflow-y: auto;
  background: var(--surface);
}

.panel {
  display: none;
}

.panel.active {
  display: block;
}

.preset-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.preset-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 9px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: var(--text);
}

.preset-item:hover {
  background: var(--surface-muted);
}

.preset-item.selected {
  background: var(--accent-soft);
}

.preset-name {
  font-weight: 600;
  color: var(--text);
  display: block;
}

.preset-sub {
  font-size: 11.5px;
  color: var(--text-muted);
}

.preset-mark {
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
}

.field {
  margin-bottom: 12px;
}

input[type="range"] {
  width: 100%;
  accent-color: var(--accent);
  cursor: pointer;
}

select {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--text);
  background: var(--bg);
}

.seg-group {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 4px;
  padding: 3px;
  background: var(--surface-muted);
  border-radius: 8px;
}

.seg-group button {
  border: 0;
  background: transparent;
  padding: 6px 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
  border-radius: 6px;
  cursor: pointer;
}

.seg-group button.active {
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
}

.btn-primary,
.btn-secondary {
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  padding: 7px 12px;
  cursor: pointer;
  white-space: nowrap;
}

.btn-primary {
  border: 0;
  background: var(--accent);
  color: #ffffff;
}

.btn-primary:hover {
  background: var(--accent-hover);
}

.btn-secondary {
  border: 0;
  background: var(--surface-muted);
  color: var(--text);
}

.btn-secondary:hover {
  opacity: 0.88;
}

.full {
  width: 100%;
}

.switch {
  position: relative;
  display: inline-block;
  width: 38px;
  height: 22px;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.switch-track {
  position: absolute;
  inset: 0;
  background: var(--switch-off);
  border-radius: 999px;
  transition: background 150ms ease;
  cursor: pointer;
}

.switch-track::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #ffffff;
  transition: transform 150ms ease;
}

.switch input:checked + .switch-track {
  background: var(--accent);
}

.switch input:checked + .switch-track::after {
  transform: translateX(16px);
}

.hint {
  margin: 0 0 12px;
  color: var(--text-muted);
  line-height: 1.45;
}

.upload-box {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 12px;
  border: 1px dashed var(--border);
  border-radius: 10px;
  background: var(--bg);
  font-weight: 600;
  color: var(--text);
  cursor: pointer;
}

.upload-box:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.upload-status {
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-muted);
  word-break: break-word;
}

.upload-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
`;

  const popupJs = `/* Popup UI controller: persists changes and dark mode to chrome.storage.local. */
(function () {
  'use strict';

  const STORAGE_KEY = 'pinggramSettings';
  const MAX_BYTES = 1.5 * 1024 * 1024;
  let state = Object.assign({}, globalThis.PINGGRAM_DEFAULTS);

  const $ = (id) => document.getElementById(id);

  function applyTheme() {
    const isDark = Boolean(state.darkMode);
    document.documentElement.classList.toggle('dark', isDark);
    $('themeIcon').textContent = isDark ? '☀' : '☾';
    $('themeBtn').setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  }

  function save() {
    chrome.storage.local.set({ [STORAGE_KEY]: state });
    chrome.runtime.sendMessage({ type: 'SETTINGS_UPDATED', settings: state }, () => {
      void chrome.runtime.lastError;
    });
    renderStatus();
  }

  function activeToneName() {
    if (state.toneMode === 'upload' && state.uploadedAudio) {
      return state.uploadedAudio.name;
    }
    if (state.toneMode === 'custom') {
      return 'Custom (' + state.customSynth.frequency + ' Hz)';
    }
    const found = globalThis.PinggramAudio.PRESETS.find((p) => p.id === state.presetId);
    return found ? found.name : 'Glass Drop';
  }

  function renderStatus() {
    const prefix = state.enabled ? 'Active' : 'Paused';
    $('statusText').textContent = prefix + ' · ' + activeToneName();
  }

  function renderPresets() {
    const list = $('presetList');
    list.textContent = '';
    globalThis.PinggramAudio.PRESETS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = state.toneMode === 'preset' && state.presetId === preset.id;
      btn.className = 'preset-item' + (selected ? ' selected' : '');

      const left = document.createElement('span');
      const name = document.createElement('span');
      name.className = 'preset-name';
      name.textContent = preset.name;
      const sub = document.createElement('span');
      sub.className = 'preset-sub';
      sub.textContent = preset.character;
      left.appendChild(name);
      left.appendChild(sub);

      const mark = document.createElement('span');
      mark.className = 'preset-mark';
      mark.textContent = selected ? 'Selected' : 'Play';

      btn.appendChild(left);
      btn.appendChild(mark);
      btn.addEventListener('click', () => {
        state.toneMode = 'preset';
        state.presetId = preset.id;
        save();
        renderPresets();
        globalThis.PinggramAudio.playPreset(preset.id, state.volume);
      });
      list.appendChild(btn);
    });
  }

  function renderCustom() {
    const c = state.customSynth;
    $('freqSlider').value = String(c.frequency);
    $('freqVal').textContent = c.frequency + ' Hz';
    $('decaySlider').value = String(c.decayMs);
    $('decayVal').textContent = c.decayMs + ' ms';
    $('brightSlider').value = String(c.brightness);
    $('brightVal').textContent = c.brightness + ' Hz';
    $('intervalSelect').value = c.interval === null ? 'none' : String(c.interval);

    document.querySelectorAll('#waveGroup button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.wave === c.waveform);
    });
    document.querySelectorAll('#repeatGroup button').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.repeat) === c.repeats);
    });
  }

  function renderUpload() {
    if (state.uploadedAudio) {
      const kb = (state.uploadedAudio.sizeBytes / 1024).toFixed(0);
      $('uploadLabel').textContent = 'Replace audio file';
      $('uploadStatus').textContent = state.uploadedAudio.name + ' · ' + kb + ' KB';
      $('uploadActions').hidden = false;
    } else {
      $('uploadLabel').textContent = 'Choose audio file';
      $('uploadStatus').textContent = '';
      $('uploadActions').hidden = true;
    }
  }

  function bindEvents() {
    $('themeBtn').addEventListener('click', () => {
      state.darkMode = !state.darkMode;
      applyTheme();
      save();
    });

    $('enabledToggle').addEventListener('change', (e) => {
      state.enabled = e.target.checked;
      save();
    });

    $('testBtn').addEventListener('click', () => {
      void globalThis.PinggramAudio.playAlert(state);
    });

    $('volumeSlider').addEventListener('input', (e) => {
      state.volume = Number(e.target.value);
      $('volumeValue').textContent = state.volume + '%';
      save();
    });

    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        document.querySelectorAll('.tab').forEach((t) => {
          const active = t.dataset.tab === target;
          t.classList.toggle('active', active);
          t.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('.panel').forEach((p) => {
          p.classList.toggle('active', p.id === 'panel-' + target);
        });
      });
    });

    document.querySelectorAll('#waveGroup button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.customSynth.waveform = btn.dataset.wave;
        renderCustom();
        save();
      });
    });

    document.querySelectorAll('#repeatGroup button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.customSynth.repeats = Number(btn.dataset.repeat);
        renderCustom();
        save();
      });
    });

    $('freqSlider').addEventListener('input', (e) => {
      state.customSynth.frequency = Number(e.target.value);
      $('freqVal').textContent = state.customSynth.frequency + ' Hz';
      save();
    });

    $('decaySlider').addEventListener('input', (e) => {
      state.customSynth.decayMs = Number(e.target.value);
      $('decayVal').textContent = state.customSynth.decayMs + ' ms';
      save();
    });

    $('brightSlider').addEventListener('input', (e) => {
      state.customSynth.brightness = Number(e.target.value);
      $('brightVal').textContent = state.customSynth.brightness + ' Hz';
      save();
    });

    $('intervalSelect').addEventListener('change', (e) => {
      state.customSynth.interval = e.target.value === 'none' ? null : Number(e.target.value);
      save();
    });

    $('useCustomBtn').addEventListener('click', () => {
      state.toneMode = 'custom';
      save();
      renderPresets();
      globalThis.PinggramAudio.playCustom(state.customSynth, state.volume);
    });

    $('audioFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > MAX_BYTES) {
        $('uploadStatus').textContent = 'File is larger than 1.5 MB. Please choose a shorter clip.';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        state.uploadedAudio = {
          name: file.name,
          dataUrl: String(reader.result),
          sizeBytes: file.size
        };
        state.toneMode = 'upload';
        save();
        renderUpload();
        renderPresets();
        void globalThis.PinggramAudio.playAlert(state);
      };
      reader.readAsDataURL(file);
    });

    $('useUploadBtn').addEventListener('click', () => {
      if (!state.uploadedAudio) return;
      state.toneMode = 'upload';
      save();
      renderPresets();
      void globalThis.PinggramAudio.playAlert(state);
    });

    $('removeUploadBtn').addEventListener('click', () => {
      state.uploadedAudio = null;
      if (state.toneMode === 'upload') state.toneMode = 'preset';
      $('audioFileInput').value = '';
      save();
      renderUpload();
      renderPresets();
    });
  }

  chrome.storage.local.get(STORAGE_KEY, (res) => {
    state = Object.assign({}, globalThis.PINGGRAM_DEFAULTS, res[STORAGE_KEY] || {});
    state.customSynth = Object.assign({}, globalThis.PINGGRAM_DEFAULTS.customSynth, state.customSynth || {});

    $('enabledToggle').checked = Boolean(state.enabled);
    $('volumeSlider').value = String(state.volume);
    $('volumeValue').textContent = state.volume + '%';

    applyTheme();
    renderPresets();
    renderCustom();
    renderUpload();
    renderStatus();
    bindEvents();
  });
})();
`;

  const readmeTxt = `Pinggram — Instagram Message Alerts (Chrome Extension, Manifest V3)
===================================================================

How to install
--------------
1. Unzip this folder somewhere permanent on your computer.
2. Open Chrome (or Brave, Edge, Arc) and go to: chrome://extensions
3. Turn on "Developer mode" in the top-right corner.
4. Click "Load unpacked" and select this unzipped folder.
5. Pin "Pinggram" from the puzzle-piece Extensions menu to switch tones or dark mode.
6. Open https://www.instagram.com/ (keep it open in a tab or pinned tab).

How it works
------------
- content.js watches every conversation row, unread dot/badge count, toast alert,
  tab title count, and active chat thread so every new message notification pings
  (not just the first chat).
- background.js deduplicates only identical DOM mutation events and triggers
  offscreen playback immediately with no cooldown blocking subsequent chats.
- offscreen.html + audio-engine.js play your selected preset, custom synth tone,
  or uploaded audio clip reliably using Chrome's Manifest V3 Offscreen API.
- All settings, dark mode preference, and custom audio clips stay strictly local
  in chrome.storage.local.
`;

  return [
    {
      path: 'manifest.json',
      language: 'json',
      summary: 'Manifest V3 configuration for Pinggram',
      content: manifestJson,
    },
    {
      path: 'background.js',
      language: 'javascript',
      summary: 'Service worker playing a ping for every new message notification',
      content: backgroundJs,
    },
    {
      path: 'content.js',
      language: 'javascript',
      summary: 'Multi-chat Instagram DM watcher (badges, blue dots, snippets, active thread)',
      content: contentJs,
    },
    {
      path: 'audio-engine.js',
      language: 'javascript',
      summary: 'Shared Web Audio API synthesizer and uploaded clip decoder',
      content: audioEngineJs,
    },
    {
      path: 'defaults.js',
      language: 'javascript',
      summary: 'Pre-configured defaults exported from your current Studio settings',
      content: defaultsJs,
    },
    {
      path: 'offscreen.html',
      language: 'html',
      summary: 'Hidden offscreen document for reliable MV3 audio playback',
      content: offscreenHtml,
    },
    {
      path: 'offscreen.js',
      language: 'javascript',
      summary: 'Message bridge that triggers PinggramAudio inside offscreen.html',
      content: offscreenJs,
    },
    {
      path: 'popup.html',
      language: 'html',
      summary: 'Instagram-styled popup markup with dark mode toggle',
      content: popupHtml,
    },
    {
      path: 'popup.css',
      language: 'css',
      summary: 'Instagram-styled popup light and dark mode themes',
      content: popupCss,
    },
    {
      path: 'popup.js',
      language: 'javascript',
      summary: 'Popup controller syncing tone, volume, and dark mode with chrome.storage.local',
      content: popupJs,
    },
    {
      path: 'README.txt',
      language: 'text',
      summary: 'Quick-start installation notes',
      content: readmeTxt,
    },
  ];
}
