// The stills of rewrite-deadcode-1, W2 and W3: the Log's ✓ on an entry about a Loika he has met. The Log with her entry marked, her page over it, the Log again after back, as the reference shows them.
// A fresh game on both sides: the converter does not carry the reference's book, so the rewrite's Log holds the row its own play writes when the Loika is named at first sight (rules/book.mjs). The two sides
// stand in different first places (docs/differences.md), so the verdict says so; the pictures are of the same screens.
// The rewrite's place menu has her page and the Map on top when a Loika is met, so its Log row is five presses down (lib.mjs's table counts a menu without them).
import { GO_IN } from './lib.mjs';

const LOG_ROW = ['back', ...Array(8).fill('ref:down'), ...Array(5).fill('rw:down')];

export default [
  { id: 'log-her', keys: [...GO_IN.map((k) => 'ref:' + k), 'rw:wait:1500', 'rw:confirm', 'rw:wait:500', 'rw:confirm', 'rw:wait:1500', ...LOG_ROW, 'confirm', 'shot:log-open', 'up', 'shot:log-marked', 'confirm', 'wait:500', 'shot:her-page', 'back', 'wait:500', 'shot:log-after-back'] },
];
