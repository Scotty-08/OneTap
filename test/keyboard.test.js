import test from 'node:test';
import assert from 'node:assert/strict';
import { Predictor } from '../js/predict.js';
import { CORPUS, PHRASES } from '../js/corpus.js';
import { costs } from '../js/scan.js';
import { FREQ, buildKeyboard, optimizedOrder, simulate, COLUMNS } from '../js/keyboard.js';

test('optimized layout uses every letter once and beats ABC order', () => {
  assert.deepEqual([...optimizedOrder(COLUMNS)].sort(), Object.keys(FREQ).sort());
  const average = (layout) => {
    const table = costs(buildKeyboard({ method: 'rowcol', layout }));
    return [...table].reduce((sum, [v, c]) => sum + c.steps * FREQ[v.c], 0);
  };
  assert.ok(average('frequency') < average('abc'));
  assert.ok(average('frequency') < average('qwerty'));
});

test('improvements cut the time to type everyday phrases by a third or more', () => {
  const p = new Predictor(CORPUS);
  let before = 0;
  let after = 0;
  for (const phrase of PHRASES) {
    before += simulate(phrase, { method: 'rowcol', layout: 'abc' }).steps;
    after += simulate(phrase, { method: 'rowcol', layout: 'frequency', predictor: p }).steps;
  }
  assert.ok(after < before * 0.67, `${after} vs ${before}`);
});
