import { Predictor } from './predict.js';
import { CORPUS, PHRASES } from './corpus.js';
import { Scanner, Pacer, leaf, rowColumn, linear } from './scan.js';
import { buildKeyboard, simulate } from './keyboard.js';
import { Hop } from './game.js';

const $ = (id) => document.getElementById(id);
const predictor = new Predictor(CORPUS);
const pacer = new Pacer(900);
const settings = { method: 'rowcol', layout: 'frequency', predict: true };
const room = { light: false, fan: false, door: false };
const TARGET = 'thank you';

let app = 'home';
let text = '';
let presses = 0;
let running = false;
let timer = null;
let stepStarted = 0;
let hop = null;
let challenge = null;
let scores = [];

const back = () => leaf('Home', { type: 'go', app: 'home' });
const item = (label, value) => leaf(label, value);

function treeFor(name) {
  if (name === 'home') {
    return rowColumn([
      item('Write', { type: 'go', app: 'write' }), item('Quick phrases', { type: 'go', app: 'phrases' }),
      item('Room controls', { type: 'go', app: 'room' }), item('Play a game', { type: 'go', app: 'game' }),
    ], 2);
  }
  if (name === 'phrases') {
    return rowColumn([...PHRASES.map((p) => item(p, { type: 'say', text: p })), back()], 3);
  }
  if (name === 'room') {
    return linear([
      item('Light', { type: 'toggle', key: 'light' }), item('Fan', { type: 'toggle', key: 'fan' }),
      item('Door', { type: 'toggle', key: 'door' }), back(),
    ]);
  }
  if (name === 'over') return linear([item('Play again', { type: 'go', app: 'game' }), back()]);
  const extras = [['delete', { type: 'delete' }], ['speak', { type: 'speak' }], ['clear', { type: 'clear' }], ['home', { type: 'go', app: 'home' }]];
  return buildKeyboard({ ...settings, suggestions: settings.predict ? predictor.suggest(text, 4) : [], extras });
}

const scanner = new Scanner(treeFor('home'), select);

function open(name) {
  hop?.stop();
  hop = null;
  app = name;
  scanner.load(treeFor(name === 'game' ? 'over' : name));
  render();
  if (name === 'game') {
    hop = new Hop($('screen').querySelector('canvas'), () => { app = 'over'; scanner.load(treeFor('over')); render(); schedule(); });
    if (running) hop.start();
  }
}

function speak(words) {
  if (!('speechSynthesis' in window) || !words.trim()) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(words));
}

function select(value) {
  if (value.type === 'go') return open(value.app);
  if (value.type === 'say') speak(value.text), (text = value.text);
  if (value.type === 'toggle') room[value.key] = !room[value.key];
  if (value.type === 'speak') speak(text);
  if (value.type === 'char') text += value.c;
  if (value.type === 'word') text = text.replace(/[a-z']*$/, '') + value.w + ' ';
  if (value.type === 'delete') { text = text.slice(0, -1); pacer.mistake(); }
  if (value.type === 'clear') text = '';
  if (app === 'write') scanner.load(treeFor('write'));
  render();
  checkChallenge();
}

// ----- drawing the screen from the tree -----

function element(node) {
  const div = document.createElement('div');
  if (node.children) {
    div.className = 'group';
    node.children.forEach((c) => div.append(element(c)));
  } else {
    div.className = 'key';
    div.textContent = node.label;
  }
  node.el = div;
  return div;
}

const NAMES = { home: 'Home', write: 'Write', phrases: 'Quick phrases', room: 'Room controls', game: 'Hop', over: 'Hop: game over' };

function render() {
  const screen = $('screen');
  $('where').textContent = NAMES[app];
  $('output').textContent = text;
  $('output').hidden = !['write', 'phrases'].includes(app);
  if (app === 'game') {
    screen.innerHTML = '<canvas width="640" height="260" aria-label="Jumping game"></canvas><p>One press jumps.</p>';
    return;
  }
  screen.replaceChildren(element(scanner.tree));
  if (app === 'room') {
    const panel = document.createElement('div');
    panel.className = 'room';
    panel.innerHTML = [['light', '💡', '🌑', 'On', 'Off'], ['fan', '🌀', '➖', 'Spinning', 'Still'], ['door', '🚪', '🔒', 'Open', 'Locked']]
      .map(([k, a, b, yes, no]) => `<div>${room[k] ? a : b}<small>${k}: ${room[k] ? yes : no}</small></div>`).join('');
    screen.prepend(panel);
  }
  highlight();
}

function highlight() {
  if (app === 'game') return;
  document.querySelectorAll('.on, .open').forEach((e) => e.classList.remove('on', 'open'));
  if (!running) return;
  if (scanner.node !== scanner.tree) scanner.node.el?.classList.add('open');
  scanner.current.el?.classList.add('on');
}

function schedule() {
  clearTimeout(timer);
  if (!running || app === 'game') return;
  stepStarted = performance.now();
  timer = setTimeout(() => {
    if (scanner.step()) pacer.mistake();
    showSpeed();
    highlight();
    schedule();
  }, scanner.index === 0 ? pacer.ms * 1.4 : pacer.ms); // a little longer on the first item
}

function setRunning(on) {
  running = on;
  $('start').textContent = on ? 'Pause' : 'Start scanning';
  if (on) hop?.start(); else hop?.stop();
  highlight();
  schedule();
}

function press() {
  if (!running) return setRunning(true);
  presses++;
  if (challenge) challenge.presses++;
  $('stats').textContent = `${presses} press${presses === 1 ? '' : 'es'}`;
  if (app === 'game') return hop.jump();
  pacer.press(performance.now() - stepStarted);
  showSpeed();
  scanner.press();
  highlight();
  schedule();
}

function showSpeed() {
  $('speed').value = pacer.ms;
  $('speedOut').textContent = `${(pacer.ms / 1000).toFixed(2)} s`;
}

// ----- challenge -----

function startRound() {
  const round = scores.length === 1 ? 2 : 1;
  if (round === 1) { scores = []; $('results').textContent = ''; }
  Object.assign(settings, round === 1 ? { method: 'rowcol', layout: 'abc', predict: false } : { method: 'rowcol', layout: 'frequency', predict: true });
  syncControls();
  text = '';
  challenge = { round, presses: 0, started: performance.now() };
  $('challenge').hidden = false;
  $('challenge').textContent = `Round ${round}: type "${TARGET}"`;
  open('write');
  setRunning(true);
  $('start').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function checkChallenge() {
  if (!challenge || text.trim().toLowerCase() !== TARGET) return;
  scores.push({ seconds: (performance.now() - challenge.started) / 1000, presses: challenge.presses });
  const lines = scores.map((s, i) => `<p><b>Round ${i + 1}:</b> ${s.seconds.toFixed(1)} seconds, ${s.presses} presses</p>`);
  if (scores.length === 2) {
    const ratio = scores[0].seconds / scores[1].seconds;
    lines.push(`<p><b>${ratio >= 1 ? `${ratio.toFixed(1)} times faster` : 'Round 1 won that time'}.</b></p>`);
  }
  $('results').innerHTML = lines.join('');
  $('challenge').textContent = scores.length === 1 ? 'Round 1 done. Now start round 2.' : 'Challenge complete.';
  $('try').textContent = scores.length === 1 ? 'Start round 2' : 'Play again';
  challenge = null;
  setRunning(false);
}

// ----- simulator -----

function compare() {
  const phrase = $('phrase').value.toLowerCase().replace(/[^a-z ]/g, '').replace(/ +/g, ' ').trim();
  if (!phrase) { $('table').innerHTML = '<tr><td>Type a phrase using the letters A to Z.</td></tr>'; return; }
  const rows = [];
  for (const [method, methodName] of [['linear', 'One at a time'], ['rowcol', 'Row, then letter'], ['huffman', 'Huffman tree']]) {
    for (const [layout, layoutName] of method === 'huffman' ? [['frequency', 'by frequency']] : [['abc', 'ABC'], ['frequency', 'optimized']]) {
      for (const predict of [false, true]) {
        const r = simulate(phrase, { method, layout, predictor: predict ? predictor : null });
        rows.push({ name: `${methodName}, ${layoutName}${predict ? ', with prediction' : ''}`, ...r });
      }
    }
  }
  rows.sort((a, b) => a.steps - b.steps);
  const max = rows.at(-1).steps;
  $('table').innerHTML = rows.map((r) => `<tr><td>${r.name}</td><td class="barcell"><div class="fill" style="width:${(100 * r.steps) / max}%"></div></td><td>${Math.round(r.steps * 0.9)} s</td><td>${r.presses} presses</td></tr>`).join('');
}

function syncControls() {
  $('method').value = settings.method;
  $('layout').value = settings.layout;
  $('predict').checked = settings.predict;
}

for (const id of ['method', 'layout', 'predict']) {
  $(id).addEventListener('change', (e) => {
    settings[id] = id === 'predict' ? e.target.checked : e.target.value;
    open('write');
    schedule();
  });
}
$('auto').addEventListener('change', (e) => { pacer.auto = e.target.checked; });
$('speed').addEventListener('input', (e) => { pacer.set(Number(e.target.value)); showSpeed(); });
$('start').addEventListener('click', () => setRunning(!running));
$('try').addEventListener('click', (e) => { e.target.blur(); startRound(); });
$('switch').addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
$('phrase').addEventListener('input', compare);
addEventListener('keydown', (e) => {
  const typing = e.target.matches('input[type=text], input:not([type]), select');
  if (typing || (e.code !== 'Space' && e.code !== 'Enter')) return;
  if (e.code === 'Enter' && e.target.matches('button:not(#switch)')) return;
  e.preventDefault();
  if (!e.repeat) press();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && running) setRunning(false); });

showSpeed();
render();
compare();
