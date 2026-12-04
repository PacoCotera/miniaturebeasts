// The pixel desk's map marks come on a dark tile: a fill with a lighter frame along the edge and rounded at the corners. On the map the tile
// shows as a black square round the icon, so the pack of the map marks (tools/art-pack.mjs) is made with the tile clear and only the icon
// left. The tile is the fill and the frame colour reached from the piece's edge; a pixel of the same colours inside the icon (the gate's
// threshold) is not reached, and the frame is taken only within one pixel of the edge.
const FRAME_DEPTH = 1;

// Is the pixel at (col, line) of the piece, on the piece at all, a pixel of the tile: its fill, or its frame within FRAME_DEPTH of the edge?
function tile_has(piece, tile, col, line) {
  if (col < 0 || line < 0 || col >= piece.w || line >= piece.h) return false;
  const colour = piece.pixels[line * piece.w + col];
  if (colour === tile.fill) return true;
  const depth = Math.min(col, line, piece.w - 1 - col, piece.h - 1 - line);
  return colour === tile.frame && depth <= FRAME_DEPTH;
}

// The piece's pixels with its tile made `tile.clear`: the tile is what its fill and frame colours reach, side to side, from the edge.
// piece: { w, h, pixels }; tile: { fill, frame, clear } (colour numbers).
export function mapmark_tile_cleared(piece, tile) {
  const pixels = piece.pixels.slice();
  const open = [];
  for (let col = 0; col < piece.w; col++) open.push([col, 0], [col, piece.h - 1]);
  for (let line = 1; line < piece.h - 1; line++) open.push([0, line], [piece.w - 1, line]);
  while (open.length > 0) {
    const [col, line] = open.pop();
    if (!tile_has(piece, tile, col, line) || pixels[line * piece.w + col] === tile.clear) continue;
    pixels[line * piece.w + col] = tile.clear;
    open.push([col + 1, line], [col - 1, line], [col, line + 1], [col, line - 1]);
  }
  return { ...piece, pixels };
}
