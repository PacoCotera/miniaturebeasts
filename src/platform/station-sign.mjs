// The Companion's side of taking the realm out as a file: its signing key and the answer to the Station's one `mb-sleep` ask, op "file"
// (station/station/src/move.mjs). One Ed25519 pair for each Companion id (the Station's keys.mjs companionKey, IndexedDB `mb-keys`; the
// private half is a CryptoKey that is never exported). The Station asks through the frame (station-frame.mjs, the one relay: no second
// channel) and the page signs only while the Companion is docked, and only a header that is this Companion's own. The pub goes to the
// Station in the dock word (`mb-dock`, companion.pub: station-frame.mjs frame_dock); the Station keeps the first it sees (companions.mjs,
// trust on first use). Not C-shaped, never ported (the device signs in its own firmware). The Station's files are loaded by their
// address, the way cassettes.mjs loads them, so the page imports nothing of the Station.
const STATION = new URL('../../station/', import.meta.url).href;

const MAGIC = 'MBR1';
const KIND = 'mb-realm-sleep';

// The key of Companion `id`: { pub, sign(text) -> base64url signature }, or null where the browser cannot make an Ed25519 key. Made once;
// the same ever after.
export async function sign_key(id) {
  try {
    const keys = await import(STATION + 'play/src/realm/keys.mjs');
    const pair = await keys.companionKey(keys.idbStore(), id);
    return { pub: pair.pub, sign: (text) => keys.sign(pair.privateKey, text) };
  } catch {
    return null;
  }
}

// The header of "MBR1\n" + the header line, or null when the text is not one that says it is a realm file.
function header_of(signed) {
  if (typeof signed !== 'string' || !signed.startsWith(MAGIC + '\n')) return null;
  try {
    const header = JSON.parse(signed.slice(MAGIC.length + 1));
    return header !== null && typeof header === 'object' && header.kind === KIND && header.v === 1 ? header : null;
  } catch {
    return null;
  }
}

// The answer to the Station's ask for a file's signature: `signed` is "MBR1\n" + the header line. It is signed only when the header
// names this Companion (its id, its key) and says it is a realm file. Returns { ok: true, sig } or { ok: false, why }.
export async function sign_file(key, id, signed) {
  if (key === null) return { ok: false, why: 'no key' };
  const header = header_of(signed);
  if (header === null) return { ok: false, why: 'not a header' };
  const who = header.companion;
  if (who === null || typeof who !== 'object' || who.id !== id || who.pub !== key.pub) return { ok: false, why: 'pub' };
  return { ok: true, sig: await key.sign(signed) };
}

// The answer to the Station's ask for a proof that this Companion is here: the realm file being brought in is one it took out. The
// challenge is "mb-wake-proof", a fresh number and the file's hash, and nothing else is signed (never a header: sign_file is that).
// Returns { ok: true, sig } or { ok: false, why }.
export async function sign_challenge(key, challenge) {
  if (key === null) return { ok: false, why: 'no key' };
  const shaped = typeof challenge === 'string' && /^mb-wake-proof\n[0-9a-f]{32}\n[0-9a-f]{64}$/.test(challenge);
  if (!shaped) return { ok: false, why: 'not a challenge' };
  return { ok: true, sig: await key.sign(challenge) };
}
