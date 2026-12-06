// Prints small categorical facts of old saves for the converter's design (never names, text or ids): enumerations and counts only.
// usage: node tools/save-probe.mjs <file...>
import { readFileSync } from 'node:fs';

const distinct = (list) => [...new Set(list)].sort().join(',');
for (const file of process.argv.slice(2)) {
  const save = JSON.parse(readFileSync(file, 'utf8'));
  const region = save.regions[0], region_map = region.map, exp = save.exp;
  console.log('--- ' + file.split('/').slice(-2).join('/'));
  console.log('v', save.v, 'phase', save.phase, 'region keys', Object.keys(region).length, 'gen', region.gen, 'biome', region.biome, 'slot',
    region.slot.join(','), 'here', save.here);
  console.log('turn', save.turn, 'expN', save.expN, 'tier', save.tier, 'shield', save.shield, 'mibis', save.mibis.length, 'bay',
    save.bay.length, 'known', save.known.length, 'found', save.found.length, 'met', save.met.length, 'trips', save.trips.length, 'hist',
    save.hist.length, 'log', save.log.length);
  console.log('map keys', Object.keys(region_map).join(','));
  console.log('cr', region_map.cr.length, 'sp', distinct(region_map.cr.map((creature) => creature.sp)), 'cr keys',
    distinct(region_map.cr.flatMap((creature) => Object.keys(creature))), 'pods', region_map.pods.length);
  console.log('cells places', Object.keys(region_map.cells).length, 'feature-state fields',
    distinct(Object.values(region_map.cells).flatMap((cells) => Object.values(cells).flatMap((feature) => Object.keys(feature)))));
  console.log('cells feature id shapes',
    distinct(Object.values(region_map.cells).flatMap((cells) => Object.keys(cells).map((k) => k.replace(/[0-9]+/g, 'N')))));
  console.log('signs places', Object.keys(region_map.signs).length, 'sign value types',
    distinct(Object.values(region_map.signs).map((sign) => typeof sign)), 'opened', Object.keys(region_map.opened).length);
  console.log('seen record', !!region_map.seen, 'revealed', region_map.revealed ? region_map.revealed.filter(Boolean).length : '-',
    'veil keys', region_map.veil ? Object.keys(region_map.veil).length : '-', 'called', region_map.called
    ? Object.keys(region_map.called).length : '-');
  if (exp) {
    console.log('exp pos', exp.pos, 'patch.key', exp.patch && exp.patch.key, 'patch.dir', exp.patch && exp.patch.dir, 'face', exp.face,
      'lastDir', exp.lastDir, 'type', exp.type, 'carry', exp.carry, 'hold', exp.hold, 'range', exp.range, 'start', exp.start, 'n', exp.n,
      'actions', exp.actions);
    console.log('exp.live places', Object.keys(exp.live).length, 'live keys',
      distinct(Object.values(exp.live).flatMap((place) => Object.keys(place))));
    console.log('exp.cargo', JSON.stringify({ d: exp.cargo.d, e: exp.cargo.e, s: exp.cargo.s, pods: exp.cargo.pods.length,
      samples: exp.cargo.samples.length }));
    console.log('exp.entered', exp.entered.length, 'reach', exp.reach.length, 'trail', exp.trail.length, 'dug', exp.dug.length, 'moments',
      exp.moments.length, 'warm', exp.warm.length);
  }
  console.log('day', JSON.stringify({ spent: save.day.spent, camps: save.day.camps, camp: save.day.camp,
    hab: Object.keys(save.day.hab).length }), 'ui keys', Object.keys(save.ui).length);
  console.log('exp.live creature keys', distinct(Object.values((exp && exp.live)
    || {}).flatMap((place) => place.cr.flatMap((creature) => Object.keys(creature)))));
  console.log('exp.live fr keys', distinct(Object.values((exp && exp.live)
    || {}).flatMap((place) => place.fr.flatMap((fruit) => Object.keys(fruit)))));
}
