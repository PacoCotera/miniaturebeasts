// The places a new game is played in (seed 1, the reference's first playtest seed): a row of three the first start at cell 196 can cross between (cells 195, 196 and 197), and a fourth, cell 211 south of
// cell 195, where a slab lies with a pod under it. Their files are baked/places/<id>.json beside baked/realm.json. The places of any other seed are in baked/seeds/<seed>/ (tools/bake-save.mjs).
export const SET_NEW_SEED = 1;
export const SET_NEW_PLACES = ['g7-35-52', 'g7-36-52', 'g7-37-52', 'g7-35-53'];
