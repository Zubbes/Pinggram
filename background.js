/* Background service worker: plays a ping for every new Instagram message notification. */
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
