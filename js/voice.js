// HearMePsy — voice in (speech recognition) and voice out (speech synthesis).
//
// Privacy note: in Chrome, the Web Speech recognition API may send audio to
// Google's servers unless on-device recognition is available. We request
// on-device processing when the browser supports it, and tell the user.
// Speech synthesis (Psy's voice) always runs on-device.

const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export class Voice {
  constructor({ onInterim, onFinal, onListening, onSpeaking, onError } = {}) {
    Object.assign(this, { onInterim, onFinal, onListening, onSpeaking, onError });
    this.lang = navigator.language || 'en-GB';
    this.rate = 0.95;
    this.voiceName = null;
    this.queue = [];
    this.pending = '';
    this.speaking = false;
    this.onDevice = false;
  }

  get canListen() { return !!SR; }
  get canSpeak() { return 'speechSynthesis' in globalThis; }

  /** Try to enable on-device recognition (Chrome 139+). Returns true if on-device. */
  async prepareOnDevice() {
    if (!SR?.available) return false;
    try {
      const opts = { langs: [this.lang], processLocally: true };
      let status = await SR.available(opts);
      if (status === 'downloadable' && SR.install) {
        await SR.install(opts);
        status = await SR.available(opts);
      }
      this.onDevice = status === 'available';
    } catch { this.onDevice = false; }
    return this.onDevice;
  }

  listen() {
    if (!SR) { this.onError?.('Voice input is not supported in this browser. You can type instead.'); return; }
    this.cancelSpeech();
    this.stopListening();
    const r = new SR();
    r.lang = this.lang;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    if (this.onDevice && 'processLocally' in r) r.processLocally = true;
    let finalText = '';
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      this.onInterim?.((finalText + ' ' + interim).trim());
    };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      const msg = e.error === 'not-allowed'
        ? 'Microphone access was blocked. You can allow it in your browser settings, or type instead.'
        : `Voice input problem (${e.error}). You can type instead.`;
      this.onError?.(msg);
    };
    r.onend = () => {
      this.rec = null;
      this.onListening?.(false);
      if (finalText.trim()) this.onFinal?.(finalText.trim());
    };
    this.rec = r;
    r.start();
    this.onListening?.(true);
  }

  stopListening() {
    try { this.rec?.stop(); } catch { /* ignore */ }
  }

  get isListening() { return !!this.rec; }

  voices() {
    return this.canSpeak ? speechSynthesis.getVoices() : [];
  }

  pickVoice() {
    const all = this.voices();
    if (this.voiceName) {
      const v = all.find((x) => x.name === this.voiceName);
      if (v) return v;
    }
    const base = this.lang.slice(0, 2);
    const sameLang = all.filter((v) => v.lang?.toLowerCase().startsWith(base));
    // Prefer natural / neural-sounding voices when present.
    return sameLang.find((v) => /natural|neural|premium|enhanced/i.test(v.name))
      || sameLang.find((v) => v.localService)
      || sameLang[0] || all[0] || null;
  }

  /** Feed streamed text; speaks sentence-by-sentence for low latency. */
  feed(chunk) {
    if (!this.canSpeak) return;
    this.pending += chunk;
    const parts = this.pending.split(/(?<=[.!?…])\s+/);
    this.pending = parts.pop();
    for (const p of parts) this.enqueue(p);
  }

  flush() {
    if (this.pending.trim()) this.enqueue(this.pending);
    this.pending = '';
  }

  speak(text) {
    this.feed(text + ' ');
    this.flush();
  }

  enqueue(text) {
    const clean = text.replace(/[*_#`>]/g, '').trim();
    if (!clean) return;
    this.queue.push(clean);
    if (!this.speaking) this.next();
  }

  next() {
    const text = this.queue.shift();
    if (!text) {
      this.speaking = false;
      this.onSpeaking?.(false);
      return;
    }
    this.speaking = true;
    this.onSpeaking?.(true);
    const u = new SpeechSynthesisUtterance(text);
    const v = this.pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = this.lang;
    u.rate = this.rate;
    u.pitch = 1;
    u.onend = () => this.next();
    u.onerror = () => this.next();
    speechSynthesis.speak(u);
  }

  cancelSpeech() {
    this.queue = [];
    this.pending = '';
    if (this.canSpeak) speechSynthesis.cancel();
    if (this.speaking) { this.speaking = false; this.onSpeaking?.(false); }
  }
}
