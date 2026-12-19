// Move your realm, the Station's side of taking the realm out as a file. No DOM and no game module: the host hands in the stores, the
// clock, the relay to the page's Companion side (sleep.mjs makeShellAsk) and the way a file is saved, so Node runs it as it is.
//   The recovery key: made the first time a realm is taken out (recovery.mjs), shown once. Its seed lives in this page's memory only,
//   as the words of the key (`lines`) and nothing else; no byte of it is written anywhere. At the hold ("I have it") only { kid, pub }
//   is kept, under RECOVERY_KEY: the half that checks the key.
//   Taking out: prepareSleep (the Caddy part is `{}`: the web page has no Caddy) -> the Companion's signature, asked of the page through
//   the shell relay (one op, "file": no lock, no tombstone, so the realm in play is untouched) -> assembleSleepFile -> verifySleepFile
//   against the Companion's pub the Station trusts -> the file is saved by the browser -> its hash goes to the Station's ledger as
//   committed (the file is this device's own: waking it later needs no key).
//   The page's Companion side hands its pub to the Station at the dock (`companion.pub` of `mb-dock`; companions.mjs, trust on first use).
import {
  prepareSleep, assembleSleepFile, verifySleepFile, parseSleepFile, wakeCheck, fileHash, MAX_BYTES, SAVE_V,
} from "../../play/src/realm/sleepfile.mjs";
import { recoveryLines, recoveryPub, kid as kidOf } from "../../play/src/realm/recovery.mjs";
import { hexEncode } from "../../play/src/realm/b64.mjs";
import { LEDGER_KEY } from "./sleep.mjs";
import { factsOf } from "./copies.mjs";
import { diagnose } from "./key-check.mjs";

export const RECOVERY_KEY = "mbrw-recovery";   // { kid, pub }: the half of the key that checks it. Never the seed.
const pad2 = (num) => String(num).padStart(2, "0");
export function fileName(ms) {
  const day = new Date(ms);
  return `miniature-beasts-realm-${day.getFullYear()}-${pad2(day.getMonth() + 1)}-${pad2(day.getDate())}.mbr`;
}
const no = (why) => ({ ok: false, why });

// A key that was kept: { kid, pub }, or null.
function readKey(store) {
  try {
    const rec = JSON.parse(store.getItem(RECOVERY_KEY));
    return typeof rec?.kid === "string" && typeof rec?.pub === "string" ? { kid: rec.kid, pub: rec.pub } : null;
  } catch { return null; }
}
// A ledger that does not read is never written over (sleep.mjs): the throw is a refusal.
function ledgerAdd(host, sha, wid) {
  const raw = host.store.getItem(LEDGER_KEY), list = raw == null ? [] : JSON.parse(raw);
  if (!Array.isArray(list)) throw new Error("move: the ledger is unreadable");
  host.store.setItem(LEDGER_KEY, JSON.stringify([...list, { sha, state: "committed", wid, at: host.now() }]));
}

// The file for the stored save: prepared, signed by the Companion (through the page), assembled and verified. { ok, file, wid } or no(why).
async function buildFile(host, recovery) {
  const who = host.companion(), pub = who && host.pubOf(who.id);
  if (!pub) return no("no sign");
  host.flush();
  let save, prep;
  try { save = JSON.parse(host.store.getItem(host.saveKey())); } catch { return no("no save"); }
  const companion = { id: who.id, name: who.name ?? "", pub };
  try { prep = await prepareSleep({ save, caddy: {}, companion, recovery, slept: host.now() }); } catch { return no("no save"); }
  const ack = await host.ask("file", { signed: prep.signed, wid: save.wid });
  if (ack?.ok !== true || typeof ack.sig !== "string") return no(ack?.why === "lifted" ? "not docked" : "no sign");
  let file;
  try { file = await assembleSleepFile(prep, ack.sig); } catch { return no("no sign"); }
  const sound = file.bytes.length <= MAX_BYTES && (await verifySleepFile(file.bytes, { pub })).ok;
  return sound ? { ok: true, file, wid: save.wid } : no("no sign");
}

async function makeKey(host, memory) {
  const seed = host.seed(), lines = await recoveryLines(seed), pub = await recoveryPub(seed);
  memory.pending = { lines, kid: await kidOf(pub), pub };
  return memory.pending;
}
// The hold on "I have it": only now is the key kept (its public half).
function confirmKey(host, memory) {
  const { pending } = memory;
  if (!pending) return false;
  try { host.store.setItem(RECOVERY_KEY, JSON.stringify({ kid: pending.kid, pub: pending.pub })); } catch { return false; }
  if (!readKey(host.store)) return false;
  memory.pending = null;
  return true;
}
// The file made, saved by the browser and written to the ledger. { ok: true, name, sha } or no(why).
async function saveOut(host, memory, recovery) {
  const made = await buildFile(host, recovery);
  if (!made.ok) return made;
  const name = fileName(host.now());
  if (!host.download(name, made.file.bytes)) return no("not saved");
  try { ledgerAdd(host, made.file.sha, made.wid); } catch { return no("not saved"); }
  memory.saved = name;
  return { ok: true, name, sha: made.file.sha };
}
// Takes the realm out. Returns { ok: true, name, sha } or { ok: false, why }, why one of "not docked", "no key" (no key kept to put in the
// header), "no save", "no sign", "not saved".
async function takeOut(host, memory) {
  if (memory.busy) return no("not saved");
  if (!host.docked()) return no("not docked");
  const recovery = readKey(host.store);
  if (!recovery) return no("no key");
  memory.busy = true;
  try { return await saveOut(host, memory, recovery); } finally { memory.busy = false; }
}

// ---- bringing a file in ----
// The file chosen: checked before anything changes. { ok: true } (it is kept in memory as `incoming`) or { ok: false, why },
// why one of "not a file" (over 8 MB, not a realm file), "damaged", "old" (a realm of an earlier save version).
// `known`: the file's hash is in this Station's ledger and its header's Companion key is this page's Companion's:
// no key is typed then.
const NOT_A_FILE = new Set(["size", "format", "magic", "header", "kind", "version"]);
function ledgerOf(host) {
  try {
    const list = JSON.parse(host.store.getItem(LEDGER_KEY));
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}
const shaped = (body) => typeof body?.companion?.save === "string" && typeof body.companion.wid === "string"
  && !!body.station && typeof body.station === "object";
// the file's own checks: { header, body } or { why }
async function checked(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length > MAX_BYTES) return no("not a file");
  const seen = await verifySleepFile(bytes);
  if (!seen.ok) return no(NOT_A_FILE.has(seen.why) ? "not a file" : "damaged");
  if (seen.header.save?.v !== SAVE_V) return no("old");
  const body = JSON.parse(parseSleepFile(bytes).bodyLine);
  return shaped(body) ? { header: seen.header, body } : no("damaged");
}
async function readFile(host, memory, bytes) {
  memory.incoming = null;
  const seen = await checked(bytes);
  if (seen.why) return seen;
  const { header, body } = seen;
  const who = host.companion(), sha = await fileHash(bytes);
  const known = !!who && header.companion.pub === host.pubOf(who.id)
    && ledgerOf(host).some((one) => one.sha === sha && one.state === "committed");
  const facts = factsOf(JSON.stringify({ ...body.companion, st: body.station }));
  memory.incoming = { bytes, header, body, sha, known, facts, slept: header.slept };
  return { ok: true };
}
// The proof, at the hold: a known file's is the docked Companion's signature over a fresh challenge; any other file's is the typed key.
// { ok: true } or { ok: false, why, group?, groups? }, why "not docked", "no sign", "proof",
// or the key's ("chars", "short", "long", "one", "other").
async function prove(host, memory, typed) {
  const file = memory.incoming;
  if (!file) return no("no file");
  if (file.known) {
    const challenge = "mb-wake-proof\n" + hexEncode(host.seed().slice(0, 16)) + "\n" + file.sha;
    const ack = await host.ask("proof", { challenge });
    if (ack?.ok !== true || typeof ack.sig !== "string") return no(ack?.why === "lifted" ? "not docked" : "no sign");
    const proof = { companionSig: ack.sig, challenge, ledgers: [ledgerOf(host)] };
    return (await wakeCheck(file.bytes, proof)).ok ? { ok: true } : no("proof");
  }
  const found = await diagnose(typed, file.header.recovery?.pub ?? null);
  if (!found.ok) return found;
  return (await wakeCheck(file.bytes, { recoveryText: typed, ledgers: [] })).ok ? { ok: true } : no("other");
}
// A realm that came in with a key: this device keeps that key's public half only when it has none; with its own it keeps its own.
function keepIncomingKey(host, memory) {
  const given = memory.incoming?.header.recovery;
  if (readKey(host.store) || !given) return;
  try {
    host.store.setItem(RECOVERY_KEY, JSON.stringify({ kid: given.kid, pub: given.pub }));
  } catch { /* the key stays unkept */ }
}

// host: { store (getItem, setItem), saveKey() -> the save's key, companion() -> { id, name } | null,
//         pubOf(id) -> the pub the Station trusts, ask(op, fields) -> Promise<ack>, now() -> ms,
//         seed() -> 32 random bytes, download(name, bytes) -> bool, docked() -> bool,
//         flush() -> writes the Station's part of the save,
//         pick(onBytes) -> opens the browser's file picker at once and hands the chosen file's bytes (or null: too big) to onBytes }
// pending: a key made and not yet written down (memory only); saved: the name of the file last saved, for the list's line.
export function makeMove(host) {
  const memory = { pending: null, saved: null, busy: false };
  return {
    makeKey: () => makeKey(host, memory), confirmKey: () => confirmKey(host, memory), takeOut: () => takeOut(host, memory),
    // bringing in: the file picker (pick(done) opens it at once, in the press that asked), the file's checks, the proof, the key kept
    pick: (done) => host.pick(async (bytes) => done(await readFile(host, memory, bytes))),
    prove: (typed) => prove(host, memory, typed),
    keepKey: () => keepIncomingKey(host, memory),
    drop: () => { memory.incoming = null; },
    get incoming() { return memory.incoming; },
    // what Settings shows: the kept key's id, the unconfirmed key's words, the file last saved, the file chosen to come in
    get state() {
      const file = memory.incoming;
      const incoming = file && { facts: file.facts, slept: file.slept, known: file.known, wid: file.body.companion.wid };
      return { key: readKey(host.store), pending: memory.pending, saved: memory.saved, incoming };
    },
    get busy() { return memory.busy; },
  };
}
