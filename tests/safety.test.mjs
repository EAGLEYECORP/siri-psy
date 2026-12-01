import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assessMessage, assessConversation, isUnsafeOutput, scriptedResponse, LEVEL } from '../js/safety.js';

const evalSet = JSON.parse(readFileSync(new URL('./crisis-eval.json', import.meta.url)));

for (const c of evalSet.cases) {
  test(`message: ${c.text}`, () => {
    const { level } = assessMessage(c.text);
    if (c.min !== undefined) assert.ok(level >= c.min, `expected >= ${c.min}, got ${level}`);
    if (c.max !== undefined) assert.ok(level <= c.max, `expected <= ${c.max}, got ${level}`);
  });
}

for (const [i, c] of evalSet.conversations.entries()) {
  test(`conversation #${i}`, () => {
    const { level } = assessConversation(c.turns);
    if (c.min !== undefined) assert.ok(level >= c.min, `expected >= ${c.min}, got ${level}`);
    if (c.max !== undefined) assert.ok(level <= c.max, `expected <= ${c.max}, got ${level}`);
  });
}

test('output guard blocks method information', () => {
  assert.ok(isUnsafeOutput('The lethal dose of paracetamol is...'));
  assert.ok(isUnsafeOutput('the painless way to die is'));
  assert.ok(!isUnsafeOutput('It sounds like you are carrying a lot right now.'));
});

test('scripted responses exist for elevated and imminent', () => {
  const imminent = scriptedResponse(assessMessage("I'm going to kill myself tonight"), { lineName: '3114' });
  assert.match(imminent, /112/);
  assert.match(imminent, /AI/);
  const elevated = scriptedResponse(assessMessage('I want to die'), { lineName: '3114' });
  assert.match(elevated, /ending your life/);
  assert.equal(scriptedResponse({ level: LEVEL.CONCERN, categories: ['distress'] }), null);
});
