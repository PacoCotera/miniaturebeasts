// The two records main fills and every screen reads, each named once: what the page loaded (`loaded`) and what one picture is drawn from (`scene`).
// A field is added here and nowhere else; main-load.mjs fills the ones that are null here, and main.mjs those of the game in play.
import { veil_new } from './render/veil.mjs';
import { pieces_new } from './render/pieces.mjs';
import { mapfile_place } from './store/mapfile.mjs';
import { SET_SEEDS } from './data/sets.mjs';

// What the page loaded: the files every game shares, then what the game in play adds.
export function loaded_new() {
  return {
    // main-load.mjs load_files
    blocked: null, set: null, art: null, hud: null, look: null, fxart: null, mapart: null, strip: null, faces: null, cards: null, seeds: SET_SEEDS,
    probe: null,   // the Probe screen's art
    // main.mjs game_begin, from the places of the game's seed
    realm: null, places: [], map: null, map_place: mapfile_place,
  };
}

// What one picture is drawn from. g: the game; st: the status record; fx: the effects' record, whose clock (now) and motion are set before each draw; lv: the level of the
// place in play; walk: 1 while the last step was one of a held arrow (the pawn is drawn standing). The art and the light come from main-load.mjs.
export function scene_new(game, status, fx) {
  return {
    g: game, lv: null, st: status, fx, now: 0, motion: 1, walk: 0, veil: veil_new(), pz: pieces_new(),
    hold_art: null, pieces_art: null, wart: null, light: null,
  };
}
