// Unit tests of the step of format 25 to 26 (migrate.mjs) and of the field it adds (record.mjs, rep_pods, the pods the sealed card names):
// a record round-trips with it, and a format 25 text without it reads the pods of the crate the card names, or none when that crate is gone.
// Run: node --test src/store/save/migrate-26.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';

function with_card(sealed, pods) {
  const rec = save_new();
  rec.bay_n = 2;
  rec.bay_pod_n[0] = 1;
  rec.bay_pod_n[1] = 3;
  rec.rep_kind = 2;
  rec.rep_sealed = sealed;
  rec.rep_pods = pods;
  return rec;
}

function as_25(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.rep_pods;
  doc.format = 25;
  return JSON.stringify(doc);
}

test('a record whose crate went to the Station keeps its pods on the card', () => {
  const rec = with_card(-1, 2);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.rep_pods, 2);
  assert.deepEqual(back.record, rec);
});

test('a new record has no pods on the card', () => {
  assert.equal(save_new().rep_pods, 0);
});

test('a format 25 text: the card counts the pods of the crate it names, as it did', () => {
  const back = codec_read(as_25(with_card(1, 0)));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.rep_pods, 3);
});

test('a format 25 text whose crate is gone reads no pods, as the card showed', () => {
  const back = codec_read(as_25(with_card(-1, 0)));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.rep_pods, 0);
});
