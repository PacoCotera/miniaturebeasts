// The words the page says about a save it was handed, by the converter's result code (data/save-limits.mjs SAVE_ERR_*) and by what stopped
// it opening. Plain text, one line each.
export const SAVE_WORDS = {
  1: 'That is not a save this game can read.',
  2: 'That save is from a newer game than this one.',
  3: 'That save is from an older version that the game starts over from (7 or 9).',
  4: 'That save holds more than this game\'s record has room for.',
  5: 'That save has a field this game\'s record cannot hold.',
  6: 'That save has only the Station\'s part, no world.',
};
export const WORD_NOT_JSON = 'That file is not a save.';
export const WORD_NOT_BAKED = 'The land of that save is not baked for this game yet.';
export const WORD_NOT_HELD = 'That save stands in a place this game does not hold yet.';
export const WORD_STORED_UNREAD = 'The game kept in this browser could not be read; it is kept as it is and a new game starts.';
export const WORD_OPENED = 'Opened his save. ';
