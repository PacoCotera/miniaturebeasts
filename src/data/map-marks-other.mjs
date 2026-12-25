// The marks the map, the reach view and look around draw that are not a row of data/map.mjs MAPMARK_ROWS, each with its Probe tile.
// Kept apart so the map's own table stays small. Read by the tests only (render/mapmarks.test.mjs).
import { MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SIZE_CLOSE } from './map.mjs';
import {
  TILE_WAY, TILE_TARGET, TILE_REACH, TILE_CURSOR, TILE_STORM, TILE_FOGBANK, TILE_CHARGED, TILE_WARM, TILE_DEW, TILE_TUFT, TILE_FRUIT,
  TILE_POD, TILE_STRIKE,
} from './probe-tiles.mjs';

const REACH = 1 << MAP_SIZE_REACH;
const WHOLE = 1 << MAP_SIZE_WHOLE;
const CLOSE = 1 << MAP_SIZE_CLOSE;

// What else the map, the reach view and look around draw that is not a row above (a piece or a line of the map, a thing of the place
// marked in look around), each with the Probe tile that names it and where it stands (the sizes of a row: the map and the reach view
// at REACH, the map's whole land at WHOLE, look around at CLOSE). With the rows above this is every mark a player can see there;
// a mark with no tile fails the test of data/map.test.mjs.
export const MAP_MARKS_OTHER = [
  { name: 'the way to the target: dots, arrows', at: 'MAPPIECE_DOT_WAY_20, MAPPIECE_WAY_ARROW_20', tile: TILE_WAY, sizes: REACH | WHOLE },
  { name: 'the target place\'s four corner marks', at: 'MAPPIECE_CORNER_20', tile: TILE_TARGET, sizes: REACH | WHOLE },
  { name: 'the reach\'s dashed square', at: 'MAPREACH_DASH_ON', tile: TILE_REACH, sizes: REACH | WHOLE },
  { name: 'the cursor\'s orange frame', at: 'render/map.mjs cursor_draw', tile: TILE_CURSOR, sizes: REACH | WHOLE },
  { name: 'the storm: edges, bolts, arrows', at: 'MAPPIECE_ARROW_E_20, MAPSTORM_DASH_ON', tile: TILE_STORM, sizes: REACH | WHOLE },
  { name: 'a fog bank', at: 'render/mapweather.mjs', tile: TILE_FOGBANK, sizes: REACH | WHOLE },
  { name: 'a charged stone in look around', at: 'LOOK_MARK_CHARGE', tile: TILE_CHARGED, sizes: CLOSE },
  { name: 'a warm stone in look around', at: 'LOOK_MARK_WARM', tile: TILE_WARM, sizes: CLOSE },
  { name: 'a full dew cup in look around', at: 'LOOK_MARK_DEW', tile: TILE_DEW, sizes: CLOSE },
  { name: 'a tuft lying on the ground in look around', at: 'LOOK_MARK_TUFT', tile: TILE_TUFT, sizes: CLOSE },
  { name: 'a bush with fruit in look around', at: 'LOOK_MARK_FRUIT', tile: TILE_FRUIT, sizes: CLOSE },
  { name: 'a pod to take in look around', at: 'LOOK_MARK_POD', tile: TILE_POD, sizes: CLOSE },
  { name: 'a strike mark to read in look around', at: 'LOOK_MARK_STRIKE', tile: TILE_STRIKE, sizes: CLOSE },
];
