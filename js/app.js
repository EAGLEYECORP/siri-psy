// HearMePsy — app controller.
import { assessConversation, scriptedResponse, isUnsafeOutput, LEVEL } from './safety.js';
import { COUNTRIES, EU_WIDE, FIND_HELP, LAST_REVIEWED, guessCountry, linesFor, primaryLine, emergencyNumberFor, smsHref, telHref } from './resources.js';
import { ChromeAIProvider, GeminiProvider, OfflineProvider, chromeAIStatus } from './ai.js';
import { systemPrompt, compactSystemPrompt, OPENING_LINES } from './prompt.js';
import { Voice } from './voice.js';
import { store, loadSettings, saveSettings, EMPTY_PLAN } from './storage.js';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const $ = (sel) => document.querySelector(sel);
const settings = loadSettings();
const state = {
  messages: settings.rememberChats ? store.get('chat', []) : [], // {role:'user'|'assistant', text, safety?}
  crisisLevel: LEVEL.NONE,     // highest level handled this conversation
  provider: null,
  providerReady: false,
  busy: false,
  orb: 'idle',
};

const DEFAULT_CONTACT_MSG = "Hey, I'm having a really hard time right now. Could you call me or come over when you can?";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}

function country() { return settings.country || 'OTHER'; }
function countryName() { return COUNTRIES[country()]?.name || 'Europe'; }
function emergency() { return emergencyNumberFor(country()); }
function lineText() {
  const l = primaryLine(country());
  return l ? `${l.name} ${l.display || l.phone}` : '';
}

function notice(text, ms = 6000) {
  const n = $('#notice');
  n.textContent = text;
  n.hidden = !text;
  clearTimeout(notice.t);
  if (text && ms) notice.t = setTimeout(() => { n.hidden = true; }, ms);
}

function setOrb(s, label) {
  state.orb = s;
  $('#orb').dataset.state = s;
  const labels = { idle: 'Tap to talk', listening: 'Listening…', thinking: 'Psy is thinking…', speaking: 'Tap to interrupt' };
  $('#status').textContent = label || labels[s] || '';
}

function persistChat() {
  if (settings.rememberChats) store.set('chat', state.messages.slice(-100));
}

const openHooks = {};
function onOpen(id, fn) { openHooks[id] = fn; }

function openDlg(id) {
  const d = document.getElementById(id);
  openHooks[id]?.();
  document.querySelectorAll('dialog[open]').forEach((o) => { if (o !== d && o.id !== 'helpDlg') o.close(); });
  if (!d.open) d.showModal();
}

// ---------------------------------------------------------------------------
// Conversation log
// ---------------------------------------------------------------------------
function addBubble(role, text, { safety = false, typing = false } = {}) {
  const b = el('div', { class: `msg ${role === 'user' ? 'user' : 'psy'}${safety ? ' safety' : ''}${typing ? ' typing' : ''}` });
  if (safety) b.append(el('span', { class: 'tag' }, 'Safety check-in'));
  const body = el('span', { class: 'body' }, text);
  b.append(body);
  $('#log').append(b);
  document.body.classList.add('has-chat');
  b.scrollIntoView({ block: 'end' });
  return body;
}

function renderLog() {
  $('#log').replaceChildren();
  for (const m of state.messages) addBubble(m.role, m.text, { safety: m.safety });
  if (!state.messages.length) document.body.classList.remove('has-chat');
}

// ---------------------------------------------------------------------------
// Voice
// ---------------------------------------------------------------------------
const voice = new Voice({
  onInterim: (t) => { $('#interim').textContent = t; },
  onFinal: (t) => { $('#interim').textContent = ''; handleUser(t); },
  onListening: (on) => { if (on) setOrb('listening'); else if (state.orb === 'listening') setOrb('idle'); },
  onSpeaking: (on) => {
    if (on) setOrb('speaking');
    else if (!state.busy) {
      setOrb('idle');
      if (settings.handsFree && voice.canListen && !document.querySelector('dialog[open]')) voice.listen();
    }
  },
  onError: (msg) => { notice(msg); setOrb('idle'); },
});
voice.rate = settings.voiceRate;
voice.voiceName = settings.voiceName;

$('#orb').addEventListener('click', () => {
  if (state.orb === 'speaking') { voice.cancelSpeech(); setOrb('idle'); return; }
  if (state.orb === 'listening') { voice.stopListening(); return; }
  if (state.busy) return;
  if (!voice.canListen) { notice('Voice input is not supported in this browser. You can type below.'); $('#input').focus(); return; }
  // First tap: try to switch to on-device recognition (needs a user gesture).
  if (!voice.checkedOnDevice) {
    voice.checkedOnDevice = true;
    voice.prepareOnDevice().finally(() => voice.listen());
    return;
  }
  voice.listen();
});

// ---------------------------------------------------------------------------
// AI provider
// ---------------------------------------------------------------------------
function currentSystem() {
  if (state.provider?.id === 'chrome') {
    return compactSystemPrompt({ lineText: lineText(), emergency: emergency(), crisis: state.crisisLevel >= LEVEL.ELEVATED });
  }
  return systemPrompt({ countryName: countryName(), lineText: lineText(), emergency: emergency(), crisis: state.crisisLevel >= LEVEL.ELEVATED });
}

async function makeProvider() {
  state.provider?.destroy?.();
  state.providerReady = false;
  if (settings.provider === 'gemini') {
    if (!settings.geminiKey) { notice('No Gemini key set, using basic mode. Add one in Settings.'); return new OfflineProvider(); }
    return new GeminiProvider({ apiKey: settings.geminiKey, model: settings.geminiModel });
  }
  if (settings.provider === 'chrome') {
    const status = await chromeAIStatus();
    if (status === 'unavailable') {
      notice("Chrome's built-in AI isn't available on this device, so Psy is in basic mode. See Settings for options.", 9000);
      return new OfflineProvider();
    }
    return new ChromeAIProvider({
      onDownloadProgress: (p) => setOrb('thinking', `Preparing on-device AI… ${Math.round(p * 100)}%`),
    });
  }
  return new OfflineProvider();
}

async function ensureProvider(restart = false) {
  if (!state.provider) state.provider = await makeProvider();
  if (!state.providerReady || restart) {
    await state.provider.start(currentSystem(), state.messages.map((m) => ({ role: m.role, text: m.text })));
    state.providerReady = true;
  }
}

async function resetProvider() {
  state.provider?.destroy?.();
  state.provider = null;
  state.providerReady = false;
}

// ---------------------------------------------------------------------------
// Core turn handling
// ---------------------------------------------------------------------------
async function handleUser(text) {
  text = text.trim();
  if (!text || state.busy) return;
  state.busy = true;
  voice.cancelSpeech();

  state.messages.push({ role: 'user', text });
  addBubble('user', text);
  persistChat();

  // 1) Deterministic safety check — always first, always on-device.
  const userTexts = state.messages.filter((m) => m.role === 'user').map((m) => m.text);
  const risk = assessConversation(userTexts);

  if (risk.level >= LEVEL.ELEVATED) showCrisisBar();
  if (risk.level >= LEVEL.IMMINENT) showHelp('imminent');

  if (risk.level >= LEVEL.ELEVATED && risk.level > state.crisisLevel) {
    state.crisisLevel = risk.level;
    const contacts = store.get('contacts', []);
    const plan = store.get('plan', EMPTY_PLAN);
    const line = primaryLine(country());
    const reply = scriptedResponse(risk, {
      lineName: line ? `${line.name} on ${line.display || line.phone}` : null,
      emergency: emergency(),
      hasPlan: Object.values(plan).some((v) => v && v.trim()),
      contactName: contacts[0]?.name,
    });
    if (reply) {
      state.messages.push({ role: 'assistant', text: reply, safety: true });
      addBubble('assistant', reply, { safety: true });
      persistChat();
      if (settings.speakReplies) voice.speak(reply);
      if (risk.level === LEVEL.ELEVATED && !$('#helpDlg').open) setTimeout(() => showHelp('elevated'), 400);
      // Restart the model with crisis-aware instructions and full history.
      state.providerReady = false;
      state.busy = false;
      if (!settings.speakReplies) setOrb('idle');
      return;
    }
  }

  // 2) AI reply (streamed), with output guard.
  setOrb('thinking');
  const body = addBubble('assistant', '', { typing: true });
  let full = '';
  let spoken = 0;
  try {
    await ensureProvider();
    for await (const chunk of state.provider.stream(text)) {
      full += chunk;
      if (isUnsafeOutput(full)) throw Object.assign(new Error('unsafe'), { unsafe: true });
      body.textContent = full;
      body.parentElement.scrollIntoView({ block: 'end' });
      if (settings.speakReplies) {
        voice.feed(full.slice(spoken));
        spoken = full.length;
      }
    }
    if (settings.speakReplies) voice.flush();
  } catch (e) {
    voice.cancelSpeech();
    if (e.unsafe) {
      full = "I'm not able to talk about that. But I'm here with you, and I care about how you're doing. Can you tell me what's going on right now?";
      body.parentElement.classList.add('safety');
    } else {
      console.error(e);
      notice(e.name === 'ModelUnavailable'
        ? "On-device AI isn't installed in this browser, so Psy switched to basic mode. You can choose Google Gemini in Settings."
        : `Psy had trouble thinking (${e.message || e}). Switched to basic mode for now.`, 10000);
      state.provider = new OfflineProvider();
      await state.provider.start();
      state.providerReady = true;
      full = '';
      for await (const c of state.provider.stream(text)) full += c;
    }
    body.textContent = full;
    if (settings.speakReplies) voice.speak(full);
  }
  body.parentElement.classList.remove('typing');
  full = full.trim() || "I'm here. Take your time.";
  body.textContent = full;
  state.messages.push({ role: 'assistant', text: full });
  persistChat();
  state.busy = false;
  if (!settings.speakReplies || !voice.speaking) setOrb('idle');
}

$('#composer').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#input').value;
  $('#input').value = '';
  handleUser(v);
});

// ---------------------------------------------------------------------------
// Help / crisis UI
// ---------------------------------------------------------------------------
function helpCard(name, sub, { phone, sms, smsBody, url, emergency: isEm } = {}) {
  const acts = el('div', { class: 'acts' });
  if (phone) acts.append(el('a', { href: telHref(phone) }, 'Call'));
  if (sms) acts.append(el('a', { href: smsHref(sms, smsBody) }, 'Text'));
  if (url) acts.append(el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Open'));
  return el('div', { class: `help-card${isEm ? ' emergency' : ''}` },
    el('div', { class: 'meta' }, el('b', {}, name), sub ? el('small', {}, sub) : null),
    acts);
}

function contactMessage() {
  return store.get('contactMsg', DEFAULT_CONTACT_MSG);
}

function showHelp(mode = 'normal') {
  const imminent = mode === 'imminent';
  $('#helpTitle').textContent = imminent ? 'Your safety matters most right now' : 'Talk to a real person';
  $('#helpIntro').textContent = imminent
    ? "Please reach a person now. If you've taken something or hurt yourself, call emergency services."
    : 'Free, confidential support. You can call or text right now.';

  const body = $('#helpBody');
  body.replaceChildren();
  body.append(helpCard(`Emergency: ${emergency()}`, 'Immediate danger, medical emergency', { phone: emergency(), emergency: true }));

  const lines = linesFor(country());
  if (lines.length) {
    body.append(el('div', { class: 'help-group' }, el('h3', {}, `Crisis lines in ${countryName()}`),
      lines.map((l) => helpCard(l.name, [l.display || l.phone, l.hours].filter(Boolean).join(' · '), l))));
  } else {
    body.append(el('div', { class: 'help-group' }, el('h3', {}, 'Crisis lines'),
      helpCard(EU_WIDE.directory.name, 'Choose your country in Settings for local numbers', { url: EU_WIDE.directory.url })));
  }

  const contacts = store.get('contacts', []);
  if (contacts.length) {
    body.append(el('div', { class: 'help-group' }, el('h3', {}, 'Your trusted people'),
      contacts.map((c) => helpCard(c.name, c.phone, { phone: c.phone, sms: c.phone, smsBody: contactMessage() }))));
  } else {
    body.append(el('div', { class: 'help-group' }, el('h3', {}, 'Someone you trust'),
      el('p', { class: 'muted small' }, 'A friend or family member can help too. ',
        el('a', { href: '#', onclick: (e) => { e.preventDefault(); openDlg('contactsDlg'); } }, 'Add trusted people'))));
  }

  const plan = store.get('plan', EMPTY_PLAN);
  const hasPlan = Object.values(plan).some((v) => v && v.trim());
  const group = el('div', { class: 'help-group' }, el('h3', {}, 'More'));
  if (hasPlan) group.append(el('button', { type: 'button', class: 'btn-quiet wide', onclick: () => openDlg('planDlg') }, 'Open my safety plan'));
  group.append(helpCard(EU_WIDE.youth.name, `${EU_WIDE.youth.display} · ${EU_WIDE.youth.note}`, { phone: EU_WIDE.youth.phone }));
  group.append(helpCard('Breathe with Psy', 'A minute to slow down', {}));
  group.lastChild.querySelector('.acts').append(el('a', { href: '#', onclick: (e) => { e.preventDefault(); openDlg('breatheDlg'); } }, 'Start'));
  body.append(group);
  body.append(el('p', { class: 'muted small' }, `Numbers last reviewed ${LAST_REVIEWED}. If a number doesn't work, call ${emergency()}.`));

  openDlg('helpDlg');
}

function showCrisisBar() {
  const bar = $('#crisisBar');
  const acts = $('#crisisBarActions');
  acts.replaceChildren();
  const line = primaryLine(country());
  if (line) acts.append(el('a', { href: telHref(line.phone) }, `Call ${line.display || line.phone}`));
  acts.append(el('a', { href: telHref(emergency()) }, emergency()));
  const contacts = store.get('contacts', []);
  if (contacts[0]) acts.append(el('a', { href: smsHref(contacts[0].phone, contactMessage()) }, `Text ${contacts[0].name}`));
  acts.append(el('button', { type: 'button', onclick: () => showHelp() }, 'More'));
  bar.hidden = false;
}

$('#helpBtn').addEventListener('click', () => showHelp());

// ---------------------------------------------------------------------------
// Dialog plumbing
// ---------------------------------------------------------------------------
document.querySelectorAll('dialog').forEach((d) => {
  d.addEventListener('click', (e) => {
    if (e.target.closest('.close')) d.close();
    else if (e.target === d && d.id !== 'onboardDlg') d.close(); // backdrop
  });
  d.addEventListener('cancel', (e) => { if (d.id === 'onboardDlg') e.preventDefault(); });
});
$('#menuBtn').addEventListener('click', () => openDlg('menuDlg'));
$('#menuDlg').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-open],button[data-action]');
  if (!b) return;
  if (b.dataset.open) openDlg(b.dataset.open);
  if (b.dataset.action === 'newChat') {
    $('#menuDlg').close();
    newChat();
  }
});

function newChat() {
  voice.cancelSpeech();
  state.messages = [];
  state.crisisLevel = LEVEL.NONE;
  persistChat();
  $('#crisisBar').hidden = true;
  resetProvider();
  renderLog();
  greet();
}

function greet() {
  const line = OPENING_LINES[Math.floor(Math.random() * OPENING_LINES.length)];
  addBubble('assistant', line);
  state.messages.push({ role: 'assistant', text: line });
}

// ---------------------------------------------------------------------------
// Country selects
// ---------------------------------------------------------------------------
function fillCountrySelect(sel) {
  sel.replaceChildren(...Object.entries(COUNTRIES)
    .sort((a, b) => (a[0] === 'OTHER') - (b[0] === 'OTHER') || a[1].name.localeCompare(b[1].name))
    .map(([code, c]) => el('option', { value: code }, c.name)));
  sel.value = settings.country || guessCountry();
}

// ---------------------------------------------------------------------------
// Provider radio cards (onboarding + settings)
// ---------------------------------------------------------------------------
async function renderProviderCards(container, name, geminiFields) {
  const status = await chromeAIStatus();
  const chromeBadge = { available: 'Ready', downloadable: 'One-time download', downloading: 'Downloading', unavailable: 'Not available here' }[status];
  const options = [
    { id: 'chrome', title: 'On-device (Chrome built-in AI)', desc: 'Most private: nothing leaves your device. Uses Gemini Nano in desktop Chrome.', badge: chromeBadge, disabled: status === 'unavailable' },
    { id: 'gemini', title: 'Google Gemini (your API key)', desc: 'Smarter replies. Your messages are sent to Google to generate responses.' },
    { id: 'offline', title: 'Basic mode', desc: 'No AI model. Simple listening, exercises and all safety features.' },
  ];
  container.replaceChildren(...options.map((o) => el('label', { class: 'radio-card' },
    el('input', { type: 'radio', name, value: o.id, checked: settings.provider === o.id, disabled: o.disabled }),
    el('div', {}, el('b', {}, o.title, o.badge ? el('span', { class: 'badge' }, o.badge) : null), el('span', {}, o.desc)))));
  if (status === 'unavailable' && settings.provider === 'chrome') {
    const fallback = container.querySelector(`input[value="${settings.geminiKey ? 'gemini' : 'offline'}"]`);
    fallback.checked = true;
  }
  const sync = () => { geminiFields.hidden = container.querySelector('input:checked')?.value !== 'gemini'; };
  container.addEventListener('change', sync);
  sync();
}

// ---------------------------------------------------------------------------
// Onboarding
// ---------------------------------------------------------------------------
function showStep(n) {
  document.querySelectorAll('.onboard-step').forEach((s) => { s.hidden = s.dataset.step !== String(n); });
}

async function onboarding() {
  fillCountrySelect($('#obCountry'));
  showStep(1);
  $('#onboardDlg').showModal();
  $('#ackBox').addEventListener('change', (e) => { $('#ob1Next').disabled = !e.target.checked; });
  $('#ob1Next').addEventListener('click', () => showStep(2));
  $('#ob2Next').addEventListener('click', async () => {
    settings.country = $('#obCountry').value;
    await renderProviderCards($('#obProvider'), 'obProv', $('#obGeminiFields'));
    showStep(3);
  });
  $('#ob3Next').addEventListener('click', () => {
    settings.provider = $('#obProvider input:checked')?.value || 'offline';
    settings.geminiKey = $('#obGeminiKey').value.trim();
    settings.onboarded = true;
    saveSettings(settings);
    $('#onboardDlg').close();
    greet();
    // Start preparing the model now, while we still have a user gesture
    // (Chrome requires one to begin the one-time on-device model download).
    ensureProvider().catch(() => {});
  });
}

// ---------------------------------------------------------------------------
// Safety plan
// ---------------------------------------------------------------------------
onOpen('planDlg', async () => {
  const plan = store.get('plan', EMPTY_PLAN);
  for (const [k, v] of Object.entries(plan)) { const f = $('#planForm').elements[k]; if (f) f.value = v; }
});
$('#planForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const plan = Object.fromEntries(Object.keys(EMPTY_PLAN).map((k) => [k, e.target.elements[k].value]));
  store.set('plan', plan);
  $('#planDlg').close();
  notice('Safety plan saved on this device.');
});

// ---------------------------------------------------------------------------
// Trusted contacts
// ---------------------------------------------------------------------------
function renderContacts() {
  const contacts = store.get('contacts', []);
  $('#contactList').replaceChildren(...contacts.map((c, i) => el('li', {},
    el('div', {}, el('b', {}, c.name), el('div', { class: 'muted small' }, c.phone)),
    el('div', { class: 'acts' },
      el('a', { href: smsHref(c.phone, contactMessage()) }, 'Text'),
      el('a', { href: telHref(c.phone) }, 'Call'),
      el('button', { type: 'button', 'aria-label': `Remove ${c.name}`, onclick: () => {
        const next = store.get('contacts', []); next.splice(i, 1); store.set('contacts', next); renderContacts();
      } }, '✕')))));
  $('#contactMsg').value = contactMessage();
}
onOpen('contactsDlg', () => { renderContacts(); });
$('#contactForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const contacts = store.get('contacts', []);
  contacts.push({ name: f.name.value.trim(), phone: f.phone.value.trim() });
  store.set('contacts', contacts);
  e.target.reset();
  renderContacts();
});
$('#contactMsg').addEventListener('change', (e) => store.set('contactMsg', e.target.value.trim() || DEFAULT_CONTACT_MSG));

// ---------------------------------------------------------------------------
// Breathing (4 in / 6 out)
// ---------------------------------------------------------------------------
let breatheTimer = null;
function stopBreathe() {
  clearTimeout(breatheTimer); breatheTimer = null;
  $('#breatheCircle').className = 'breathe-circle';
  $('#breatheText').textContent = 'Ready';
  $('#breatheStart').textContent = 'Start';
  voice.cancelSpeech();
}
$('#breatheStart').addEventListener('click', () => {
  if (breatheTimer) { stopBreathe(); return; }
  $('#breatheStart').textContent = 'Stop';
  let cycles = 0;
  const say = (t) => { if ($('#breatheVoice').checked) voice.speak(t); };
  const inhale = () => {
    if (cycles++ >= 6) { stopBreathe(); $('#breatheText').textContent = 'Well done'; say('Well done. Notice how your body feels now.'); return; }
    $('#breatheCircle').className = 'breathe-circle in';
    $('#breatheText').textContent = 'Breathe in';
    say('Breathe in');
    breatheTimer = setTimeout(exhale, 4000);
  };
  const exhale = () => {
    $('#breatheCircle').className = 'breathe-circle out';
    $('#breatheText').textContent = 'Breathe out';
    say('And slowly out');
    breatheTimer = setTimeout(inhale, 6000);
  };
  inhale();
});
$('#breatheDlg').addEventListener('close', stopBreathe);

// ---------------------------------------------------------------------------
// Grounding 5-4-3-2-1
// ---------------------------------------------------------------------------
const GROUND = [
  ['5', 'Look around. Name five things you can see.'],
  ['4', 'Notice four things you can feel: your feet on the floor, the chair, your clothes.'],
  ['3', 'Listen. Name three things you can hear.'],
  ['2', 'Notice two things you can smell, or two smells you like.'],
  ['1', 'Notice one thing you can taste, or take one slow breath.'],
  ['✓', "You're here, right now. Take a moment to notice how you feel."],
];
let groundIdx = 0;
function renderGround() {
  const [n, t] = GROUND[groundIdx];
  $('#groundNum').textContent = n;
  $('#groundText').textContent = t;
  $('#groundBack').disabled = groundIdx === 0;
  $('#groundNext').textContent = groundIdx === GROUND.length - 1 ? 'Done' : 'Next';
  if (settings.speakReplies) { voice.cancelSpeech(); voice.speak(t); }
}
onOpen('groundDlg', () => { { groundIdx = 0; renderGround(); } });
$('#groundNext').addEventListener('click', () => {
  if (groundIdx === GROUND.length - 1) { $('#groundDlg').close(); return; }
  groundIdx++; renderGround();
});
$('#groundBack').addEventListener('click', () => { if (groundIdx > 0) { groundIdx--; renderGround(); } });
$('#groundDlg').addEventListener('close', () => voice.cancelSpeech());

// ---------------------------------------------------------------------------
// Check-ins
// ---------------------------------------------------------------------------
const MOODS = [['😞', 'Very low'], ['😕', 'Low'], ['😐', 'Okay'], ['🙂', 'Good'], ['😊', 'Great']];
const FEELINGS = ['Anxious', 'Sad', 'Lonely', 'Angry', 'Tired', 'Numb', 'Overwhelmed', 'Calm', 'Hopeful', 'Grateful', 'Stressed', 'Ashamed'];
let checkin = { mood: null, feelings: new Set() };

function renderCheckin() {
  checkin = { mood: null, feelings: new Set() };
  $('#checkinNote').value = '';
  $('#checkinSave').disabled = true;
  $('#moods').replaceChildren(...MOODS.map(([face, label], i) => el('button', {
    type: 'button', role: 'radio', 'aria-checked': 'false',
    onclick: (e) => {
      checkin.mood = i + 1;
      $('#moods').querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', 'false'));
      e.currentTarget.setAttribute('aria-checked', 'true');
      $('#checkinSave').disabled = false;
    },
  }, el('span', { class: 'face' }, face), label)));
  $('#feelChips').replaceChildren(...FEELINGS.map((f) => el('button', {
    type: 'button', 'aria-pressed': 'false',
    onclick: (e) => {
      const on = !checkin.feelings.has(f);
      on ? checkin.feelings.add(f) : checkin.feelings.delete(f);
      e.currentTarget.setAttribute('aria-pressed', String(on));
    },
  }, f)));
  renderCheckinHistory();
}

function renderCheckinHistory() {
  const all = store.get('checkins', []);
  const recent = all.slice(-14);
  const box = $('#checkinHistory');
  box.replaceChildren();
  if (!recent.length) return;
  box.append(el('h3', {}, 'Your last check-ins'),
    el('div', { class: 'bars', 'aria-label': 'Mood over recent check-ins' },
      recent.map((c) => {
        const bar = el('span', { title: `${new Date(c.at).toLocaleDateString()}: ${MOODS[c.mood - 1][1]}` });
        bar.style.height = `${c.mood * 20}%`; // CSSOM, allowed by the CSP
        return bar;
      })));
  const last7 = all.slice(-7);
  const avg = last7.reduce((s, c) => s + c.mood, 0) / last7.length;
  if (last7.length >= 5 && avg <= 2) {
    box.append(el('div', { class: 'nudge' },
      "Your mood has been low for a while. That's often a good time to talk with a professional, like your GP or a therapist. ",
      el('a', { href: '#', onclick: (e) => { e.preventDefault(); openDlg('findDlg'); } }, 'Find support')));
  }
}

onOpen('checkinDlg', () => { renderCheckin(); });
$('#checkinSave').addEventListener('click', () => {
  const all = store.get('checkins', []);
  all.push({ at: Date.now(), mood: checkin.mood, feelings: [...checkin.feelings], note: $('#checkinNote').value.trim() });
  store.set('checkins', all.slice(-365));
  store.set('lastCheckin', new Date().toDateString());
  const mood = checkin.mood;
  const feelings = [...checkin.feelings];
  $('#checkinDlg').close();
  notice('Check-in saved on this device.');
  // A low check-in or a heavy note goes through the same safety path as chat.
  const note = $('#checkinNote').value.trim();
  if (mood <= 2 || note) {
    const msg = `Check-in: I'm feeling ${MOODS[mood - 1][1].toLowerCase()}${feelings.length ? ` (${feelings.join(', ').toLowerCase()})` : ''}.${note ? ` ${note}` : ''}`;
    handleUser(msg);
  }
});

// ---------------------------------------------------------------------------
// Find a therapist
// ---------------------------------------------------------------------------
onOpen('findDlg', async () => {
  const body = $('#findBody');
  body.replaceChildren(
    el('p', { class: 'muted' }, "Psy can help you think things through, but a trained human can do much more. Here's where to start."),
    ...FIND_HELP.map((f) => el('div', { class: 'find-item' },
      f.url ? el('a', { href: f.url, target: '_blank', rel: 'noopener noreferrer' }, el('b', {}, f.name)) : el('b', {}, f.name),
      el('p', {}, f.note))),
    el('div', { class: 'find-item' }, el('b', {}, 'Not sure what to say?'),
      el('p', {}, '"I\'ve been feeling [low / anxious / not myself] for [how long], and it\'s affecting [sleep / work / relationships]. I\'d like to talk to someone about it."')),
    el('button', { type: 'button', class: 'btn-quiet wide', onclick: () => {
      $('#findDlg').close();
      handleUser("I think I'd like to talk to a real therapist. Can you help me think about how to start?");
    } }, 'Talk it through with Psy first'),
  );
});

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
function fillVoices() {
  const sel = $('#setVoice');
  const vs = voice.voices();
  sel.replaceChildren(el('option', { value: '' }, 'Automatic'),
    ...vs.map((v) => el('option', { value: v.name }, `${v.name} (${v.lang})${v.localService ? '' : ' · online'}`)));
  sel.value = settings.voiceName || '';
}
if (voice.canSpeak) speechSynthesis.addEventListener?.('voiceschanged', fillVoices);

onOpen('settingsDlg', async () => {
  fillCountrySelect($('#setCountry'));
  await renderProviderCards($('#setProvider'), 'setProv', $('#setGeminiFields'));
  $('#setGeminiKey').value = settings.geminiKey;
  $('#setGeminiModel').value = settings.geminiModel;
  $('#setSpeak').checked = settings.speakReplies;
  $('#setHandsFree').checked = settings.handsFree;
  $('#setRemember').checked = settings.rememberChats;
  $('#setRate').value = settings.voiceRate;
  fillVoices();
  $('#voicePrivacy').textContent = !voice.canListen
    ? 'Voice input is not supported in this browser.'
    : voice.onDevice
      ? 'Voice input is processed on this device.'
      : 'Note: in some browsers (including Chrome), voice input may be processed by the browser maker\'s servers. Type instead if you prefer full privacy.';
});

$('#settingsDlg').addEventListener('close', () => {
  const prevProvider = `${settings.provider}|${settings.geminiKey}|${settings.geminiModel}|${settings.country}`;
  settings.country = $('#setCountry').value;
  settings.provider = $('#setProvider input:checked')?.value || settings.provider;
  settings.geminiKey = $('#setGeminiKey').value.trim();
  settings.geminiModel = $('#setGeminiModel').value.trim() || 'gemini-2.5-flash';
  settings.speakReplies = $('#setSpeak').checked;
  settings.handsFree = $('#setHandsFree').checked;
  settings.rememberChats = $('#setRemember').checked;
  settings.voiceRate = parseFloat($('#setRate').value);
  settings.voiceName = $('#setVoice').value || null;
  voice.rate = settings.voiceRate;
  voice.voiceName = settings.voiceName;
  saveSettings(settings);
  if (!settings.rememberChats) store.remove('chat'); else persistChat();
  if (prevProvider !== `${settings.provider}|${settings.geminiKey}|${settings.geminiModel}|${settings.country}`) resetProvider();
  if (!$('#crisisBar').hidden) showCrisisBar();
});

$('#wipeBtn').addEventListener('click', async () => {
  if (!confirm('Delete all HearMePsy data on this device? This includes check-ins, your safety plan, trusted people, settings and conversations. This cannot be undone.')) return;
  await store.wipeAll();
  if ('caches' in globalThis) { for (const k of await caches.keys()) await caches.delete(k); }
  location.reload();
});

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  setOrb('idle');
  if (!settings.onboarded) { onboarding(); return; }
  if (state.messages.length) renderLog(); else greet();
  // Gentle daily check-in prompt (once per day, never pushy).
  if (store.get('lastCheckin') !== new Date().toDateString() && store.get('checkins', []).length) {
    notice('Want to do a quick check-in today? It\'s in the menu.', 8000);
  }
}

boot();
