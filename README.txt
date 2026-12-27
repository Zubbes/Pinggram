Pinggram — Instagram Message Alerts (Chrome Extension, Manifest V3)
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
