// The heart of one-switch computing. Every screen is a tree. A highlight steps
// through the children of one node; a press goes into the highlighted child, or
// fires it if it has no children. Every method below is just a different tree.

export const leaf = (label, value, weight = 1) => ({ label, value, weight });
export const group = (children, label) => ({
  label: label ?? children.map((c) => c.label).join(' '),
  children,
  weight: children.reduce((s, c) => s + c.weight, 0),
});

/** One item at a time. */
export const linear = (items) => group(items, 'all');

/** Pick a row, then an item in it. */
export function rowColumn(items, columns = Math.ceil(Math.sqrt(items.length))) {
  const rows = [];
  for (let i = 0; i < items.length; i += columns) {
    const row = items.slice(i, i + columns);
    rows.push(row.length === 1 ? row[0] : group(row));
  }
  return group(rows, 'all');
}

/**
 * Huffman coding, the idea behind zip files: repeatedly merge the rarest items,
 * so common letters end up near the top of the tree and need fewer steps.
 */
export function huffman(items, branches = 3) {
  let nodes = items.map((x) => x);
  if (nodes.length === 1) return group(nodes, 'all');
  // The first merge may be smaller so every later merge is full.
  let take = ((nodes.length - 2) % (branches - 1)) + 2;
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.weight - b.weight);
    const merged = nodes.slice(0, take).reverse(); // heaviest is highlighted first
    nodes = [group(merged), ...nodes.slice(take)];
    take = branches;
  }
  return nodes[0];
}

/** Exact cost of reaching every item: highlight steps waited and presses made. */
export function costs(tree) {
  const out = new Map();
  const visit = (node, steps, presses) => {
    node.children.forEach((child, i) => {
      if (child.children) visit(child, steps + i + 1, presses + 1);
      else out.set(child.value, { steps: steps + i + 1, presses: presses + 1 });
    });
  };
  visit(tree, 0, 0);
  return out;
}

export class Scanner {
  /** `loops` is how many times a group is scanned before stepping back out. */
  constructor(tree, onSelect, loops = 2) {
    this.onSelect = onSelect;
    this.loops = loops;
    this.load(tree);
  }

  load(tree) {
    this.tree = tree;
    this.stack = [tree];
    this.index = 0;
    this.passes = 0;
  }

  get node() { return this.stack[this.stack.length - 1]; }
  get current() { return this.node.children[this.index]; }

  step() {
    this.index++;
    if (this.index < this.node.children.length) return false;
    this.index = 0;
    this.passes++;
    if (this.passes >= this.loops && this.stack.length > 1) {
      this.stack.pop();
      this.passes = 0;
      return true; // gave up on this group: a sign the last press was a mistake
    }
    return false;
  }

  press() {
    const chosen = this.current;
    this.index = 0;
    this.passes = 0;
    if (chosen.children) this.stack.push(chosen);
    else {
      this.stack = [this.tree];
      this.onSelect(chosen.value, chosen);
    }
  }
}

/**
 * Adapts the scan speed to the person. Presses that land early in the highlight
 * mean there is time to spare; late presses and mistakes mean slow down.
 */
export class Pacer {
  constructor(ms = 900) { this.ms = ms; this.auto = true; this.recent = []; }
  press(elapsed) {
    this.recent.push(elapsed / this.ms);
    if (this.recent.length < 6) return;
    const sorted = [...this.recent].sort((a, b) => a - b);
    const slowest = sorted[Math.floor(sorted.length * 0.8)];
    if (this.auto && slowest < 0.45) this.set(this.ms * 0.9);
    else if (this.auto && slowest > 0.75) this.set(this.ms * 1.1);
    this.recent = [];
  }
  mistake() { if (this.auto) this.set(this.ms * 1.12); this.recent = []; }
  set(ms) { this.ms = Math.round(Math.min(2500, Math.max(300, ms))); }
}
