// The Bay's crates and the report of the expedition that ended, between the game record and the save record. A crate's pods and samples are
// rows of POD_MAX and SAMPLE_MAX a crate, laid one crate after another. Like the other restore-*.mjs files they assign the records
// directly and go through no rule; the crate's world-turn facts and events are state/restore-crate.mjs's.
import { POD_MAX, SAMPLE_MAX } from '../data/hold.mjs';
import { BAY } from '../data/cargo.mjs';
import { CASSETTE_CRATE_MAX } from '../data/cassette.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { night_home_set } from './night.mjs';

// A Loika whose pod went home in a crate is never made again by the realm: she is marked home in the night's record. Only a pod of the land
// in play marks that land's table: a pod of another land marks hers when her land is brought in.
function load_crate_pods(rec, game, crate) {
  const bay = game.bay;
  for (let k = 0; k < POD_MAX; k++) {
    const row = crate * POD_MAX + k;
    bay.pod_ground[row] = rec.bay_pod_ground[row];
    bay.pod_how[row] = rec.bay_pod_how[row];
    bay.pod_day[row] = rec.bay_pod_day[row];
    bay.pod_loika[row] = rec.bay_pod_loika[row];
    const home = k < bay.pod_n[crate] && bay.pod_loika[row] !== NO_LOIKA;
    if (home && rec.bay_pod_atlas[row] === game.trip.atlas) night_home_set(game.night, bay.pod_loika[row], bay.num[crate]);
  }
}

function load_bay_crate(rec, game, crate) {
  const bay = game.bay;
  bay.num[crate] = rec.bay_num[crate];
  bay.explored[crate] = rec.bay_explored[crate];
  bay.of[crate] = rec.bay_of[crate];
  bay.pod_n[crate] = rec.bay_pod_n[crate];
  bay.sample_n[crate] = rec.bay_sample_n[crate];
  bay.cass_n[crate] = rec.bay_cass_n[crate];
  for (let k = 0; k < CASSETTE_CRATE_MAX; k++) bay.cass[crate * CASSETTE_CRATE_MAX + k] = rec.bay_cass[crate * CASSETTE_CRATE_MAX + k];
  for (let k = 0; k < 3; k++) bay.mat[crate * 3 + k] = rec.bay_mat[crate * 3 + k];
  load_crate_pods(rec, game, crate);
  for (let k = 0; k < SAMPLE_MAX; k++) {
    bay.sample_item[crate * SAMPLE_MAX + k] = rec.bay_sample_item[crate * SAMPLE_MAX + k];
    bay.sample_from[crate * SAMPLE_MAX + k] = rec.bay_sample_from[crate * SAMPLE_MAX + k];
  }
}

export function load_bay(rec, game) {
  game.bay.count = rec.bay_n;
  for (let crate = 0; crate < BAY; crate++) load_bay_crate(rec, game, crate);
  const report = game.report;
  report.kind = rec.rep_kind;
  report.number = rec.rep_n;
  report.days = rec.rep_days;
  report.places = rec.rep_places;
  report.tier = rec.rep_tier;
  report.data = rec.rep_data;
  report.acts = rec.rep_acts;
  report.sealed = rec.rep_sealed;
  report.pods = rec.rep_pods;
  report.cass = rec.rep_cass;
}

function write_bay_crate(rec, game, crate) {
  const bay = game.bay;
  rec.bay_num[crate] = bay.num[crate];
  rec.bay_explored[crate] = bay.explored[crate];
  rec.bay_of[crate] = bay.of[crate];
  rec.bay_pod_n[crate] = bay.pod_n[crate];
  rec.bay_sample_n[crate] = bay.sample_n[crate];
  rec.bay_cass_n[crate] = bay.cass_n[crate];
  for (let k = 0; k < CASSETTE_CRATE_MAX; k++) rec.bay_cass[crate * CASSETTE_CRATE_MAX + k] = bay.cass[crate * CASSETTE_CRATE_MAX + k];
  for (let k = 0; k < 3; k++) rec.bay_mat[crate * 3 + k] = bay.mat[crate * 3 + k];
  for (let k = 0; k < POD_MAX; k++) {
    const row = crate * POD_MAX + k;
    rec.bay_pod_ground[row] = bay.pod_ground[row];
    rec.bay_pod_how[row] = bay.pod_how[row];
    rec.bay_pod_day[row] = bay.pod_day[row];
    rec.bay_pod_loika[row] = bay.pod_loika[row];
  }
  for (let k = 0; k < SAMPLE_MAX; k++) {
    rec.bay_sample_item[crate * SAMPLE_MAX + k] = bay.sample_item[crate * SAMPLE_MAX + k];
    rec.bay_sample_from[crate * SAMPLE_MAX + k] = bay.sample_from[crate * SAMPLE_MAX + k];
  }
}

export function write_bay(rec, game) {
  rec.bay_n = game.bay.count;
  for (let crate = 0; crate < BAY; crate++) write_bay_crate(rec, game, crate);
  const report = game.report;
  rec.rep_kind = report.kind;
  rec.rep_n = report.number;
  rec.rep_days = report.days;
  rec.rep_places = report.places;
  rec.rep_tier = report.tier;
  rec.rep_data = report.data;
  rec.rep_acts = report.acts;
  rec.rep_sealed = report.sealed;
  rec.rep_pods = report.pods;
  rec.rep_cass = report.cass;
}
