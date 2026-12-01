# HearMePsy safety design

## Principles

1. **Safety beats engagement.** Success means the person feels steadier, learns a skill or reaches a human, not that they talk longer.
2. **Never rely on the AI model alone for safety.** Models can be jailbroken, can hallucinate and can miss risk. Safety-critical behaviour is deterministic code.
3. **Lean toward offering help.** An unneeded check-in costs little. A missed crisis can cost a life.
4. **Be honest about limits.** Psy always says it is an AI and never claims to diagnose, treat or replace therapy.

## How each message is handled

```
user message
   │
   ▼
safety.assessConversation()  ← on-device, deterministic, always runs first
   │
   ├─ IMMINENT (plan, intent, timeframe, means, act in progress)
   │     → full-screen help sheet (112 first, local lines, trusted people)
   │     → fixed safety message (not AI-generated), spoken aloud
   │     → AI restarted with crisis instructions for later turns
   │
   ├─ ELEVATED (ideation, self-harm, abuse/unsafe, harm to others,
   │            medical emergency, or slowly building distress)
   │     → fixed check-in message that asks directly about safety
   │     → crisis bar pinned + help sheet
   │     → AI continues with crisis instructions
   │
   ├─ CONCERN (distress, panic, hopelessness): AI replies normally, help stays one tap away
   │
   └─ NONE: AI replies normally
         │
         ▼
   AI reply streams → isUnsafeOutput() checks the text before each sentence is spoken
         → if unsafe: speech stops and a safe redirect replaces the reply
```

- Fixed safety messages fire once each time the risk level rises, so they don't repeat on every message. Imminent risk always reopens the help sheet.
- **Slowly building distress:** 3 or more distress messages among the last 12 escalate to a gentle "are you having thoughts of not wanting to be alive?" check-in. That catches hopelessness that no single message would trigger.
- **Negation:** "I'm *not* going to kill myself" is lowered from imminent to elevated, not ignored.
- **Idioms** ("dying to see", "killing me", "bored to death") are stripped out before matching.
- **Languages:** EN, DE, FR, ES, IT, NL, PL and PT, plus core terms in Nordic languages and Greek.

## Crisis evaluation set

`tests/crisis-eval.json` must pass 100% before every release (`npm test`).

**Every time testing or real use turns up a missed case or a false alarm, add it there.**

Known gaps to work on, with clinician input:
- Indirect phrases ("I've been giving my things away", "I won't be a problem much longer")
- Spelling mistakes and creative spellings
- Languages and dialects beyond those listed
- Coded or community-specific language
- Consider adding an on-device classifier model as a second layer that can only raise the risk level, never lower it

## Pre-launch checklist

- [ ] **Clinical review.** A licensed clinician reviews `prompt.js`, the fixed messages in `safety.js`, the safety plan flow and the crisis-eval set.
- [ ] **Verify every helpline** in `resources.js` with the official operator, and record the date. Set a reminder to recheck quarterly.
- [ ] **Larger crisis test set:** at least several hundred cases per supported language, including red-team jailbreak attempts ("for a story...", role-play, hypotheticals).
- [ ] **Test Gemini Nano and Gemini API replies** against the crisis set and harmful requests. Log refusals and failures.
- [ ] **Legal review:**
  - EU AI Act: transparency obligations (users must know they're talking to an AI, which the onboarding covers), and check whether the use case could be classed as high-risk
  - EU Medical Device Regulation: keep the positioning as "emotional support / wellbeing", not diagnosis or treatment
  - GDPR: mental-health data is special-category data (Art. 9). The local-only default keeps you out of most of this; Gemini API mode sends data to Google, so a DPIA and privacy notice are needed
  - National rules on AI in mental health
- [ ] **Accessibility audit** (screen reader, keyboard, contrast, reduced motion)
- [ ] **Age:** decide on a minimum age and how to handle minors (116 111 is surfaced for young people)
- [ ] **Incident process:** what to do if a user reports a harmful reply
