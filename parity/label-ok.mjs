// The check label of a replay press, the reference's against the rewrite's. The same word; or the rewrite says nothing where the reference's is another step's (a Loika's "Keep still · until dusk", "Put down the
// fruit", "Read her prints"); or, in a place the replay holds alone, the Call's lead has no neighbour to point at, so the reference's "Turn <way>" is "Keep still" there (check-core-3 holds the neighbours and
// compares the lead).
export function label_ok(want, got, alone) {
  if (got === '' || got === want) return true;
  return alone && got === 'Keep still' && /^Turn (north|south|east|west)$/.test(want);
}
