// The words of the map screen, by code: the editor's (internal repo bus 0958ef6e0e, 2026-12-02). Each fits the bottom line's 18 characters.
// The back word carries no arrow of its own: the bottom line draws the back arrow before it, as it does for "Leave" in a place.
export const WORD_MAP_ROW = 'Map';                    // the field menu's row
export const WORD_MAP_CLOSE = 'Leave';                // what back does on the map (the bottom line)
export const WORD_MAP_CALL_WHOLE = 'Call · whole land';
export const WORD_MAP_CALL_CLOSER = 'Call · your reach';

// The reach view's words, copied from the reference's MAP_TEXT: the cell he faces, a shut side, a cell not shown, one past the reach.
export const WORD_MAP_AHEAD = 'Ahead: ';
export const WORD_MAP_CLIFF = 'cliff';
export const WORD_MAP_FOG = 'fog';
export const WORD_MAP_RANGE_EDGE = 'edge of range';
export const WORD_TEACH_GO = 'Press ✓ to go into this place';   // the reference's FIRST_TEXT.teach.go

export const WORD_START_NOTE = 'storm start';   // the start map's title bar, right side (the reference's START_TEXT.noteWeather)

// The start map's storm words for the cell under the cursor (the reference's START_TEXT), copied as the reference says them.
export const WORD_STORM_IN = 'in the storm';
export const WORD_STORM_BEHIND = 'storm moving away';
export const WORD_STORM_ACTIONS = ['storm here in ', ' action', ' actions'];   // before the number, after it for one, after it for more
