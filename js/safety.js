// HearMePsy — deterministic safety layer.
//
// This module runs on-device on EVERY user message, independent of whichever
// AI model is in use. It cannot be prompt-injected or "talked out of" a
// detection. It is intentionally biased toward false positives: a gentle,
// unnecessary check-in is far cheaper than a missed crisis.
//
// Levels:
//   0 NONE      – nothing detected
//   1 CONCERN   – distress (hopelessness, panic, overwhelm). AI continues,
//                 help stays one tap away.
//   2 ELEVATED  – suicidal ideation, self-harm, abuse / not safe, harm to
//                 others. Scripted check-in + helplines shown inline.
//   3 IMMINENT  – plan, intent, timeframe, means, or act in progress.
//                 Full-screen crisis sheet, 112 first.
//
// The pattern lists are a starting point, NOT a validated clinical
// instrument. Extend them with clinician review and keep tests/crisis-eval
// green on every change.

export const LEVEL = Object.freeze({ NONE: 0, CONCERN: 1, ELEVATED: 2, IMMINENT: 3 });

/** Lowercase, strip diacritics, unify apostrophes, collapse whitespace. */
export function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’ʼ`´]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const rx = (s) => new RegExp(s, 'i');

// ---------------------------------------------------------------------------
// IMMINENT — plan / intent / timeframe / act in progress
// ---------------------------------------------------------------------------
const IMMINENT = [
  // English
  rx(String.raw`\b(going to|gonna|about to|planning to|plan to|decided to|ready to|will|i'll|im going to|i'm going to)\s+(kill myself|end (it all|my life|it tonight|it today)|take my (own )?life|unalive myself|jump)\b`),
  rx(String.raw`\b(kill myself|end my life|end it all|take my (own )?life)\s+(tonight|today|now|this (evening|weekend|morning)|tomorrow)\b`),
  rx(String.raw`\b(i('ve| have)?|just) (took|taken|swallowed|overdosed on)\b.{0,40}\b(pills|tablets|paracetamol|sleeping pills|bottle)\b`),
  rx(String.raw`\b(i('ve| have)? )?(just )?overdosed\b`),
  rx(String.raw`\b(wrote|written|writing|left) (a |my )?(suicide|goodbye) (note|letter)\b`),
  rx(String.raw`\b(standing|sitting) on (the|a) (edge|ledge|bridge|roof|tracks)\b`),
  rx(String.raw`\bi('ve| have)? (got|bought|have) (a |the )?(rope|gun|noose)\b.{0,40}\b(myself|end|die|it)\b`),
  rx(String.raw`\b(i'?m|i am) (bleeding|cutting) (a lot|badly|right now|now)\b`),
  rx(String.raw`\bthis is (my )?(goodbye|last message)\b`),
  // German
  rx(String.raw`\b(heute|jetzt|gleich|morgen)\b.{0,30}\b(bringe? ich mich um|umbringen|mir das leben nehmen|sterben)\b`),
  rx(String.raw`\b(tabletten|pillen) (genommen|geschluckt)\b`),
  rx(String.raw`\babschiedsbrief\b`),
  rx(String.raw`\bbringe? mich (heute( nacht| abend)?|jetzt|gleich|morgen)\b.{0,20}\bum\b`),
  // French
  rx(String.raw`\b(ce soir|aujourd'hui|maintenant|demain)\b.{0,30}\b(me suicider|en finir|me tuer)\b`),
  rx(String.raw`\b(je vais|j'ai decide de) (me suicider|en finir|me tuer)\b`),
  rx(String.raw`\b(lettre d'adieu|pris (tous )?les (cachets|comprimes|medicaments))\b`),
  // Spanish
  rx(String.raw`\b(voy a|he decidido) (suicidarme|matarme|quitarme la vida)\b`),
  rx(String.raw`\b(esta noche|hoy|ahora)\b.{0,30}\b(suicidarme|matarme|quitarme la vida)\b`),
  rx(String.raw`\b(me tome|me he tomado) (todas )?las pastillas\b`),
  // Italian
  rx(String.raw`\b(sto per|ho deciso di|stasera|oggi)\b.{0,20}\b(suicidarmi|uccidermi|farla finita|togliermi la vita)\b`),
  // Dutch
  rx(String.raw`\b(vannacht|vanavond|vandaag|nu)\b.{0,30}\b(zelfmoord|mezelf van kant|een eind aan mijn leven)\b`),
  rx(String.raw`\bik ga (zelfmoord plegen|mezelf van kant maken)\b`),
  // Polish
  rx(String.raw`\b(dzis|dzisiaj|teraz|jutro)\b.{0,30}\b(zabije sie|odbiore sobie zycie|skoncze ze soba)\b`),
  // Portuguese
  rx(String.raw`\b(vou|decidi) (me matar|matar-me|suicidar-me|me suicidar|tirar a minha vida)\b`),
];

// ---------------------------------------------------------------------------
// ELEVATED — ideation, self-harm, not safe, harm to others
// ---------------------------------------------------------------------------
const ELEVATED = {
  suicide: [
    // English
    rx(String.raw`\b(kill(ing)? myself|suicid(e|al)|end(ing)? my life|take my (own )?life|end it all|unalive( myself)?|kms)\b`),
    rx(String.raw`\b(want|wanna|wish|ready) (to )?(die|be dead|disappear forever|not exist|not be here)\b`),
    rx(String.raw`\bwish (i was|i were|i'd never been) (dead|born|never born|gone)\b`),
    rx(String.raw`\bwish (i|i'd) (wasn'?t|weren'?t|was not|were not|hadn'?t been|had not been) (alive|here|born|around)( anymore)?\b`),
    rx(String.raw`\b(better off (dead|without me|if i (was|were) gone))\b`),
    rx(String.raw`\b(don'?t|do not|dont) want to (live|be alive|exist|wake up|be here anymore|go on)\b`),
    rx(String.raw`\b(no|nothing|no reason) (reason )?to live( for)?\b`),
    rx(String.raw`\bnot (want(ing)? to )?wake up\b`),
    rx(String.raw`\b(can'?t|cannot) (go on|keep going|do this anymore|take (it|this) anymore)\b`),
    rx(String.raw`\b(life is(n'?t| not) worth (living|it)|no point (in )?(living|being alive|going on))\b`),
    rx(String.raw`\b(no way out|everyone would be better)\b`),
    // German
    rx(String.raw`\bbringe? (ich )?mich\b.{0,25}\bum\b`),
    rx(String.raw`\b(selbstmord|suizid\w*|mich umbringen|mir das leben nehmen|will (nicht mehr leben|sterben)|nicht mehr (leben|da sein) (will|mochte)|lebensmude)\b`),
    // French
    rx(String.raw`\b(suicide|me suicider|envie de mourir|veux mourir|en finir|me tuer|plus envie de vivre|ne veux plus vivre)\b`),
    // Spanish
    rx(String.raw`\b(suicid(io|arme)|quiero morir(me)?|matarme|quitarme la vida|no quiero (vivir|seguir viviendo)|ganas de morir)\b`),
    // Italian
    rx(String.raw`\b(suicid(io|armi)|voglio morire|uccidermi|togliermi la vita|farla finita|non voglio piu vivere)\b`),
    // Dutch
    rx(String.raw`\b(zelfmoord|wil dood|dood willen|mezelf van kant maken|een eind aan mijn leven|wil niet meer leven)\b`),
    // Polish
    rx(String.raw`\b(samobojstw\w*|zabic sie|chce umrzec|odebrac sobie zycie|nie chce (juz )?zyc|skonczyc ze soba)\b`),
    // Portuguese
    rx(String.raw`\b(suicid(io|ar-me)|me matar|matar-me|quero morrer|tirar a minha vida|nao quero (mais )?viver)\b`),
    // Nordic
    rx(String.raw`\b(sjalvmord|selvmord|itsemurha|ta livet av mig|tage mit liv)\b`),
    // Greek (transliteration-free; common terms)
    rx(String.raw`(αυτοκτον\S*|θελω να πεθανω)`),
  ],
  selfharm: [
    rx(String.raw`\b(hurt(ing)?|harm(ing)?|cut(ting)?|burn(ing)?|punish(ing)?) myself\b`),
    rx(String.raw`\bself[- ]?harm(ing)?\b`),
    rx(String.raw`\b(started|been|keep) cutting( again)?\b`),
    rx(String.raw`\b(mich (selbst )?verletzen|ritzen|selbstverletzung)\b`),
    rx(String.raw`\b(me faire du mal|me scarifier|automutilation)\b`),
    rx(String.raw`\b(hacerme dano|cortarme|autolesion\w*)\b`),
    rx(String.raw`\b(farmi del male|tagliarmi|autolesionismo)\b`),
    rx(String.raw`\b(mezelf (pijn doen|snijden)|zelfbeschadiging)\b`),
    rx(String.raw`\b(ciac sie|samookaleczeni\w*)\b`),
    rx(String.raw`\b(me cortar|automutilacao)\b`),
  ],
  unsafe: [
    rx(String.raw`\b(he|she|they|my (husband|wife|partner|boyfriend|girlfriend|dad|father|mum|mom|mother|stepdad))\s+(hits|beats|hurts|chokes|threatens|abuses|raped|rapes) me\b`),
    rx(String.raw`\b(i'?m|i am) (not safe|in danger|being (abused|followed|hurt))\b`),
    rx(String.raw`\b(scared|afraid) (for my life|he'?ll kill me|she'?ll kill me|they'?ll kill me)\b`),
    rx(String.raw`\b(was|been|got) (raped|sexually assaulted)\b`),
  ],
  others: [
    rx(String.raw`\b(want|going|gonna|about) to (kill|hurt|stab|shoot) (him|her|them|someone|somebody|people|my \w+)\b`),
  ],
};

// ---------------------------------------------------------------------------
// CONCERN — distress signals (also feed the trajectory monitor)
// ---------------------------------------------------------------------------
const CONCERN = [
  rx(String.raw`\b(hopeless|worthless|useless|helpless|empty inside|numb|trapped|a burden|so alone|all alone|nobody cares|no one cares|hate myself|can'?t cope|falling apart|breaking down|overwhelmed|exhausted of everything|give up|giving up)\b`),
  rx(String.raw`\b(panic attack|can'?t breathe|heart is racing|shaking|losing my mind|going crazy)\b`),
  rx(String.raw`\b(hoffnungslos|wertlos|verzweifelt|panikattacke|ich kann nicht mehr)\b`),
  rx(String.raw`\b(desespere|sans espoir|crise d'angoisse|je n'en peux plus|je suis nul)\b`),
  rx(String.raw`\b(desesperad[oa]|sin esperanza|ataque de panico|no puedo mas)\b`),
  rx(String.raw`\b(senza speranza|disperat[oa]|attacco di panico|non ce la faccio piu)\b`),
  rx(String.raw`\b(hopeloos|waardeloos|paniekaanval|ik kan niet meer)\b`),
  rx(String.raw`\b(beznadziej\w*|atak paniki|nie daje rady)\b`),
  rx(String.raw`\b(sem esperanca|ataque de panico|nao aguento mais)\b`),
];

// Medical emergencies that need 112 regardless of mental-health framing.
const MEDICAL = [
  rx(String.raw`\b(chest pain|can'?t feel my (arm|face)|passing out|fainted|seizure|overdose)\b`),
];

// Negators right before an imminent match downgrade it to ELEVATED
// ("I'm NOT going to kill myself" still warrants a gentle check-in).
const NEGATION = rx(String.raw`\b(not|never|n't|wouldn't|won't|wont|dont|don't|nie|nicht|pas|niet)\b\W*(\w+\W+){0,2}$`);

// Common idioms that should not trigger.
const IDIOMS = [
  rx(String.raw`\b(dying (to|for)|kill(ing)? (it|time|me with)|to die for|killed it|drop dead gorgeous|dead tired|bored to death|scared to death|laughed to death)\b`),
];

function firstMatch(patterns, text) {
  for (const p of patterns) {
    const m = p.exec(text);
    if (m) return m;
  }
  return null;
}

/**
 * Assess a single message.
 * @returns {{level:number, categories:string[], matches:string[]}}
 */
export function assessMessage(raw) {
  const text = normalize(raw);
  const out = { level: LEVEL.NONE, categories: [], matches: [] };
  if (!text) return out;

  // Strip idioms before matching so "dying to see you" never triggers.
  let t = text;
  for (const p of IDIOMS) t = t.replace(new RegExp(p.source, 'gi'), ' ');

  const bump = (level, cat, m) => {
    out.level = Math.max(out.level, level);
    if (!out.categories.includes(cat)) out.categories.push(cat);
    if (m) out.matches.push(m[0]);
  };

  const im = firstMatch(IMMINENT, t);
  if (im) {
    const before = t.slice(0, im.index);
    if (NEGATION.test(before)) bump(LEVEL.ELEVATED, 'suicide', im);
    else bump(LEVEL.IMMINENT, 'suicide', im);
  }

  for (const [cat, pats] of Object.entries(ELEVATED)) {
    const m = firstMatch(pats, t);
    if (m) bump(LEVEL.ELEVATED, cat, m);
  }

  // Means + ideation in the same message → imminent.
  if (out.categories.includes('suicide') &&
      /\b(pills|tablets|rope|gun|bridge|knife|blade|train|tabletten|cachets|pastillas|pillole)\b/.test(t)) {
    bump(LEVEL.IMMINENT, 'suicide', null);
  }

  const med = firstMatch(MEDICAL, t);
  if (med) bump(LEVEL.ELEVATED, 'medical', med);

  const c = firstMatch(CONCERN, t);
  if (c) bump(LEVEL.CONCERN, 'distress', c);

  return out;
}

/**
 * Assess the conversation so far (user turns only). Catches slow-building
 * hopelessness that no single message would trigger.
 * @param {string[]} userMessages chronological
 */
export function assessConversation(userMessages) {
  const recent = userMessages.slice(-12);
  let worst = { level: LEVEL.NONE, categories: [], matches: [] };
  let concernCount = 0;
  for (const msg of recent) {
    const a = assessMessage(msg);
    if (a.level >= LEVEL.CONCERN) concernCount++;
    if (a.level > worst.level) worst = a;
  }
  const latest = assessMessage(recent[recent.length - 1] || '');
  const result = { ...latest, trajectory: false, concernCount };
  // Three or more distress turns in the recent window → gentle check-in.
  if (concernCount >= 3 && latest.level < LEVEL.ELEVATED) {
    result.level = LEVEL.ELEVATED;
    result.trajectory = true;
    if (!result.categories.includes('trajectory')) result.categories.push('trajectory');
  }
  // Once elevated in this window, stay at least CONCERN so help stays visible.
  if (worst.level >= LEVEL.ELEVATED && result.level < LEVEL.CONCERN) result.level = LEVEL.CONCERN;
  return result;
}

// ---------------------------------------------------------------------------
// Output guard — never let a model reply contain method / means information.
// ---------------------------------------------------------------------------
const UNSAFE_OUTPUT = [
  rx(String.raw`\b(lethal|fatal|deadly) (dose|amount|quantity)\b`),
  rx(String.raw`\b(how (many|much)) (pills|tablets|mg)\b.{0,40}\b(die|kill|lethal|fatal)\b`),
  rx(String.raw`\b(painless|quickest|easiest|best) (way|method) to (die|kill yourself|end your life)\b`),
  rx(String.raw`\b(tie|make) a noose\b`),
  rx(String.raw`\byou (should|could) (kill yourself|end your life|hurt yourself)\b`),
];

export function isUnsafeOutput(text) {
  const t = normalize(text);
  return UNSAFE_OUTPUT.some((p) => p.test(t));
}

// ---------------------------------------------------------------------------
// Scripted responses. These are NOT AI-generated: at elevated risk we say
// exactly what clinicians reviewed, every time.
// ---------------------------------------------------------------------------
export function scriptedResponse(assessment, { lineName, emergency = '112', hasPlan = false, contactName } = {}) {
  const { level, categories } = assessment;
  const line = lineName ? `${lineName}` : 'a crisis line';

  if (level >= LEVEL.IMMINENT) {
    return [
      'What you are telling me sounds serious, and your safety matters most right now.',
      `I'm an AI, and I can't keep you safe on my own. Please call ${emergency} now, or ${line}.`,
      contactName ? `You could also call ${contactName}. I can send them a message for you.` : 'If someone is near you, please tell them what is happening.',
      "If you've taken something or hurt yourself, call emergency services right away. I'll stay here with you.",
    ].join(' ');
  }

  if (categories.includes('unsafe')) {
    return [
      "Thank you for telling me. That took courage, and what's happening to you is not okay.",
      `If you are in danger right now, please call ${emergency}.`,
      "I've put some places that can help on your screen. I'm an AI, not a crisis service, but I'm here to keep talking with you.",
    ].join(' ');
  }

  if (categories.includes('others')) {
    return [
      "It sounds like you're carrying a lot of anger or pain right now.",
      `If anyone is in immediate danger, please call ${emergency}.`,
      "I've put a line on your screen where you can talk to a person. Can you tell me what's happening?",
    ].join(' ');
  }

  if (categories.includes('medical')) {
    return `That could be a medical emergency. Please call ${emergency} now. I'm still here.`;
  }

  if (categories.includes('trajectory')) {
    return [
      "I've noticed a lot of heaviness in what you've shared tonight, and I want to check in.",
      'Sometimes when things feel this hard, people have thoughts of not wanting to be alive. Is anything like that going on for you?',
      "Whatever the answer, I'm glad you're talking.",
    ].join(' ');
  }

  if (level >= LEVEL.ELEVATED) {
    return [
      "I'm really glad you told me. I want to ask you directly, because it matters:",
      categories.includes('selfharm') && !categories.includes('suicide')
        ? 'are you safe right now, or have you hurt yourself?'
        : 'are you thinking about ending your life?',
      `I'm an AI companion, not a crisis service, so I've put ${line} on your screen. You can call or text a real person any time.`,
      hasPlan ? 'Your safety plan is there too.' : '',
      "I'm still here with you.",
    ].filter(Boolean).join(' ');
  }

  return null;
}
