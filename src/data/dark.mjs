// What a dark Probe refuses (index.html f901589 darkRefuse :3877-3879, asked at :1370 :1912 :2900 :2995-3021 :3046-3061 :3091
// :3143 :3149 :3206): the one table, read in one place where a press is handed to
// its rule (rules/press.mjs for a place, rules/expedition.mjs for the reach view), never in each rule. The Call is an action;
// every take, the offer and a strike mark read are check codes. Walking, keeping still,
// turning to face a thing, the way back and End work as before: they are not here.
import {
  ACT_COUNT, ACT_CALL, CHECK_COUNT, CHECK_PICK, CHECK_TAKE_CASSETTE, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_POD, CHECK_DIG_POD, CHECK_OFFER,
  CHECK_OFFER_HOLD, CHECK_TAKE_HER, CHECK_SWAP,
  CHECK_TAKE_CHARGE, CHECK_TAKE_DEW, CHECK_READ_MARK, CHECK_TAKE_TUFT, CHECK_PRESS_STONE, CHECK_PRESS_TREE,
  CHECK_PUT_DOWN,
} from './codes.mjs';

export const DARK_REFUSES_ACT = new Uint8Array(ACT_COUNT);
export const DARK_REFUSES_CHECK = new Uint8Array(CHECK_COUNT);

DARK_REFUSES_ACT[ACT_CALL] = 1;   // the Call, on the reach view and in a place (callMap :1912, callPlace :3206)

DARK_REFUSES_CHECK[CHECK_PICK] = 1;         // a bush picked or shaken (pickBush :3001, shakeBush :2995), fruit picked up (pickUp :3006)
DARK_REFUSES_CHECK[CHECK_TAKE_MAT] = 1;     // what a slab left (takeSlabLeft :3046)
DARK_REFUSES_CHECK[CHECK_TAKE_FIND] = 1;    // a slab's find
DARK_REFUSES_CHECK[CHECK_POD] = 1;          // a pod (takePod :3091)
DARK_REFUSES_CHECK[CHECK_DIG_POD] = 1;      // a buried pod, dug up: the same take
DARK_REFUSES_CHECK[CHECK_OFFER] = 1;        // fruit offered to a wild Loika (offer :3149)
DARK_REFUSES_CHECK[CHECK_OFFER_HOLD] = 1;   // the offer's hold (offerHold :3142 asks darkRefuse first)
DARK_REFUSES_CHECK[CHECK_TAKE_HER] = 1;     // her pod's confirm (:2900)
DARK_REFUSES_CHECK[CHECK_SWAP] = 1;         // the same, with the Case full
DARK_REFUSES_CHECK[CHECK_TAKE_CHARGE] = 1;  // a stone's charge (takeCharge :3061)
DARK_REFUSES_CHECK[CHECK_TAKE_DEW] = 1;     // a cup's dew (takeDew :3057)
DARK_REFUSES_CHECK[CHECK_READ_MARK] = 1;    // a strike mark read (readStrike :1370)
DARK_REFUSES_CHECK[CHECK_TAKE_TUFT] = 1;    // a tuft (takeTuft :3021)
DARK_REFUSES_CHECK[CHECK_TAKE_CASSETTE] = 1;   // a cassette taken: the same hands as a tuft's
DARK_REFUSES_CHECK[CHECK_PRESS_STONE] = 1;  // fruit pressed (pressFruit :3012)
DARK_REFUSES_CHECK[CHECK_PRESS_TREE] = 1;
// the fruit in the hand: none is held while dark, so this is never asked; kept so the table says every fruit act
DARK_REFUSES_CHECK[CHECK_PUT_DOWN] = 1;  
