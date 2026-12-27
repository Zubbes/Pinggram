/* Popup UI controller: persists changes and dark mode to chrome.storage.local. */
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
