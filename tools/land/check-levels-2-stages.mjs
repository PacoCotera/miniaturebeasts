// The levels-2 checker's stages (docs/land-maker-port.md rule 7), each alone on inputs the reference made, 3 seeds: the terraced field
// (rf0Cell,
// rfCell, rfAt, blockOf0, jogX), the stairs' sites (siteOf), the pieces' ways up (pieceWays), the parts (partAt, partRuns, bankSiteAt), the
// no-bank land (landNB, noBankPockets) and the land pipeline itself on the inputs windowLevelsMake hands it (the tap line of
// tools/land/check-levels-2-ref.mjs): the reference's landPipeline and the port's run on copies of the tapped arguments, in the state the
// call was made in (a window with banks or with none), and the raster, the sites and the closed parts are compared.
// Needs the private copy of the reference (export lines and the tap line); without it the stage part says so and passes nothing.
import { dice_stream_new, dice_stream_below } from '../../src/rules/dice.mjs';
import { RW, RH } from '../../src/land/realm-k.mjs';
import { CELL_TILES, WTW, WTH } from '../../src/land/levels-k.mjs';
import { PK_MAX, SITES_MAX, BANK_PART, PW_MAX } from '../../src/land/levels-window-k.mjs';
import { run_module } from './ref.mjs';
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
function stage_cells(o, n) {
  const st = dice_stream_new(o.seed * 5 + 9);
  const out = (o.realm.stairs || []).slice(0, 10).map((s) => [s.X, s.Y]);
  while (out.length < n) out.push([dice_stream_below(st, RW), dice_stream_below(st, RH)]);
  return out;
}

function same_bytes(want, got, base) {
  for (let i = 0; i < CELL_TILES; i++) if (want[i] !== got[base + i]) return i;
  return -1;
}

// rf0Cell, rfCell for the cells, rfAt on seeded tiles, blockOf0 and jogX on seeded columns and rows.
function field_stage(R, o, st, stats) {
  for (const [X, Y] of stage_cells(o, FIELD_CELLS)) {
    if (same_bytes(R.rf0Cell(o.want, X, Y), o.V.rf0_r, field_rf0(o.V, X, Y) * CELL_TILES) >= 0) return 'rf0Cell (' + X + ',' + Y + ')';
    if (same_bytes(R.rfCell(o.want, X, Y), o.V.rf_r, field_rf(o.V, X, Y) * CELL_TILES) >= 0) return 'rfCell (' + X + ',' + Y + ')';
    stats.rf += 2;
  }
  for (let k = 0; k < FIELD_TILES; k++) {
    const gx = dice_stream_below(st, WTW + 20) - 10;
    const gy = dice_stream_below(st, WTH + 20) - 10;
    if (R.rfAt(o.want, gx, gy) !== field_at(o.V, gx, gy)) return 'rfAt (' + gx + ',' + gy + ')';
    stats.rfAt++;
    if (k % 20) continue;
    const b = R.blockOf0(o.seed, gx);
    field_block(o.V, gx);
    if (b[0] !== o.V.blk[0] || b[1] !== o.V.blk[1] || b[2] !== o.V.blk[2]) return 'blockOf0 ' + gx;
    if (R.jogX(o.seed, gy) !== field_jog(o.V, gy)) return 'jogX ' + gy;
  }
  return null;
}

// siteOf for every stair, in the reference's Map order.
function sites_stage(R, o, stats) {
  const list = [...o.want.stairs.values()];
  for (let i = 0; i < list.length; i++) {
    const s = R.siteOf(o.want, list[i]);
    site_of(o.V, i);
    if (s.x0 !== o.V.st_x0[i] || s.lip !== o.V.st_lip[i] ||
        !!s.ok !== !!o.V.st_ok[i]) return 'siteOf stair ' + i + ' (' + list[i].X + ',' + list[i].Y + ')';
    stats.sites++;
  }
  return null;
}

function pieces_stage(R, o, stats) {
  for (const [X, Y] of stage_cells(o, FIELD_CELLS)) {
    const want = R.pieceWays(o.want, X, Y);
    const s = piece_ways(o.V, X, Y);
    if (want.length !== o.V.pw_n[s]) return 'pieceWays (' + X + ',' + Y + ') count ' + want.length + ' ' + o.V.pw_n[s];
    for (let k = 0; k < want.length; k++) {
      if (want[k].x0 !== o.V.pw_x0[s * PW_MAX + k] ||
          want[k].lip !== o.V.pw_lip[s * PW_MAX + k]) return 'pieceWays (' + X + ',' + Y + ') pick ' + k;
    }
    stats.pieces++;
  }
  return null;
}

// The runs of a part and the first sites on them: bankSiteAt for both kinds.
function sites_on_runs(R, o, runs, stats) {
  for (const run of runs.slice(0, 3)) {
    const base = run.x0 + ((run.n - 2) >> 1) - 2;
    for (const ly of [run.y, run.y + 1]) {
      for (let d = 0; d <= 12; d += 3) {
        for (const loose of [false, true]) {
          if (R.bankSiteAt(o.want, base + d, ly, loose) !== bank_site_at(o.V, base + d, ly,
              loose)) return 'bankSiteAt (' + (base + d) + ',' + ly + ') loose ' + loose;
          stats.siteAt++;
        }
      }
    }
  }
  return null;
}

// partAt from raised lattice tiles, its runs and the sites on them.
function parts_stage(R, o, st, stats) {
  let found = 0;
  for (let k = 0; k < 4000 && found < PARTS; k++) {
    const gx = 4 * dice_stream_below(st, WTW / 4);
    const gy = 4 * dice_stream_below(st, WTH / 4);
    if (!R.rfAt(o.want, gx, gy)) continue;
    const p = R.partAt(o.want, gx, gy);
    const id = bank_part_at(o.V, gx, gy);
    if (p.n !== o.V.p_n[id] || !!p.big !== !!o.V.p_big[id] || p.x0 !== o.V.p_x0[id] || p.y0 !== o.V.p_y0[id] ||
        p.x1 !== o.V.p_x1[id] || p.y1 !== o.V.p_y1[id]) {
      return 'partAt (' + gx + ',' + gy + ')';
    }
    stats.parts++;
    found++;
    if (p.big || p.n < BANK_PART) continue;
    const runs = R.partRuns(o.want, p);
    const n = bank_runs(o.V, id);
    if (runs.length !== n) return 'partRuns (' + gx + ',' + gy + ') count ' + runs.length + ' ' + n;
    for (let i = 0; i < n; i++) {
      const r = o.V.run_idx[i];
      if (runs[i].x0 !== o.V.run_x0[r] || runs[i].n !== o.V.run_n[r] ||
          runs[i].y !== o.V.run_y[r]) return 'partRuns (' + gx + ',' + gy + ') run ' + i;
    }
    const bad = sites_on_runs(R, o, runs, stats);
    if (bad) return bad;
  }
  return null;
}

// The no-bank land of cells: its raised flags, its sites and its closed parts.
function nobank_stage(R, o, stats) {
  const cells = stage_cells(o, 12).filter(([X, Y]) => X > 1 && Y > 1 && X < RW - 2 && Y < RH - 2).slice(0, 8);
  for (const [X, Y] of cells) {
    const nb = R.landNB(o.want, X, Y);
    const s = nb_land(o.V, X, Y);
    if (same_bytes(nb.r, o.V.nbl_r, s * CELL_TILES) >= 0) return 'landNB (' + X + ',' + Y + ') raised';
    if (nb.sites.length !== o.V.nbl_sites.n[s]) return 'landNB (' + X + ',' + Y + ') sites count';
    for (let k = 0; k < nb.sites.length; k++) {
      if (nb.sites[k].x !== o.V.nbl_sites.x[s * SITES_MAX + k] ||
          nb.sites[k].y !== o.V.nbl_sites.y[s * SITES_MAX + k]) return 'landNB (' + X + ',' + Y + ') site ' + k;
    }
    const pk = R.noBankPockets(o.want, X, Y);
    const q = nb_pockets(o.V, X, Y);
    if (pk.length !== o.V.pkr_list.n[q]) return 'noBankPockets (' + X + ',' + Y + ') count';
    for (let k = 0; k < pk.length; k++) {
      const a = q * PK_MAX + k;
      const P = o.V.pkr_list;
      if (pk[k].n !== P.size[a] || pk[k].raised !== !!P.raised[a] || pk[k].x0 !== P.x0[a] || pk[k].y0 !== P.y0[a] ||
          pk[k].x1 !== P.x1[a] || pk[k].y1 !== P.y1[a]) return 'noBankPockets (' + X + ',' + Y + ') part ' + k;
    }
    stats.nobank++;
  }
  return null;
}

export async function stages_check(ref, seeds) {
  if (typeof ref.levels.rfCell !== 'function' || typeof ref.levels.windowLevelsMake !== 'function') {
    console.log('levels-2 stages: skipped, LAND_REF has no exports and tap (node tools/land/check-levels-2-ref.mjs <copy>)');
    return 0;
  }
  const stats = { rf: 0, rfAt: 0, sites: 0, pieces: 0, parts: 0, siteAt: 0, nobank: 0, pipe: 0, pipeSkip: 0, filled: 0, necks: 0,
      pstairs: 0, islets: 0, deferred: 0, stress: 0 };
  const check = (seed) => {
    const o = open_seed(ref, seed, 0);
    const st = dice_stream_new(seed * 3 + 1);
    const bad = stage_pipeline(ref, o, stage_cells(o, 16), stats) || field_stage(ref.levels, o, st, stats) ||
        sites_stage(ref.levels, o, stats) || pieces_stage(ref.levels, o, stats)
      || parts_stage(ref.levels, o, st, stats) || nobank_stage(ref.levels, o, stats);
    return bad ? { key: bad, index: -1 } : null;
  };
  const code = await run_module('levels-2 stages', seeds, check);
  const s = stats;
  console.log(`levels-2 stages compared: rf0Cell and rfCell ${s.rf}, rfAt ${s.rfAt}, siteOf ${s.sites}, pieceWays ${s.pieces}, partAt ${s.parts}, `
    + `bankSiteAt ${s.siteAt}, landNB and noBankPockets ${s.nobank}, landPipeline ${s.pipe} calls (${s.pipeSkip} with no banks; filled ${s.filled}, `
    + `necks ${s.necks}, pocket stairs ${s.pstairs}, islets ${s.islets}, deferred ${s.deferred}; ${s.stress} more on flipped copies)`);
  return code;
}
