// The playtest worlds (tools/playtest-world-check.mjs; "new worlds only from seeds the bots have walked").
// Rewritten for W5 from the check: the seeds of 1-75 that passed on the land of REALM_REV 12 and REALM_BIOME_V 3 (the first walk pays the first Grow's Energy and the Data, every find reached from its place's
// way in, every place able to reach "0 to take") and on which the realm bot's first day (tools/w4-bot.mjs --read-all, days in a row) ends with at least one habit noted and one sample (a note at near range or a drop at an empty haunt).
// A new world picks its seed from PLAYTEST_SEEDS and nowhere else; when the land changes this file is made again.
// REALM_REV 13 (dead ends of the trail cut back to a cell that shows something) moves only trail arms: the list is the one made on REV 12, its number raised, the check not run again on the new land.
// REALM_REV 15 (the ford change of REV 14 taken back) moves only trail arms, to what REV 13 made: the list is the one made on REV 12, its number raised, the check not run again on the new land. 14 is not reused: a save made on 14 holds the ford-change land.
// REALM_REV 16 (the trail runs on to one grass tile off a ford) moves only trail arms: the list is the one made on REV 12, its number raised, the check not run again on the new land.
// REALM_REV 17 (a ford a trail ran to that crosses nothing is drawn as grass) moves only trail arms and drawn land at such fords: the list is the one made on REV 12, its number raised, the check not run again on the new land.
export const PLAYTEST_REALM_REV = 17;
export const PLAYTEST_BIOME_V = 3;
export const PLAYTEST_SEEDS = [1, 2, 3, 4, 6, 7, 9, 10, 11, 14, 15, 17, 19, 20, 21, 23, 24, 25, 28, 30, 31, 33, 35, 43, 44, 45, 46, 48, 49, 52, 53, 54, 58, 59, 60, 61, 63, 64, 65, 67, 68, 69, 70, 71, 72, 73, 74, 75];
