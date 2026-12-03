// Unit tests of the step of format 20 to 21 (migrate.mjs) and of the fields a creature of any kind keeps (record-others.mjs): a record
// round-trips with them, a format 20 text brings each creature kept the bold of the realm's list and every other field its start value, and
// a value past what a field holds is refused. Run: node --test src/store/save/migrate-21.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { CR_MAX, NO_FLIGHT, NO_VISITOR } from '../../data/creatures.mjs';

const OTHERS = [
  'pl_cr_bold', 'pl_cr_ready', 'pl_cr_go', 'pl_cr_fl', 'pl_cr_fid', 'pl_cr_wet', 'pl_cr_visit_id', 'pl_cr_visit_until', 'pl_cr_edge_in',
  'lc_bold', 'lc_ready', 'lc_go', 'lc_fl', 'lc_fid', 'lc_wet', 'lc_visit_id', 'lc_visit_until', 'lc_edge_in',
];

function with_others() {
  const rec = save_new();
  const at = 196 * CR_MAX + 2;
  rec.pl_cr_bold[at] = 91;
  rec.pl_cr_ready[at] = 1;
  rec.pl_cr_go[at] = 1;
  rec.pl_cr_fl[at] = 2;
  rec.pl_cr_fid[at] = 14;
  rec.pl_cr_wet[at] = 1;
  rec.pl_cr_visit_id[at] = 102;
  rec.pl_cr_visit_until[at] = 180;
  rec.pl_cr_edge_in[at] = 1;
  rec.lc_bold[3] = 7;
  rec.lc_fl[3] = 0;
  rec.lc_visit_id[3] = 5;
  rec.lc_visit_until[3] = 200;
  return rec;
}

test('a record holding the fields of any kind reads back as it was written', () => {
  const rec = with_others();
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a creature with none of them starts with none in flight and no visitor', () => {
  const rec = save_new();
  assert.deepEqual([rec.pl_cr_fl[0], rec.pl_cr_visit_id[0], rec.lc_fl[0], rec.lc_visit_id[0]], [NO_FLIGHT, NO_VISITOR, NO_FLIGHT, NO_VISITOR]);
});

test('a format 20 text: each creature kept takes the bold of the realm\'s list, the rest starts at its start values', () => {
  const rec = save_new();
  rec.cr_count = 2;
  rec.cr_id[0] = 31;
  rec.cr_b[0] = 64;
  rec.cr_id[1] = 8;
  rec.cr_b[1] = 100;
  rec.pl_cr_n[29] = 2;
  rec.pl_cr_id[29 * CR_MAX] = 8;
  rec.pl_cr_id[29 * CR_MAX + 1] = 31;
  const doc = JSON.parse(codec_write(rec));
  for (const key of OTHERS) delete doc[key];
  doc.format = 20;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual([back.record.pl_cr_bold[29 * CR_MAX], back.record.pl_cr_bold[29 * CR_MAX + 1]], [100, 64]);
  const fresh = save_new();
  for (const key of OTHERS.filter((name) => name !== 'pl_cr_bold')) assert.deepEqual(back.record[key], fresh[key], key);
});

test('a creature with no entry in the realm\'s list keeps no bold', () => {
  const rec = save_new();
  rec.pl_cr_n[3] = 1;
  rec.pl_cr_id[3 * CR_MAX] = 9;
  const doc = JSON.parse(codec_write(rec));
  for (const key of OTHERS) delete doc[key];
  doc.format = 20;
  assert.equal(codec_read(JSON.stringify(doc)).record.pl_cr_bold[3 * CR_MAX], 0);
});

test('a value no field holds is refused', () => {
  for (const [key, at, value] of [['pl_cr_bold', 5, 101], ['lc_bold', 5, 101], ['pl_cr_ready', 5, 2], ['lc_go', 5, 2], ['pl_cr_wet', 5, 2], ['lc_edge_in', 5, 2]]) {
    const doc = JSON.parse(codec_write(with_others()));
    doc[key] = new Array(at + 1).fill(0);   // a list the text does not write has its start values
    doc[key][at] = value;
    assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD, key);
  }
});
