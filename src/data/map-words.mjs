// The words of the map screen, by code: the editor's (internal repo bus 0958ef6e0e, 2026-12-02). Each fits the bottom line's 18 characters.
// The back word carries no arrow of its own: the bottom line draws the back arrow before it, as it does for "Leave" in a place.
export const WORD_MAP_ROW = 'Map';                    // the field menu's row
export const WORD_MAP_CLOSE = 'Leave';                // what back does on the map (the bottom line)
export const WORD_MAP_CALL_WHOLE = 'Call · whole land';
export const WORD_MAP_CALL_CLOSER = 'Call · your reach';

// The start map's storm words for the cell under the cursor (the reference's START_TEXT), copied as the reference says them.
export const WORD_STORM_IN = 'in the storm';
export const WORD_STORM_BEHIND = 'storm moving away';
export const WORD_STORM_ACTIONS = ['storm here in ', ' action', ' actions'];   // before the number, after it for one, after it for more
