/* Content script injected on instagram.com.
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
    const ariaMatch = aria.match(/(\d+)\s*(new|unread|message)/i) || aria.match(/\((\d+)\)/);
    if (ariaMatch) max = Math.max(max, parseInt(ariaMatch[1], 10));

    const leaves = el.querySelectorAll('span, div');
    for (const node of leaves) {
      if (node.children.length > 0) continue;
      const txt = (node.textContent || '').trim();
      if (/^\d{1,3}\+?$/.test(txt)) {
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
    const match = (document.title || '').match(/^\((\d+)\)/);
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
      if (text && text.length < 60 && !/^active\b/i.test(text)) {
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
      .replace(/\s+/g, ' ')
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
        !/\byou:\s/i.test(snippet) &&
        !/\byou sent\b/i.test(snippet);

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

      const text = (row.textContent || '').replace(/\s+/g, ' ').trim();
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
