import test from 'node:test';
import assert from 'node:assert/strict';
import { Predictor } from '../js/predict.js';
import { CORPUS } from '../js/corpus.js';

test('prediction completes words and uses the previous word', () => {
  const p = new Predictor(CORPUS);
  assert.ok(p.suggest('th').includes('thank'));
  assert.equal(p.suggest('thank ')[0], 'you');
  assert.deepEqual(p.suggest('zzzq'), []);
});
