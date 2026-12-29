// Word prediction with no machine learning: a trie for "words starting with..."
// and counts of which word tends to follow which.

class TrieNode {
  constructor() { this.kids = new Map(); this.count = 0; this.best = 0; }
}

export class Predictor {
  constructor(text = '') {
    this.root = new TrieNode();
    this.pairs = new Map(); // previous word -> Map(next word -> count)
    this.learn(text);
  }

  learn(text) {
    for (const sentence of text.toLowerCase().split(/[.!?\n]+/)) {
      let prev = '';
      for (const word of sentence.match(/[a-z']+/g) || []) {
        this.add(word);
        if (!this.pairs.has(prev)) this.pairs.set(prev, new Map());
        const next = this.pairs.get(prev);
        next.set(word, (next.get(word) || 0) + 1);
        prev = word;
      }
    }
  }

  add(word) {
    let node = this.root;
    const path = [node];
    for (const ch of word) {
      if (!node.kids.has(ch)) node.kids.set(ch, new TrieNode());
      node = node.kids.get(ch);
      path.push(node);
    }
    node.count++;
    // Each node remembers the largest count below it, so searches can stop early.
    for (const n of path) n.best = Math.max(n.best, node.count);
  }

  /** The `limit` most frequent words starting with `prefix`. */
  complete(prefix, limit) {
    let node = this.root;
    for (const ch of prefix) {
      node = node.kids.get(ch);
      if (!node) return [];
    }
    const found = [];
    const visit = (n, word) => {
      if (found.length >= limit && n.best <= found[found.length - 1][1]) return;
      if (n.count) {
        found.push([word, n.count]);
        found.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
        if (found.length > limit) found.pop();
      }
      for (const [ch, kid] of n.kids) visit(kid, word + ch);
    };
    visit(node, prefix);
    return found.map((f) => f[0]);
  }

  /** Suggestions for the text typed so far. Words seen after the last one come first. */
  suggest(text, limit = 4) {
    const partial = (text.match(/[a-z']*$/i)?.[0] || '').toLowerCase();
    const before = text.slice(0, text.length - partial.length);
    const prev = before.trim().split(/\s+/).pop()?.toLowerCase() || '';
    const context = [...(this.pairs.get(prev) || [])]
      .filter(([w]) => w.startsWith(partial) && w !== partial)
      .sort((a, b) => b[1] - a[1])
      .map(([w]) => w);
    const general = this.complete(partial, limit + 1).filter((w) => w !== partial);
    return [...new Set([...context, ...general])].slice(0, limit);
  }
}
