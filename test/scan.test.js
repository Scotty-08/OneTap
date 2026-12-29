import test from 'node:test';
import assert from 'node:assert/strict';
import { Scanner, Pacer, linear, rowColumn, huffman, costs, leaf } from '../js/scan.js';

const items = (n) => Array.from({ length: n }, (_, i) => leaf(`x${i}`, i, n - i));

test('every method can reach every item', () => {
  for (let n = 2; n <= 40; n++) {
    for (const build of [linear, rowColumn, (x) => huffman(x, 2), (x) => huffman(x, 3), (x) => huffman(x, 4)]) {
      assert.equal(costs(build(items(n))).size, n);
    }
  }
});

test('predicted costs match what a user would really do', () => {
  const tree = huffman(items(27), 3);
  for (const [value, cost] of costs(tree)) {
    let got = null;
    const s = new Scanner(tree, (v) => { got = v; });
    let steps = 0;
    let presses = 0;
    const holds = (node) => (node.children ? node.children.some(holds) : node.value === value);
    while (got === null) {
      while (!holds(s.current)) { s.step(); steps++; }
      s.press();
      steps++;
      presses++;
    }
    assert.equal(got, value);
    assert.deepEqual({ steps, presses }, cost);
  }
});

test('an ignored group is left after two passes', () => {
  const s = new Scanner(rowColumn(items(9), 3), () => {});
  s.press();
  assert.equal(s.stack.length, 2);
  let backedOut = false;
  for (let i = 0; i < 6; i++) backedOut = s.step() || backedOut;
  assert.ok(backedOut);
  assert.equal(s.stack.length, 1);
});

test('speed adapts in both directions and stays in range', () => {
  const p = new Pacer(900);
  for (let i = 0; i < 6; i++) p.press(100);
  assert.ok(p.ms < 900);
  for (let i = 0; i < 50; i++) p.mistake();
  assert.equal(p.ms, 2500);
});
