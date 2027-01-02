// The Probe screen and her page: where each piece stands (the reference's drawProbe and drawHer, commit f901589, on its 450 x 600 screen)
// and the numbers they are built from. Plain numbers only.
import {
  PIECE_COUNT, TILE_COUNT, TILE_DOTS, TILE_SKULL, TILE_BEAT, TILE_BOLT, TILE_PIN, TILE_FLAG, TILE_LANDMARK, TILE_LANDMARKQ, TILE_POD,
  TILE_SEEN, TILE_KEEPS, TILE_BED, TILE_TRACKS, TILE_WAY, TILE_TARGET, TILE_REACH, TILE_CURSOR, TILE_STORM, TILE_FOGBANK, TILE_HOLLOW,
  TILE_BEACON, TILE_GATE,
} from './probe-tiles.mjs';

// The Probe's pack (baked/pack/probe.pack): two entries a piece in the order of PIECE_NAME (the picture at 2 * i, its colours after it),
// then the menus' seven icons: the field menu's probe, her page, the map and Wait, and the sealed screen's next, riding and world rows.
export const PROBE_ENTRY_ICON = 2 * PIECE_COUNT;
export const PROBE_ICON_PROBE = 0;
export const PROBE_ICON_HER = 1;
export const PROBE_ICON_MAP = 2;
export const PROBE_ICON_NEXT = 3;
export const PROBE_ICON_RIDING = 4;
export const PROBE_ICON_WORLD = 5;
export const PROBE_ICON_WAIT = 6;
export const PROBE_ICONS = 7;
export const PROBE_ICON_SIZE = 28;
// The paw on a row of "where she keeps" follows the icons: the page's 9 x 9 paw sign at 2x (bark colour).
export const PROBE_ENTRY_PAW = PROBE_ENTRY_ICON + PROBE_ICONS;
export const PROBE_PAW_SIZE = 18;
// The haunt card's place pictures follow the paw, two entries each (the picture, its colours), in the order of the haunt kinds from 1
// (data/diet.mjs HINT_REED to HINT_BED): the reed bank, the shore, tall grass, the grove, the rocks, her bed.
export const PROBE_ENTRY_HAUNT = PROBE_ENTRY_PAW + 1;
export const PROBE_HAUNTS = 6;
export const PROBE_HAUNT_SIZE = 52;
// An Untuva's page picture (96 x 88, the Loika's `her` piece is a Loika's) follows the haunts: the picture, its colours.
export const PROBE_ENTRY_HER_UNTUVA = PROBE_ENTRY_HAUNT + 2 * PROBE_HAUNTS;
export const PROBE_HER_W = 96;
export const PROBE_HER_H = 88;
// A Tuikis's page picture, the same size, follows it: the picture, its colours.
export const PROBE_ENTRY_HER_TUIKIS = PROBE_ENTRY_HER_UNTUVA + 2;
// A Peplos's page picture, the same size, follows it: the picture, its colours.
export const PROBE_ENTRY_HER_PEPLOS = PROBE_ENTRY_HER_TUIKIS + 2;
// A Rupar's, an Azkon's, a Wickle's and a Tuliko's follow it, the same size, each the picture and its colours.
export const PROBE_ENTRY_HER_RUPAR = PROBE_ENTRY_HER_PEPLOS + 2;
export const PROBE_ENTRY_HER_AZKON = PROBE_ENTRY_HER_RUPAR + 2;
export const PROBE_ENTRY_HER_WICKLE = PROBE_ENTRY_HER_AZKON + 2;
export const PROBE_ENTRY_HER_TULIKO = PROBE_ENTRY_HER_WICKLE + 2;
export const PROBE_ENTRIES = PROBE_ENTRY_HER_TULIKO + 2;

// The Probe's reach grid at 2x: a dot is 6 px, the pitch 8; the grid stands at (160, 66); at most 11 cells a side (tier 2's reach of 4,
// 5 with the partner's ring), 88 px: it ends 3 px before the hold's first slot.
export const GROUND_TILE = 64;   // the view's ground is one 64 px tile laid over the view (the reference's viewBg)
export const GRID_X = 160;
export const GRID_Y = 66;
export const GRID_DOT = 6;
export const GRID_PITCH = 8;
export const GRID_MAX = 11;
export const DOT_MAX = GRID_MAX * GRID_MAX;
export const DOT_HERE = 1;       // the cell he stands in (framed amber)
export const DOT_EXPLORED = 2;   // explored: filled mint
export const DOT_SHOWN = 4;      // the cell is in the reach and has a dot
export const DOT_RING = 8;       // the cell is in the partner's outer ring: a gold dot

// The Shield: a plate is 24 x 40 at x = 24 + 30 i, y = 66, with a one pixel outline.
export const PLATE_X = 24;
export const PLATE_STEP = 30;
export const PLATE_Y = 66;
export const PLATE_W = 24;
export const PLATE_H = 40;

// The hold's slots and the Energy held.
export const SLOT_X = 250;
export const SLOT_STEP = 22;
export const SLOT_Y = 76;
export const ENERGY_X = 328;   // the picture's own 16 x 16 box (parity/bake-probe-art.py), the icon 2 px in, at (330, 79)
export const ENERGY_Y = 77;
export const ENERGY_N_X = 350;
export const ENERGY_N_Y = 77;

// The signs met: 40 x 40 tiles, 46 apart, nine a row; four rows stand in the band above the field guide and the list scrolls a row when
// the brackets walk past them (more than 36 met); the brackets stand 3 px outside the tile in focus.
export const TILE_X0 = 21;
export const TILE_Y0 = 230;
export const TILE_PITCH = 46;
export const TILE_COLS = 9;
export const TILE_ROWS = 4;
export const TILE_SIZE = 40;
// The field guide's heading stands here, under the list: the marks' three rows, the signs' heading and a row of signs fit over it.
export const GUIDE_Y = 438;
// The map's marks: the tiles that explain a mark of the map, the reach view or look around. They are a legend, so they stand first in the
// list from the start of every game, in every save, whether or not their first-time line was said. The other tiles are the signs met.
export const MARK_TILES = [
  TILE_DOTS, TILE_SKULL, TILE_BEAT, TILE_BOLT, TILE_HOLLOW, TILE_PIN, TILE_FLAG, TILE_LANDMARK, TILE_LANDMARKQ, TILE_POD, TILE_SEEN,
  TILE_KEEPS, TILE_BED, TILE_TRACKS, TILE_WAY, TILE_TARGET, TILE_REACH, TILE_CURSOR, TILE_STORM, TILE_FOGBANK,
];
export const MARK_N = MARK_TILES.length;
// Tiles of the reference that explain a thing this game has not: no beacon exists and no gate is met in the land (docs/map.md row 16). They
// keep their place in the table (a code of a save names a tile by its number) and are never listed, whatever a converted save spent.
export const TILE_HIDDEN = [TILE_BEACON, TILE_GATE];
export const TILE_SHOWN = TILE_COUNT - MARK_N;   // the most signs met: every tile of data/probe-tiles.mjs that is not a mark

// What the Probe's own price for the next tier costs, the reference's PRICE (tuning.mjs).
export const PRICE_X = 18;   // the band the price stands on: a panel of the view's night, 414 x 38 (two lines)
export const PRICE_Y = 170;
export const PRICE_W = 414;
export const PRICE_H = 38;
export const PRICE_TEXT_X = 26;
export const PRICE_TEXT_Y = 172;   // line one; line two stands one type line below it
export const PRICE_TIER2_ENERGY = 12;
export const PRICE_TIER2_DATA = 4;

// The field guide's tokens stand 138 apart; three fit the screen.
export const GUIDE_SHOWN = 3;
export const GUIDE_STEP = 138;
// The kind's picture stands this far right of its token's left edge and below the heading (the reference's blit at x + 6, 444).
export const GUIDE_PIC_DX = 6;
export const GUIDE_PIC_DY = 24;

// The Probe's top bar: the free room ends where the day strip's frame begins less 8 (the reference's drawTop).
export const PROBE_BAR_RIGHT = 312;

// Her page: one page of the Log's frame for each Loika met.
export const HER_NAME_X = 22;
export const HER_NAME_Y = 74;
