# OneTap

A computer you can use with a single switch: type, speak phrases, control a pretend room and play a game using only the space bar.

This is a demonstration, not a medical device.

## What is inside
| File | What it does |
|---|---|
| `js/scan.js` | One scanner that walks any tree: linear, row and column, or Huffman. Adapts its speed |
| `js/keyboard.js` | Letter layouts and a simulator that costs each design |
| `js/predict.js` | Word prediction with a trie and word-pair counts |
| `js/game.js` | One-button runner with a fixed time step |
| `js/app.js` | The screens and the challenge |

## Run and test
```sh
npm test
npm start     # then open http://localhost:8000
```
No dependencies and no build step.

