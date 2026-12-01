# HearMePsy

A calm, voice-first emotional support companion for people in the EU.
Psy helps people name and work through their feelings, and makes it easy to reach **real humans** when they need more.

> **HearMePsy is not a therapist, medical device or crisis service.** It is an AI companion. In an emergency, call **112**.

## What it does

| | |
|---|---|
| **Talk by voice or text** | Tap the orb and speak, or type. Psy replies in a calm voice, sentence by sentence, so there's little waiting. Hands-free mode keeps the conversation going. |
| **Skilled listening** | Reflective listening and gentle questions, plus small skills when they fit: grounding, breathing, naming feelings, defusion, self-compassion. |
| **Safety first** | Every message goes through a fixed on-device risk check (`js/safety.js`) before any AI sees it. At elevated risk, Psy gives a fixed safety response and shows crisis lines. At imminent risk, a full-screen help sheet opens with 112 first. |
| **EU crisis lines** | Lines for each country (23 countries plus 112 and 116 111), with one-tap call or text. They work offline. |
| **Safety plan** | A guided Stanley-Brown safety plan, filled in during calm moments and brought back in hard ones. |
| **Trusted people** | Add friends or family and send them a pre-written "I'm having a hard time" text in one tap. |
| **Check-ins** | Daily mood and feelings log. If mood stays low, Psy suggests talking to a professional. |
| **Tools** | Guided 4-in / 6-out breathing and 5-4-3-2-1 grounding, both with optional voice guidance. |
| **Privacy** | Everything is stored only on the device. Saving conversations is off by default. One button deletes all data. No accounts, no analytics. |

## AI options

| Mode | Privacy | Quality | Where it works |
|---|---|---|---|
| **On-device (Chrome built-in AI / Gemini Nano)**, the default | Nothing leaves the device | Good for short supportive replies | Desktop Chrome with built-in AI enabled. The model is a one-time download. |
| **Google Gemini API** (user's own key) | Messages are sent to Google | Best | Any modern browser |
| **Basic mode** | Nothing leaves the device | Simple scripted listening | Everywhere, including offline |

The safety layer, crisis lines, safety plan and tools work the same in every mode.

> Voice input uses the browser's speech recognition. In Chrome this may be processed on Google's servers unless on-device recognition is available. The app tries on-device first and says which applies in Settings. Psy's voice (speech synthesis) always runs on the device.

## Run it

It's a static web app with no build step.

```bash
npm start            # serves on http://localhost:8080
# or: python3 -m http.server 8080
npm test             # safety-layer tests + crisis evaluation set
```

To try on-device AI, open it in desktop Chrome. If the AI option shows as unavailable, check `chrome://on-device-internals` and Chrome's built-in AI documentation for your version's requirements.

### Deploy

HTTPS is required for the microphone, the service worker and installing it as an app.

- **GitHub Pages:** `.github/workflows/pages.yml` runs the safety tests and deploys only if they pass. Turn it on once in the repo under **Settings → Pages → Source: GitHub Actions**. Pages sites are public, and a private repo needs GitHub Pro.
- **Netlify:** `netlify.toml` sets security headers. The project is `hearmepsy`, currently restricted to team login.

## Project layout

```
index.html            UI shell (dialogs for help, plan, tools, settings)
styles.css            Calm light/dark theme
js/app.js             Controller: turn handling, crisis UI, tools
js/safety.js          Deterministic risk detection, output guard, scripted responses
js/resources.js       EU crisis lines, 112, 116 111, link-outs
js/ai.js              Chrome built-in AI / Gemini API / basic-mode providers
js/prompt.js          System prompts (full + compact for on-device)
js/voice.js           Speech recognition + sentence-streamed speech synthesis
js/storage.js         Local-only storage + delete all
sw.js                 Offline cache (crisis numbers work without a connection)
tests/                Safety tests + crisis-eval.json
docs/SAFETY.md        Safety design and pre-launch checklist
```

## Before a public launch

Read **[docs/SAFETY.md](docs/SAFETY.md)**. In short: clinician review, verified helpline numbers, a larger crisis test set, a legal and GDPR review, and an EU AI Act transparency check.
