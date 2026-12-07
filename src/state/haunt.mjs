// The empty haunt card and the trail to a haunt (docs/map.md, Follow), as the game keeps them, none of it saved: the Loika whose prints
// were just read and what they say (the card's words, ui/haunt-card.mjs), the tile of the haunt she went to when her prints point, and the
// tile the dotted trail leads to once the card's Follow chose it. -1 is none. The rule writes the read, the card shuts it, and
// the target's rules (rules/target.mjs) clear the trail when he comes to the haunt or leaves the place.
export function haunt_new() {
  return { who: -1, say: 0, kind: 0, to_x: -1, to_y: -1, follow_x: -1, follow_y: -1 };
}

// Her prints were read: Loika `who`, her print (data/prints.mjs PRINT_SAY_*), the haunt she left (data/diet.mjs HINT_*). They point to
// no haunt until haunt_to_put says where, so a print that points to none has no Follow on its card.
export function haunt_put(rec, who, say, kind) {
  rec.who = who;
  rec.say = say;
  rec.kind = kind;
  rec.to_x = -1;
  rec.to_y = -1;
}

// Her prints point to the haunt at tile (x, y).
export function haunt_to_put(rec, x, y) {
  rec.to_x = x;
  rec.to_y = y;
}

// The card is shut.
export function haunt_clear(rec) {
  rec.who = -1;
}

// The dotted trail leads to tile (x, y) of his place, or is gone for x of -1.
export function haunt_follow_put(rec, x, y) {
  rec.follow_x = x;
  rec.follow_y = y;
}
