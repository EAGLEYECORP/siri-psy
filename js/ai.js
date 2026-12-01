// HearMePsy — AI providers.
//
//  1. ChromeAIProvider  – Chrome's built-in Gemini Nano (Prompt API). Runs fully
//                         on-device: nothing leaves the user's machine. Default.
//  2. GeminiProvider    – Google Gemini API with the user's own key. Better
//                         quality, but text is sent to Google.
//  3. OfflineProvider   – No model. Simple reflective listening + exercises so
//                         the app (and its crisis features) always work.
//
// All providers expose: start(systemText, history) and
// async *stream(userText) yielding text chunks.

const MAX_HISTORY = 30;

function getLM() {
  return globalThis.LanguageModel || globalThis.ai?.languageModel || null;
}

/** 'available' | 'downloadable' | 'downloading' | 'unavailable' */
export async function chromeAIStatus() {
  const LM = getLM();
  if (!LM) return 'unavailable';
  try {
    if (LM.availability) {
      return await LM.availability({
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      });
    }
    // Older origin-trial shape
    const caps = await LM.capabilities();
    return { readily: 'available', 'after-download': 'downloadable', no: 'unavailable' }[caps.available] || 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export class ChromeAIProvider {
  id = 'chrome';
  label = 'On-device (Chrome built-in AI)';
  constructor({ onDownloadProgress } = {}) {
    this.onDownloadProgress = onDownloadProgress;
    this.session = null;
  }

  async start(systemText, history = []) {
    const LM = getLM();
    if (!LM) throw new Error('Chrome built-in AI is not available in this browser.');
    this.systemText = systemText;
    this.history = history.slice(-MAX_HISTORY);
    this.session?.destroy?.();
    const initialPrompts = [
      { role: 'system', content: systemText },
      ...this.history.map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
    ];
    const onDL = this.onDownloadProgress;
    const create = (prompts) => LM.create({
      initialPrompts: prompts,
      temperature: 0.7,
      topK: 40,
      expectedInputs: [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
      monitor(m) {
        m.addEventListener('downloadprogress', (e) => onDL?.(e.loaded));
      },
    });
    // Small context window: fall back to less history if the input is too big.
    const attempts = [initialPrompts, [initialPrompts[0], ...initialPrompts.slice(-4)], [initialPrompts[0]]];
    let lastErr;
    for (const prompts of attempts) {
      try { this.session = await create(prompts); return; } catch (e) {
        lastErr = e;
        if (e?.name !== 'QuotaExceededError') throw e;
      }
    }
    throw lastErr;
  }

  async *stream(userText) {
    if (!this.session) await this.start(this.systemText || '', this.history || []);
    let stream;
    try {
      stream = this.session.promptStreaming(userText);
    } catch (e) {
      // Context window full → restart with recent turns only.
      if (/quota|context|too large/i.test(String(e?.name) + String(e?.message))) {
        await this.start(this.systemText, (this.history || []).slice(-8));
        stream = this.session.promptStreaming(userText);
      } else throw e;
    }
    let full = '';
    let held = '';
    let checked = false;
    for await (const chunk of stream) {
      // Early Chrome versions yielded the cumulative text; newer yield deltas.
      const delta = chunk.startsWith(full) && full ? chunk.slice(full.length) : chunk;
      full += delta;
      if (!checked) {
        // Chromium without the model ships an echo stub that would read our
        // system prompt back to the user. Detect it and bail out.
        held += delta;
        if (held.length < 48) continue;
        checked = true;
        if (/^On-device model is not available/i.test(held)) {
          this.destroy();
          throw Object.assign(new Error('The on-device AI model is not installed in this browser.'), { name: 'ModelUnavailable' });
        }
        yield held;
        continue;
      }
      yield delta;
    }
    if (!checked && held) {
      if (/^On-device model is not available/i.test(held)) throw new Error('The on-device AI model is not installed in this browser.');
      yield held;
    }
    this.history = [...(this.history || []), { role: 'user', text: userText }, { role: 'assistant', text: full }].slice(-MAX_HISTORY);
  }

  destroy() { this.session?.destroy?.(); this.session = null; }
}

export class GeminiProvider {
  id = 'gemini';
  label = 'Google Gemini API (your key)';
  constructor({ apiKey, model = 'gemini-2.5-flash' }) {
    this.apiKey = apiKey;
    this.model = model;
    this.history = [];
  }

  async start(systemText, history = []) {
    this.systemText = systemText;
    this.history = history.slice(-MAX_HISTORY);
  }

  async *stream(userText) {
    if (!this.apiKey) throw new Error('No Gemini API key set. Add one in Settings.');
    const contents = [...this.history, { role: 'user', text: userText }].map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    }));
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:streamGenerateContent?alt=sse`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: this.systemText }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 400 },
      }),
    });
    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => '');
      throw new Error(`Gemini API error ${res.status}: ${detail.slice(0, 200)}`);
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    let full = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith('data:')) continue;
        try {
          const json = JSON.parse(line.slice(5));
          const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
          if (text) { full += text; yield text; }
        } catch { /* partial line */ }
      }
    }
    this.history = [...this.history, { role: 'user', text: userText }, { role: 'assistant', text: full }].slice(-MAX_HISTORY);
  }

  destroy() {}
}

/** Works with no model at all. Honest about its limits. */
export class OfflineProvider {
  id = 'offline';
  label = 'Basic mode (no AI model)';
  turn = 0;
  async start() { this.turn = 0; }
  async *stream(userText) {
    this.turn++;
    const t = userText.toLowerCase();
    let reply;
    if (this.turn === 1) {
      reply = "I'm in basic mode right now, so I can't understand everything, but I'm here. ";
    } else reply = '';
    if (/anx|panic|nervous|scared|worried|breath/.test(t)) {
      reply += 'It sounds like there is a lot of anxiety in your body right now. Would you like to try a slow breathing exercise together? Tap Tools, then Breathe.';
    } else if (/sad|down|low|cry|empty|lonely|alone/.test(t)) {
      reply += "That sounds really heavy. When you notice that feeling, where do you feel it in your body?";
    } else if (/angry|mad|furious|annoyed|frustrat/.test(t)) {
      reply += 'There is a lot of frustration in that. What do you think is underneath it?';
    } else if (/therapist|professional|doctor|help/.test(t)) {
      reply += 'Reaching out to a real person is a strong step. Tap Get help to see support lines and ways to find a therapist.';
    } else {
      const prompts = [
        'Tell me more about that. What feels most important right now?',
        'How are you feeling as you say that?',
        "That makes sense. What's been the hardest part?",
        'If that feeling could speak, what would it say?',
      ];
      reply += prompts[this.turn % prompts.length];
    }
    for (const word of reply.split(/(?<= )/)) yield word;
  }
  destroy() {}
}
