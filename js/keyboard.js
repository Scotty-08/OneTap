// Keyboard designs, and a simulator that works out how long each would take.
import { leaf, group, linear, rowColumn, huffman, costs } from './scan.js';

// How often each character appears in everyday English, per thousand.
export const FREQ = {
  ' ': 182, e: 102, t: 75, a: 65, o: 62, i: 57, n: 57, s: 51, r: 50, h: 50, l: 33, d: 33, u: 23,
  c: 22, m: 20, f: 20, w: 17, g: 16, y: 14, p: 15, b: 13, v: 8, k: 6, x: 1, j: 1, q: 1, z: 1,
};

export const LAYOUTS = {
  abc: 'abcdefghijklmnopqrstuvwxyz ',
  qwerty: 'qwertyuiopasdfghjklzxcvbnm ',
  frequency: null,
};

export const charLeaf = (c) => leaf(c === ' ' ? 'space' : c, { type: 'char', c }, FREQ[c] || 1);

/**
 * In a grid, the cell at row r, column c costs r + c + 2 steps. Putting the most
 * common letters in the cheapest cells gives the lowest possible average.
 */
export function optimizedOrder(columns) {
  const letters = Object.keys(FREQ).sort((a, b) => FREQ[b] - FREQ[a]);
  const cells = letters.map((_, i) => ({ i, cost: Math.floor(i / columns) + (i % columns) }));
  cells.sort((a, b) => a.cost - b.cost || a.i - b.i);
  const grid = new Array(letters.length);
  letters.forEach((letter, n) => { grid[cells[n].i] = letter; });
  return grid.join('');
}

export const COLUMNS = 6;

export function buildKeyboard({ method, layout, suggestions = [], extras = [] }) {
  const order = LAYOUTS[layout] ?? optimizedOrder(COLUMNS);
  const keys = [...order].map(charLeaf);
  const words = suggestions.map((w) => leaf(w, { type: 'word', w }, 90));
  const tools = extras.map(([label, value]) => leaf(label, value, 8));
  if (method === 'huffman') return huffman([...words, ...keys, ...tools]);
  const all = [...keys, ...tools];
  if (method === 'linear') return linear([...words, ...all]);
  const grid = rowColumn(all, COLUMNS);
  if (!words.length) return grid;
  return group([group(words, 'words'), ...grid.children], 'all'); // suggestions come first
}

/**
 * Plays out typing `phrase` on a design and totals the cost. A perfect user is
 * assumed, which makes designs comparable.
 */
export function simulate(phrase, { method, layout, predictor = null }) {
  const target = phrase.toLowerCase();
  let typed = '';
  let steps = 0;
  let presses = 0;
  let cache = null;
  while (typed.length < target.length) {
    const suggestions = predictor ? predictor.suggest(typed, 4) : [];
    let tree = cache;
    if (!tree || predictor) tree = buildKeyboard({ method, layout, suggestions });
    if (!predictor) cache = tree;
    const table = [...costs(tree)];
    const find = (test) => table.find(([v]) => test(v))?.[1];
    const start = typed.length - (typed.match(/[a-z']*$/)[0].length);
    const word = target.slice(start).split(' ')[0];
    const offered = word && suggestions.includes(word) ? find((v) => v.type === 'word' && v.w === word) : null;
    const char = find((v) => v.type === 'char' && v.c === target[typed.length]);
    if (!char) throw new Error(`Cannot type "${target[typed.length]}"`);
    // Take the word only if it beats spelling out the rest of it.
    const left = word.length - (typed.length - start);
    if (offered && (left > 1 || offered.steps < char.steps)) {
      typed = `${target.slice(0, start)}${word} `;
      steps += offered.steps;
      presses += offered.presses;
    } else {
      typed += target[typed.length];
      steps += char.steps;
      presses += char.presses;
    }
  }
  return { steps, presses };
}
