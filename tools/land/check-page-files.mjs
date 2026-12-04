// The files part of the page checker (rewrite-land-page-1-3): realm.json, creatures.json and roam.json of a seed made by the baker
// (parity/bake-realm.mjs, tools/bake-creatures.mjs,
// tools/bake-roam.mjs) into /tmp/rewrite-land-page-1-3/<seed>/, against the files of the land folder baked/land/<version>/seeds/<seed>/,
// byte for byte. A difference answers the file, the
// key and the first index.
// The page's answers (reach, named, range and the sides of each cell) are read from the reference's page, as the baker reads them behind
// --ref: they are the keys the port does not make.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SET_LAND_VERSION } from '../../src/data/sets.mjs';
import { realm_text } from '../../parity/bake-realm.mjs';
import { roam_rows, roam_text } from '../bake-roam.mjs';
import { creatures_text, rows_of_folder } from '../bake-creatures.mjs';
import { diff_record } from './ref.mjs';

export const PAGE_OUT = '/tmp/rewrite-land-page-1-3';
const BAKED = new URL('../../baked/land/' + SET_LAND_VERSION + '/seeds/', import.meta.url).pathname;

// The first difference of two texts of one file: null when the bytes are equal, else { key: '<file> <key path>', index }.
function diff_text(file, want, got) {
  if (want === got) return null;
  const difference = diff_record(JSON.parse(want), JSON.parse(got));
  if (difference === null) return { key: file + ' (bytes: the same data written another way)', index: -1 };
  return { key: file + ' ' + difference.key, index: difference.index };
}

// Makes the three files of the seed under PAGE_OUT and compares each with the land folder's. ctx holds the seed (land_ctx); recs the
// records of the bakers { realm, roam }; answers the page's.
export function check_files(ctx, seed, recs, answers) {
  const out = join(PAGE_OUT, String(seed));
  mkdirSync(out, { recursive: true });
  const dir = join(BAKED, String(seed));
  const roam = roam_rows(ctx, seed, recs.roam);
  const made = [
    ['realm.json', realm_text(ctx, seed, recs.realm, answers)],
    ['creatures.json', creatures_text(seed, rows_of_folder(dir, roam, answers))],
    ['roam.json', roam_text(ctx, seed, recs.roam)],
  ];
  let first = null;
  for (const [file, text] of made) {
    writeFileSync(join(out, file), text);
    first = first || diff_text(file, readFileSync(join(dir, file), 'utf8'), text);
  }
  return first;
}
