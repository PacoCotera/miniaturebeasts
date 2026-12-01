// Prints small categorical facts of old saves for the converter's design (never names, text or ids): enumerations and counts only.
// usage: node tools/save-probe.mjs <file...>
import { readFileSync } from 'node:fs';

const distinct = (list) => [...new Set(list)].sort().join(',');
for (const f of process.argv.slice(2)) {
  const s = JSON.parse(readFileSync(f, 'utf8'));
  const R = s.regions[0], m = R.map, e = s.exp;
  console.log('--- ' + f.split('/').slice(-2).join('/'));
  console.log('v', s.v, 'phase', s.phase, 'region keys', Object.keys(R).length, 'gen', R.gen, 'biome', R.biome, 'slot', R.slot.join(','), 'here', s.here);
  console.log('turn', s.turn, 'expN', s.expN, 'tier', s.tier, 'shield', s.shield, 'mibis', s.mibis.length, 'bay', s.bay.length, 'known', s.known.length, 'found', s.found.length, 'met', s.met.length, 'trips', s.trips.length, 'hist', s.hist.length, 'log', s.log.length);
  console.log('map keys', Object.keys(m).join(','));
  console.log('cr', m.cr.length, 'sp', distinct(m.cr.map((c) => c.sp)), 'cr keys', distinct(m.cr.flatMap((c) => Object.keys(c))), 'pods', m.pods.length);
  console.log('cells places', Object.keys(m.cells).length, 'feature-state fields', distinct(Object.values(m.cells).flatMap((c) => Object.values(c).flatMap((v) => Object.keys(v)))));
  console.log('cells feature id shapes', distinct(Object.values(m.cells).flatMap((c) => Object.keys(c).map((k) => k.replace(/[0-9]+/g, 'N')))));
  console.log('signs places', Object.keys(m.signs).length, 'sign value types', distinct(Object.values(m.signs).map((v) => typeof v)), 'opened', Object.keys(m.opened).length);
  console.log('seen record', !!m.seen, 'revealed', m.revealed ? m.revealed.filter(Boolean).length : '-', 'veil keys', m.veil ? Object.keys(m.veil).length : '-', 'called', m.called ? Object.keys(m.called).length : '-');
  if (e) {
    console.log('exp pos', e.pos, 'patch.key', e.patch && e.patch.key, 'patch.dir', e.patch && e.patch.dir, 'face', e.face, 'lastDir', e.lastDir, 'type', e.type, 'carry', e.carry, 'hold', e.hold, 'range', e.range, 'start', e.start, 'n', e.n, 'actions', e.actions);
    console.log('exp.live places', Object.keys(e.live).length, 'live keys', distinct(Object.values(e.live).flatMap((l) => Object.keys(l))));
    console.log('exp.cargo', JSON.stringify({ d: e.cargo.d, e: e.cargo.e, s: e.cargo.s, pods: e.cargo.pods.length, samples: e.cargo.samples.length }));
    console.log('exp.entered', e.entered.length, 'reach', e.reach.length, 'trail', e.trail.length, 'dug', e.dug.length, 'moments', e.moments.length, 'warm', e.warm.length);
  }
  console.log('day', JSON.stringify({ spent: s.day.spent, camps: s.day.camps, camp: s.day.camp, hab: Object.keys(s.day.hab).length }), 'ui keys', Object.keys(s.ui).length);
  console.log('exp.live creature keys', distinct(Object.values((e && e.live) || {}).flatMap((l) => l.cr.flatMap((c) => Object.keys(c)))));
  console.log('exp.live fr keys', distinct(Object.values((e && e.live) || {}).flatMap((l) => l.fr.flatMap((c) => Object.keys(c)))));
}
