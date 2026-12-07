// The rules check-sizes and check-maint share for counting src/ and tools/ as two folders (lead,
// 12-03: tools/ is code a maintainer reads too).
// Each folder has its own floor and the checks print each folder's count and the SUM. A move of a file between the folders
// lowers one count and raises the other by the same:
// so the ratchet is on the sum (the two floors added: no new floor), and an offender that only changed folder is the
// same offender, matched by file name and function.
import { FOLDER_ROOTS } from './src-parse.mjs';

export const FOLDERS = Object.keys(FOLDER_ROOTS);

// src/ is split into layers by its top folders; tools/ and station/ are each one layer named after the folder.
export const is_one_layer = (folder) => folder !== 'src';
// What a path of the folder is shown with: src/ paths are bare, the others carry their folder.
export const shown_prefix = (folder) => (is_one_layer(folder) ? folder + '/' : '');

export const total = (by_folder) => FOLDERS.reduce((sum, folder) => sum + by_folder[folder], 0);

// "src: 3, tools: 5, sum 8".
export const counts_text = (by_folder) => FOLDERS.map((folder) => folder + ' ' + by_folder[folder]).join(', ') + ', sum '
  + total(by_folder);

// An offender key ("file function" or "file") without the folders in the file's path: what a move keeps.
export function moved_key(key) {
  const [file, ...rest] = key.split(' ');
  return [file.split('/').pop(), ...rest].join(' ');
}

// The offenders held in each folder that are not on that folder's floor list, minus those that only moved: the same name stands on the
// other folder's list and is no longer held there.
// held: { folder: Map or Set of keys }; listed: { folder: array of keys on the floor }. Returns { folder: [keys] }.
export function fresh_offenders(held, listed) {
  const gone = new Set();
  for (const folder of FOLDERS) for (const key of listed[folder]) if (!held[folder].has(key)) gone.add(moved_key(key));
  const fresh = {};
  for (const folder of FOLDERS) fresh[folder] = [...held[folder].keys()].filter((key) => !listed[folder].includes(key)
    && !gone.has(moved_key(key)));
  return fresh;
}
