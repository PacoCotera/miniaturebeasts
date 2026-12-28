// The land maker's hash by position (the reference's decor hash): whole numbers; the share is the hash over 2^32, a division to a double,
// kept as the reference has it. The land maker (land/decor-k.mjs names them H and U) and the Hills' heather, made when a
// place loads (store/heather.mjs), both read this one.
export function hash_mix(seed_bits) {
  let hash = seed_bits ^ (seed_bits >>> 16);
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

// The hash of a seed, a tag and a position (and a salt): a whole number below 2^32.
export function hash_pos(seed, tag, across, down, salt) {
  let hash = Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(tag, 0x85ebca6b);
  hash = hash_mix(hash ^ Math.imul(across | 0, 0xc2b2ae35));
  hash = hash_mix(hash ^ Math.imul(down | 0, 0x27d4eb2f));
  return hash_mix(hash ^ Math.imul(salt | 0, 0x165667b1));
}

// The share of that hash, in [0, 1): a division to a double.
export function hash_share(seed, tag, across, down, salt) {
  return hash_pos(seed, tag, across, down, salt) / 4294967296;
}
