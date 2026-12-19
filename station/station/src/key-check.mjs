// The recovery key as it is typed, for bringing a realm in (Move your realm). Pure; no DOM.
//   typedChars   what was typed as the key's characters: spaces and dashes out, upper case, a leading "MBRK" taken off
//                (recovery.mjs parseRecovery reads the same way; here the word is also taken off while the key is still short).
//   typedGrid    the same characters as the key step's grid: MBRK on the first row, the groups of 4 in pairs, two pairs a row.
//   diagnose     whether the typed key opens the file (its header's `recovery.pub`), and when not, which group is off:
//                  chars  a character the key never uses (U, a symbol): its group, exactly
//                  short, long  how many groups are missing or extra
//                  one    one wrong letter of the alphabet: found by trying each one-letter change (56 x 31) against the header's key,
//                         and its group
//                  other  two or more wrong, or a key of another realm: no group
import { base32Value, parseRecovery, recoveryPub, CHARS } from "../../play/src/realm/recovery.mjs";

const ALPHA = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function typedChars(text) {
  const chars = String(text).toUpperCase().replace(/[\s-]+/g, "");
  return chars.startsWith("MBRK") && chars.length !== CHARS ? chars.slice(4) : chars;
}

// The grid's rows as the key step sets them: MBRK on the first row, a cell a pair of groups ("GGGG-GGGG"), two cells a row; the last
// cell holds what is typed so far.
export function typedGrid(text) {
  const groups = typedChars(text).match(/.{1,4}/g) ?? [], pairs = [], rows = [];
  for (let at = 0; at < groups.length; at += 2) pairs.push(groups.slice(at, at + 2).join("-"));
  for (let at = 0; at < Math.max(pairs.length, 1); at += 2) rows.push([at === 0 ? "MBRK" : "", ...pairs.slice(at, at + 2)].join("\t"));
  return rows;
}

// One wrong letter: the group of the one change that makes the key open the file, or -1.
async function oneOff(chars, pub) {
  for (let at = 0; at < chars.length; at++) {
    for (const letter of ALPHA) {
      if (letter === chars[at].toUpperCase()) continue;
      const tried = await parseRecovery(chars.slice(0, at) + letter + chars.slice(at + 1));
      if (tried.ok && (await recoveryPub(tried.seed)) === pub) return Math.floor(at / 4);
    }
  }
  return -1;
}

// { ok: true, seed } or { ok: false, why, group?, groups? }.
export async function diagnose(text, pub) {
  const chars = typedChars(text), bad = [...chars].findIndex((char) => base32Value(char) < 0);
  if (bad >= 0) return { ok: false, why: "chars", group: Math.floor(bad / 4) };
  if (chars.length !== CHARS) {
    return { ok: false, why: chars.length < CHARS ? "short" : "long", groups: Math.ceil(Math.abs(CHARS - chars.length) / 4) };
  }
  const read = await parseRecovery(chars);
  if (read.ok) return pub && (await recoveryPub(read.seed)) === pub ? { ok: true, seed: read.seed } : { ok: false, why: "other" };
  const group = pub ? await oneOff(chars, pub) : -1;
  return group >= 0 ? { ok: false, why: "one", group } : { ok: false, why: "other" };
}
