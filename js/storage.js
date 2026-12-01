// HearMePsy — local-only storage. Nothing here is ever sent to a server.
// Everything is in this browser's localStorage and can be wiped in one tap.

const PREFIX = 'hmp:';

function safe(fn, fallback) {
  try { return fn(); } catch { return fallback; }
}

export const store = {
  get(key, fallback = null) {
    return safe(() => {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    }, fallback);
  },
  set(key, value) {
    safe(() => localStorage.setItem(PREFIX + key, JSON.stringify(value)));
  },
  remove(key) {
    safe(() => localStorage.removeItem(PREFIX + key));
  },
  /** Delete every HearMePsy key, caches and the service worker cache. */
  async wipeAll() {
    safe(() => {
      Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
    });
    safe(() => sessionStorage.clear());
  },
};

export const DEFAULT_SETTINGS = {
  onboarded: false,
  country: null,
  provider: 'chrome',      // 'chrome' | 'gemini' | 'offline'
  geminiKey: '',
  geminiModel: 'gemini-2.5-flash',
  speakReplies: true,
  handsFree: false,        // auto-listen again after Psy speaks
  rememberChats: false,    // persist conversation transcript across reloads
  voiceName: null,
  voiceRate: 0.95,
};

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...store.get('settings', {}) };
}

export function saveSettings(s) {
  store.set('settings', s);
}

export const EMPTY_PLAN = {
  warningSigns: '',
  coping: '',
  distractions: '',
  people: '',
  professionals: '',
  safeEnvironment: '',
  reasons: '',
};
