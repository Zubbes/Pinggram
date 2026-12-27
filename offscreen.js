/* Handles reliable background audio playback in Manifest V3. */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.target !== 'offscreen' || message.type !== 'PLAY_ALERT') {
    return false;
  }

  globalThis.PinggramAudio.playAlert(message.settings)
    .then(() => sendResponse({ ok: true }))
    .catch((err) => sendResponse({ ok: false, error: String(err) }));

  return true;
});
