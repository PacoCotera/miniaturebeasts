import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
// The Rupar's game frames for tools/bake-creature-art.mjs (signed the same way, slot pixel/rupar-game/<name>): her idle (4, one a
// beat; idle-2 is the file of idle-1 and idle-3 the file of idle-0) and her walk (6, one a half step). Her other poses keep her
// idle, what the game draws for her when she eats, is alert or shakes.
export const RUPAR_FRAMES = [
  { name: 'idle-0', sign: '37bd70d932',
    sha256: 'b69e4f2b3db5d9250c5d4e9a663a8a153e4ac53d3b528c087fa7cc93ebf90707' },
  { name: 'idle-1', sign: '733ecb337d',
    sha256: '4b1b2f8dcc77379f058d28bcc40dd0a7b228dc2554cc467e3dc8ff7a1fe696d1' },
  { name: 'idle-2', sign: '733ecb337d',
    sha256: '4b1b2f8dcc77379f058d28bcc40dd0a7b228dc2554cc467e3dc8ff7a1fe696d1' },
  { name: 'idle-3', sign: '37bd70d932',
    sha256: 'b69e4f2b3db5d9250c5d4e9a663a8a153e4ac53d3b528c087fa7cc93ebf90707' },
  { name: 'walk-0', sign: '88492c802c',
    sha256: 'baa751e492fabc3d8cb06903954c47484e654fdeebe141aeff468a678982fe64' },
  { name: 'walk-1', sign: '26fdcc9039',
    sha256: 'faf4492a80cad6144aac8f8f1ad22605dc174ed165c869c18fd4619fa76bd2de' },
  { name: 'walk-2', sign: '1cf3731a72',
    sha256: '9f93577b71c1efee24af22dd199b400287396d90ddc8209f468c87d33a81e202' },
  { name: 'walk-3', sign: 'f7190d76a1',
    sha256: '46c8efb414e97cc8524448c04da58f7ce57c21f4f3e7abe37eb7eef1940aed9e' },
  { name: 'walk-4', sign: '7c85522f8d',
    sha256: '8f14a14186de4c06cd3f0c6b54dce08ed12e0c27866d2f4ec3041d80e339cc37' },
  { name: 'walk-5', sign: '499690ba1d',
    sha256: '2311d9acb59d5c4cc1a3359cb3f25d2e8dd5edeaa41ea5929f75c81e412eb148' },
];
export const RUPAR_FOLDER = 'tools/credit-runner/runs/rupar-game-frames-2/sel/';
// Her eat (4, one a beat while she eats; eat-0 is idle-0's file and eat-3 the file of eat-1) and her sleep (4, one a beat while she lies
// curled; sleep-2 is the file of sleep-1 and sleep-3 the file of sleep-0), signed the same way (slots pixel/rupar-game/eat-1, eat-2,
// sleep-0 and sleep-1). A Rupar eats and sleeps only in these; her other poses keep her idle.
export const RUPAR_EAT_FRAMES = [
  { name: 'eat-0', sign: '37bd70d932',
    sha256: 'b69e4f2b3db5d9250c5d4e9a663a8a153e4ac53d3b528c087fa7cc93ebf90707' },
  { name: 'eat-1', sign: '87b73eae45',
    sha256: 'ba003ab47909ead31b24578bc74961f2b4094cc390ceca2c303064445b21157a' },
  { name: 'eat-2', sign: 'cdc84a2f30',
    sha256: 'dcf766c09d9ea20b82d72202ac73c256349d20c9240955180f6f60707ff3b902' },
  { name: 'eat-3', sign: '87b73eae45',
    sha256: 'ba003ab47909ead31b24578bc74961f2b4094cc390ceca2c303064445b21157a' },
];
export const RUPAR_SLEEP_FRAMES = [
  { name: 'sleep-0', sign: '22c9a69b13',
    sha256: 'a6da5bb8e91a6799f6ba507a88dc795a16ea1ffd168125055a2847bf6a71d462' },
  { name: 'sleep-1', sign: 'b0e58c6f0b',
    sha256: '122af54d080fd2df02addfc7ef82c85e15d0efe39b833bf45879ccb7c545fff4' },
  { name: 'sleep-2', sign: 'b0e58c6f0b',
    sha256: '122af54d080fd2df02addfc7ef82c85e15d0efe39b833bf45879ccb7c545fff4' },
  { name: 'sleep-3', sign: '22c9a69b13',
    sha256: 'a6da5bb8e91a6799f6ba507a88dc795a16ea1ffd168125055a2847bf6a71d462' },
];
export const RUPAR_EAT_FOLDER = 'tools/credit-runner/runs/rupar-eat-frames-2/frames/';
export const RUPAR_SLEEP_FOLDER = 'tools/credit-runner/runs/rupar-eat-sleep-frames-1/frames/';
// The signs are the art ledger's ids. Her map mini (12 x 12, slot pixel/rupar-game/mini), her own colours only.
export const RUPAR_MINI = {
  name: 'mini_rupar', sign: '6c4dae5c0d', sha256: 'e5a3429db5a215e669c0eb56e187c8c20d0df907cd5805c0cef66ba1f2840c55',
};
// Her go-to-ground pictures (slots pixel/rupar-game/ground-1-hole, -2-hole, -3-hole and ground-4): the first three are her going
// down, the fourth is the hole that stays. The signs are the art ledger's ids (art's bus line f81384, 2026-12-22).
export const RUPAR_GROUND_FRAMES = [
  { name: 'ground-1-hole', sign: 'b7ff73d53d', sha256: 'a7f7b0a0b8b862ad7da3f9d63da7c6a2c25a4a6b28e8324637fc6fc3395022b2' },
  { name: 'ground-2-hole', sign: '4f02328817', sha256: '1f6fd07e530a0ed5416131f77e66499a872b449602cdc31d19f56db9796909da' },
  { name: 'ground-3-hole', sign: 'bb17b9da19', sha256: 'c71d2cf9cd2db82d3cc992e9c4d4e84d08f9c67e94edefea9f5207fe057af90c' },
  { name: 'ground-4', sign: 'd5d6f7fa0e', sha256: 'd67e7c1e3f2789122800376cfe55b32a1f86390ed2b4d2d0c0e317a17d185ff2' },
];
export const RUPAR_GROUND_FOLDER = 'art-jobs/2026-12-22-rupar-hole/';   // the art desk's own folder
export const RUPAR_MINI_FOLDER = 'tools/credit-runner/runs/rupar-mini-3/';
// The four files read by their signed sha alone: they are pictures of the ground, so her own colours do not apply to them.
export const ground_read = (folder, ext) => RUPAR_GROUND_FRAMES.map((frame) => {
  const bytes = readFileSync(join(folder, frame.name + ext));
  if (createHash('sha256').update(bytes).digest('hex') !== frame.sha256) throw new Error(frame.name + ' is not its signed file');
  return { ...frame, bytes };
});
