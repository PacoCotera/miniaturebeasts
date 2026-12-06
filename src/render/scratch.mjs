// The two view-sized pictures every drawer cuts a piece of the world into before it copies part of it on: the edge peek's place and the
// place next door (render/panview.mjs), the look-around's ground and its props and crowns (render/placepic.mjs). Each user fills the
// whole picture first (ground_draw clears it, the sprite chunk is filled with 0) and has copied what it wants out before its draw
// returns; no two of them run at once, so they share these two instead of holding four.
import { VIEW_W, VIEW_H } from '../data/walk.mjs';

export const scratch_ground = new Uint8Array(VIEW_W * VIEW_H);
export const scratch_sprites = new Uint8Array(VIEW_W * VIEW_H);
