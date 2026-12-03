// The stills of rewrite-save-carry-1: the Probe's sign page on a pack save whose `found` holds 27 met keys (the reference's metTiles :1085 lists them in the order met;
// the rewrite reads its once-flags in that order). Both sides open the same save: the rewrite through the converter, which turns each `met:` key into its code.
// The reference opens the save on its place and its first ← goes to the map, whose menu holds Probe three rows down; the rewrite's first ← opens the place's menu, Probe two rows down.
// So the two sides stand on different views when the Probe opens (the verdict says so); the page is the same whichever view it was opened from.
const MET_27 = '/home/mb/mb/miniaturebeasts-internal/handover-pack-1/saves/bug-reports/mwtch3uf3f8e38/replay.save';

export default [
  { id: 'probe-signs', save: MET_27, keys: ['ref:back', 'back', ...Array(3).fill('ref:down'), ...Array(2).fill('rw:down'), 'confirm', 'wait:800', 'shot:probe-signs'] },
];
