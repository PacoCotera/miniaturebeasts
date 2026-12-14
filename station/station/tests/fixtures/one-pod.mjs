// A Station with ONE wild Loika pod on the shelf, for the tests that need a pod to work on. A new game starts with none.
import * as S from "../../src/state.mjs";
import { seedFromText } from "../../../core/base/random.mjs";
export function oneStation(wid, turn, now = Date.now()) {
  const st = S.freshSt(wid, turn, now), gs = seedFromText("first-pod:" + wid) >>> 0;
  S.openCrates(st, null, S.DEFAULT_SETTINGS, now, [{ id: "first", n: 0, turn: st.turn, at: now, e: 0, d: 0, s: 0, pods: [{ id: "p0", species: "S01", sp: 0, g: "meadow", how: "calm", gs, k: null }] }]);
  return st;
}
