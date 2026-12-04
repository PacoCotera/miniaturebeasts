// The levels-2 checker's stages (docs/land-maker-port.md rule 7), each alone on inputs the reference made, 3 seeds: the terraced field
// (rf0Cell,
// rfCell, rfAt, blockOf0, jogX), the stairs' sites (siteOf), the pieces' ways up (pieceWays), the parts (partAt, partRuns, bankSiteAt), the
// no-bank land (landNB, noBankPockets) and the land pipeline itself on the inputs windowLevelsMake hands it (the tap line of
// tools/land/check-levels-2-ref.mjs): the reference's landPipeline and the port's run on copies of the tapped arguments, in the state the
// call was made in (a window with banks or with none), and the raster, the sites and the closed parts are compared.
// Needs the private copy of the reference (export lines and the tap line); without it the stage part fails.
import { dice_stream_new, dice_stream_below } from '../../src/rules/dice.mjs';
import { RW, RH } from '../../src/land/realm-k.mjs';
import { CELL_TILES, WTW, WTH } from '../../src/land/levels-k.mjs';
import { PK_MAX, SITES_MAX, BANK_PART, PW_MAX } from '../../src/land/levels-window-k.mjs';
import { run_module, missing_taps } from './ref.mjs';
import { open_seed } from './check-levels-2-open.mjs';
import { stage_pipeline } from './check-levels-2-pipe.mjs';
import { field_rf0, field_rf, field_at, field_block, field_jog } from '../../src/land/levels-window-field.mjs';
import { site_of } from '../../src/land/levels-sites.mjs';
import { piece_ways } from '../../src/land/levels-sites-piece.mjs';
import { bank_part_at, bank_runs } from '../../src/land/levels-banks-parts.mjs';
import { bank_site_at } from '../../src/land/levels-banks-site.mjs';
import { nb_land, nb_pockets } from '../../src/land/levels-banks-nb.mjs';

const FIELD_CELLS = 40;
const FIELD_TILES = 20000;
const PARTS = 12;

// 10 cells of the first stairs, then seeded cells inland and on the rim.
function stage_cells(opened, count) {
  const st = dice_stream_new(opened.seed * 5 + 9);
  const out = (opened.realm.stairs || []).slice(0, 10).map((stair) => [stair.X, stair.Y]);
  while (out.length < count) out.push([dice_stream_below(st, RW), dice_stream_below(st, RH)]);
  return out;
}

function same_bytes(want, got, base) {
  for (let i = 0; i < CELL_TILES; i++) if (want[i] !== got[base + i]) return i;
  return -1;
}

// rf0Cell, rfCell for the cells, rfAt on seeded tiles, blockOf0 and jogX on seeded columns and rows.
function field_stage(reference, opened, st, stats) {
  for (const [slot_x, slot_y] of stage_cells(opened, FIELD_CELLS)) {
    if (same_bytes(reference.rf0Cell(opened.want, slot_x, slot_y), opened.V.rf0_r, field_rf0(opened.V, slot_x,
      slot_y) * CELL_TILES) >= 0) return 'rf0Cell (' + slot_x + ',' + slot_y + ')';
    if (same_bytes(reference.rfCell(opened.want, slot_x, slot_y), opened.V.rf_r, field_rf(opened.V, slot_x,
      slot_y) * CELL_TILES) >= 0) return 'rfCell (' + slot_x + ',' + slot_y + ')';
    stats.rf += 2;
  }
  for (let k = 0; k < FIELD_TILES; k++) {
    const gx = dice_stream_below(st, WTW + 20) - 10;
    const gy = dice_stream_below(st, WTH + 20) - 10;
    if (reference.rfAt(opened.want, gx, gy) !== field_at(opened.V, gx, gy)) return 'rfAt (' + gx + ',' + gy + ')';
    stats.rfAt++;
    if (k % 20) continue;
    const block = reference.blockOf0(opened.seed, gx);
    field_block(opened.V, gx);
    if (block[0] !== opened.V.blk[0] || block[1] !== opened.V.blk[1] || block[2] !== opened.V.blk[2]) return 'blockOf0 ' + gx;
    if (reference.jogX(opened.seed, gy) !== field_jog(opened.V, gy)) return 'jogX ' + gy;
  }
  return null;
}

// siteOf for every stair, in the reference's Map order.
function sites_stage(reference, opened, stats) {
  const list = [...opened.want.stairs.values()];
  for (let i = 0; i < list.length; i++) {
    const site = reference.siteOf(opened.want, list[i]);
    site_of(opened.V, i);
    if (site.x0 !== opened.V.st_x0[i] || site.lip !== opened.V.st_lip[i] ||
        !!site.ok !== !!opened.V.st_ok[i]) return 'siteOf stair ' + i + ' (' + list[i].X + ',' + list[i].Y + ')';
    stats.sites++;
  }
  return null;
}

function pieces_stage(reference, opened, stats) {
  for (const [slot_x, slot_y] of stage_cells(opened, FIELD_CELLS)) {
    const want = reference.pieceWays(opened.want, slot_x, slot_y);
    const ways = piece_ways(opened.V, slot_x, slot_y);
    if (want.length !== opened.V.pw_n[ways]) return 'pieceWays (' + slot_x + ',' + slot_y + ') count ' + want.length + ' '
      + opened.V.pw_n[ways];
    for (let k = 0; k < want.length; k++) {
      if (want[k].x0 !== opened.V.pw_x0[ways * PW_MAX + k] ||
          want[k].lip !== opened.V.pw_lip[ways * PW_MAX + k]) return 'pieceWays (' + slot_x + ',' + slot_y + ') pick ' + k;
    }
    stats.pieces++;
  }
  return null;
}

// The runs of a part and the first sites on them: bankSiteAt for both kinds.
function sites_on_runs(reference, opened, runs, stats) {
  for (const run of runs.slice(0, 3)) {
    const base = run.x0 + ((run.n - 2) >> 1) - 2;
    for (const ly of [run.y, run.y + 1]) {
      for (let step = 0; step <= 12; step += 3) {
        for (const loose of [false, true]) {
          if (reference.bankSiteAt(opened.want, base + step, ly, loose) !== bank_site_at(opened.V, base + step, ly,
              loose)) return 'bankSiteAt (' + (base + step) + ',' + ly + ') loose ' + loose;
          stats.siteAt++;
        }
      }
    }
  }
  return null;
}

// partAt from raised lattice tiles, its runs and the sites on them.
function parts_stage(reference, opened, st, stats) {
  let found = 0;
  for (let k = 0; k < 4000 && found < PARTS; k++) {
    const gx = 4 * dice_stream_below(st, WTW / 4);
    const gy = 4 * dice_stream_below(st, WTH / 4);
    if (!reference.rfAt(opened.want, gx, gy)) continue;
    const part = reference.partAt(opened.want, gx, gy);
    const id = bank_part_at(opened.V, gx, gy);
    if (part.n !== opened.V.p_n[id] || !!part.big !== !!opened.V.p_big[id] || part.x0 !== opened.V.p_x0[id]
      || part.y0 !== opened.V.p_y0[id] ||
        part.x1 !== opened.V.p_x1[id] || part.y1 !== opened.V.p_y1[id]) {
      return 'partAt (' + gx + ',' + gy + ')';
    }
    stats.parts++;
    found++;
    if (part.big || part.n < BANK_PART) continue;
    const runs = reference.partRuns(opened.want, part);
    const count = bank_runs(opened.V, id);
    if (runs.length !== count) return 'partRuns (' + gx + ',' + gy + ') count ' + runs.length + ' ' + count;
    for (let i = 0; i < count; i++) {
      const run = opened.V.run_idx[i];
      if (runs[i].x0 !== opened.V.run_x0[run] || runs[i].n !== opened.V.run_n[run] ||
          runs[i].y !== opened.V.run_y[run]) return 'partRuns (' + gx + ',' + gy + ') run ' + i;
    }
    const bad = sites_on_runs(reference, opened, runs, stats);
    if (bad) return bad;
  }
  return null;
}

// The no-bank land of cells: its raised flags, its sites and its closed parts.
function nobank_stage(reference, opened, stats) {
  const cells = stage_cells(opened, 12).filter(([slot_x, slot_y]) => slot_x > 1 && slot_y > 1 && slot_x < RW - 2
    && slot_y < RH - 2).slice(0, 8);
  for (const [slot_x, slot_y] of cells) {
    const nb = reference.landNB(opened.want, slot_x, slot_y);
    const land = nb_land(opened.V, slot_x, slot_y);
    if (same_bytes(nb.r, opened.V.nbl_r, land * CELL_TILES) >= 0) return 'landNB (' + slot_x + ',' + slot_y + ') raised';
    if (nb.sites.length !== opened.V.nbl_sites.n[land]) return 'landNB (' + slot_x + ',' + slot_y + ') sites count';
    for (let k = 0; k < nb.sites.length; k++) {
      if (nb.sites[k].x !== opened.V.nbl_sites.x[land * SITES_MAX + k] ||
          nb.sites[k].y !== opened.V.nbl_sites.y[land * SITES_MAX + k]) return 'landNB (' + slot_x + ',' + slot_y + ') site ' + k;
    }
    const pk = reference.noBankPockets(opened.want, slot_x, slot_y);
    const pockets = nb_pockets(opened.V, slot_x, slot_y);
    if (pk.length !== opened.V.pkr_list.n[pockets]) return 'noBankPockets (' + slot_x + ',' + slot_y + ') count';
    for (let k = 0; k < pk.length; k++) {
      const pocket_index = pockets * PK_MAX + k;
      const pocket_list = opened.V.pkr_list;
      if (pk[k].n !== pocket_list.size[pocket_index] || pk[k].raised !== !!pocket_list.raised[pocket_index]
        || pk[k].x0 !== pocket_list.x0[pocket_index] || pk[k].y0 !== pocket_list.y0[pocket_index] ||
          pk[k].x1 !== pocket_list.x1[pocket_index] || pk[k].y1 !== pocket_list.y1[pocket_index]) return 'noBankPockets (' + slot_x + ','
            + slot_y + ') part ' + k;
    }
    stats.nobank++;
  }
  return null;
}

export async function stages_check(ref, seeds) {
  if (typeof ref.levels.rfCell !== 'function' || typeof ref.levels.windowLevelsMake !== 'function') {
    return missing_taps('levels-2', 'stages');
  }
  const stats = { rf: 0, rfAt: 0, sites: 0, pieces: 0, parts: 0, siteAt: 0, nobank: 0, pipe: 0, pipeSkip: 0, filled: 0, necks: 0,
      pstairs: 0, islets: 0, deferred: 0, stress: 0 };
  const check = (seed) => {
    const opened = open_seed(ref, seed, 0);
    const st = dice_stream_new(seed * 3 + 1);
    const bad = stage_pipeline(ref, opened, stage_cells(opened, 16), stats) || field_stage(ref.levels, opened, st, stats) ||
        sites_stage(ref.levels, opened, stats) || pieces_stage(ref.levels, opened, stats)
      || parts_stage(ref.levels, opened, st, stats) || nobank_stage(ref.levels, opened, stats);
    return bad ? { key: bad, index: -1 } : null;
  };
  const code = await run_module('levels-2 stages', seeds, check);
  const totals = stats;
  console.log(`levels-2 stages compared: rf0Cell and rfCell ${totals.rf}, rfAt ${totals.rfAt}, siteOf ${totals.sites}, `
    + `pieceWays ${totals.pieces}, partAt ${totals.parts}, bankSiteAt ${totals.siteAt}, `
    + `landNB and noBankPockets ${totals.nobank}, landPipeline ${totals.pipe} calls `
    + `(${totals.pipeSkip} with no banks; filled ${totals.filled}, `
    + `necks ${totals.necks}, pocket stairs ${totals.pstairs}, islets ${totals.islets}, deferred ${totals.deferred}; `
    + `${totals.stress} more on flipped copies)`);
  return code;
}
