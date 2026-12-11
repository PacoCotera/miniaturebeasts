// The rooms the face shows and the rooms its next draw needs pictures of (the host and the core ask these).
import { G, UI } from "./game.mjs";
import * as S from "./state.mjs";
import { shownRoom, roomPictureIds } from "./views/room-props.mjs";
import { roomLoaded } from "./masters.mjs";
// The pictures a light puts on the face, by their ids (their sizes from the specs that place them): the host drops them once props with the next light are taken.
export const shownRoomNow = () => shownRoom(G.st, UI.screen === "habitat" || UI.screen === "sitting" ? UI.hab.id : UI.meet ?? null);   // the room on the face: st.face.room, or the room of the mibi met (Home) or up close (Habitat, the sitting)
// The rooms the next draw needs pictures of: the room shown, and the room Add a room? previews while its panel is open. The page draws nothing new until they are placed (masters.mjs ensureRoom).
export const roomsWanted = () => {
  const rooms = [shownRoomNow()], placer = UI.hab.placer;
  if (UI.screen === "habitat" && placer && /^room\.\d$/.test(placer.ring)) rooms.push(+placer.ring.slice(5));   // the room the placer's ring is on
  if (UI.screen === "vivarium" && UI.panel?.screen === "vivarium") { const n = S.roomCount(G.st, G.settings); if (n < S.ROOMS_MAX) rooms.push(n); }
  return rooms;
};
export const roomsPending = () => roomsWanted().filter((r) => !roomLoaded(r));
export const lightIds = (light, room = shownRoomNow()) => roomPictureIds(room, light);   // the shown room's painting, near view, pieces and (Roots) bed in a light: the host drops them once props with the next light (or room) are taken
