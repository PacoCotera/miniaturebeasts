// The Azkon's and the Untuva's signed game frame tables and their folders, for tools/bake-creature-art.mjs.
// The Azkon's game frames (the art director's signed ones, slot pixel/azkon-game/<name>, kept byte for byte): her idle (4) and her walk
// (6), 32 x 32 pictures of the 7 colours of her token in the reference.
export const AZKON_FRAMES = [
  { name: 'idle-0', sign: '7fad233ec4', sha256: '1e20b42e494ddb9246f342b43dfde660f98263d5f00d13868942ed62d755f434' },
  { name: 'idle-1', sign: 'b13568280b', sha256: '9dc99da1e1764b8f7526a85b7eb00d4c776665d5220926b38125461b6030bb57' },
  { name: 'idle-2', sign: '9f4eea581c', sha256: '41904ce087ae70527e45ef45a5060d399a59dd76fc7f4f7891745155dfd61d7d' },
  { name: 'idle-3', sign: '1c7bbde443', sha256: 'd677d97715d3002808175362a80d8f23ab71c086a262879adf45bc7380a51cf3' },
  { name: 'walk-0', sign: '35a8ab5177', sha256: 'b4bac5156fd4520061b152a56384d5908c67276158a84af520f1cbf89eba90d4' },
  { name: 'walk-1', sign: 'aa51fc1e1e', sha256: '18c39ca413ca5523810f1bac1a4bb215d7b1ade7c1b04ef1052c552623c78305' },
  { name: 'walk-2', sign: '146cc48ee3', sha256: '2cfc4d0d49e38e7fa57fdb18fab30ef7ec0eafd8d8a040bcaf5e00893da3f5d0' },
  { name: 'walk-3', sign: '9f007acc84', sha256: '5c9c4ee34d4c54c288adf97c6b0034326527198c509d10296ee3911af2e8ff8f' },
  { name: 'walk-4', sign: '5e6d4b9b6a', sha256: '9ecb33ceb88b39bccc8b053e42e7972eefa331f1cd06b8a425df7ceb16b514c0' },
  { name: 'walk-5', sign: '79422147c8', sha256: '654a337b824eb4703d4abc7eeaa8d6cf36cee766f2d70debd2f3273ff7d2d495' },
];
export const AZKON_FOLDER = 'tools/credit-runner/runs/azkon-game-frames-3/frames/';
// Her mini (slot pixel/azkon-game/mini): the reference's own 12 x 12 mini token of her, signed as the file azkon-mini-12x12 of
// --azkon-mini's folder; the baker checks the file's pixels are the token's.
export const AZKON_MINI = {
  name: 'azkon-mini-12x12', sign: '49b1ab8642', sha256: 'b916e571bb05dcd4cd984f611d80def18e9f28f35405bbac9b2415fd28ec8dbd',
};
export const AZKON_MINI_FOLDER = 'tools/credit-runner/runs/azkon-mini-stills-1/stills/';
// The Untuva's game frames (signed the same way, slot pixel/untuva-game/<name>): her idle (4, one a beat; idle-2 is the file of idle-1 and
// idle-3 the file of idle-0, a breath loop) and her walk (6, one a half step). Their colours are her signed token's own.
export const UNTUVA_FRAMES = [
  { name: 'idle-0', sign: '7aa9df958d', sha256: 'd4f2e1c91470c2c7a2119dd15e2503d1b9249b333cdb586c562d916f27686959' },
  { name: 'idle-1', sign: '65513ced46', sha256: '2579eb171ff8875546d39eb7c25fa5218c089646f8dc53b9e03f5c664413accd' },
  { name: 'idle-2', sign: '65513ced46', sha256: '2579eb171ff8875546d39eb7c25fa5218c089646f8dc53b9e03f5c664413accd' },
  { name: 'idle-3', sign: '7aa9df958d', sha256: 'd4f2e1c91470c2c7a2119dd15e2503d1b9249b333cdb586c562d916f27686959' },
  { name: 'walk-0', sign: 'd08102888b', sha256: '1550f9854e00ac413e55b5cfa96924ae6bf565945a6d53b38531130c1fde09ee' },
  { name: 'walk-1', sign: 'ac5a114de7', sha256: '3d87c577e18e945668ac656929d85d83c2944a187bc21de408579ae5ae6c8dc3' },
  { name: 'walk-2', sign: '6bb6714573', sha256: '4fca6ac0fa22dfe6f9daf32246d29af61b1712c403df5875a9240d8b131e6452' },
  { name: 'walk-3', sign: 'b262b92bac', sha256: 'eb9b66dcd9c5b032c11159431f2db19ff1125099aa903bb296b42066709989c8' },
  { name: 'walk-4', sign: '54a360c929', sha256: '3f64a863ebb1f1088b5a0973eeea994ac7dfd7d41c64ff3d608f0d17e71796c7' },
  { name: 'walk-5', sign: '1be55f3ff6', sha256: 'f8259bf3c6933f400573a405a51e2fc38f688c3adfa5baee23751c21b45a643b' },
];
export const UNTUVA_FOLDER = 'tools/credit-runner/runs/untuva-game-frames-1/sel/';
// Her eat (4, one a beat while she eats; eat-0 is idle-0's file) and her sleep (4, one a beat while she lies curled; sleep-2 is the file of
// sleep-1 and sleep-3 the file of sleep-0), signed the same way (slots pixel/untuva-game/eat-1.. and sleep-0..), kept apart from her idle.
export const UNTUVA_EAT_FRAMES = [
  { name: 'eat-0', sign: '7aa9df958d', sha256: 'd4f2e1c91470c2c7a2119dd15e2503d1b9249b333cdb586c562d916f27686959' },
  { name: 'eat-1', sign: '7b0dae1b27', sha256: '24ec09e5bd147e74a5829db83c8514aeca477db49420e96151e2f617ee98a1ff' },
  { name: 'eat-2', sign: '06eb2a04ef', sha256: 'dff74d55552d6a31aa4f0db0b31857be0bf3ac2575ac2e35d4466de470d3ee6d' },
  { name: 'eat-3', sign: '1671920d63', sha256: '804d45d931d8362e8d790ad273ed49dfc2de97db12c029526f1a5dea3e06eb08' },
];
export const UNTUVA_SLEEP_FRAMES = [
  { name: 'untuva_curl_0', sign: '01e1503157cb', sha256: '01e1503157cb0ef6e781ee5765ee903c76c621dc680da70052f827191e4f074d' },
  { name: 'untuva_curl_1', sign: '5a2e7735ac57', sha256: '5a2e7735ac5724a8c00b60dcd23674f9ff552e1b3989c823a1883fd6566d689a' },
  { name: 'untuva_curl_2', sign: '5a2e7735ac57', sha256: '5a2e7735ac5724a8c00b60dcd23674f9ff552e1b3989c823a1883fd6566d689a' },
  { name: 'untuva_curl_3', sign: '01e1503157cb', sha256: '01e1503157cb0ef6e781ee5765ee903c76c621dc680da70052f827191e4f074d' },
];
// Her flinch (1, the squash a moment before a strike lands near her; slot pixel/untuva-game/flinch-0), signed the same way.
export const UNTUVA_FLINCH_FRAMES = [
  { name: 'flee-3', sign: 'e9ef8f8c09', sha256: '04da73cb1e2cbb75f0aafcb38099be28f50215175ed998aa2d5fdb078401d312' },
];
// Her sniff (1, her nose lifted, shown with her idle while she tells that she sets out for fruit), slot pixel/untuva-game/sniff-0,
// signed the same way as her other frames.
export const UNTUVA_SNIFF_FRAMES = [
  { name: 'sniff-0', sign: 'ce5c9b2dee86', sha256: 'ce5c9b2dee8606cc07f9756ac840de63aa41471d13afa55279717e74c59a503a' },
];
export const UNTUVA_SNIFF_FOLDER = 'tools/credit-runner/runs/untuva-sniff-frame-1/frames/';
export const UNTUVA_FLINCH_FOLDER = 'tools/credit-runner/runs/untuva-flee-frames-3/frames/';
// Her planted frames (2: the setting frame, then the held one; slots pixel/azkon-game/planted-1 and planted-2), signed the same way.
export const AZKON_PLANTED_FRAMES = [
  { name: 'azkon_planted_0', sign: 'c9ab2d2bf3be', sha256: 'c9ab2d2bf3beeac2f6253a69b8a79cdf190aec51c868775858b4a2580d42e175' },
  { name: 'azkon_planted_1', sign: 'cb7e9a38e160', sha256: 'cb7e9a38e1605bec95ee91dbe7fc1ae116ffa89f0dfe39a9f0d97f166fbf0900' },
];
export const AZKON_PLANTED_FOLDER = 'tools/credit-runner/runs/azkon-planted-frames-4/frames/';
export const UNTUVA_EAT_FOLDER = 'tools/credit-runner/runs/untuva-eat-sleep-frames-1/frames/';
export const UNTUVA_SLEEP_FOLDER = 'tools/credit-runner/runs/untuva-curl-frames-2/frames-d/';
// The Azkon's sleep (4, one a beat while she lies curled; sleep-3 is the file of sleep-1),
// signed the same way (slots pixel/azkon-game/sleep-0..2 of the signed ledger).
export const AZKON_SLEEP_FRAMES = [
  { name: 'sleep-0', sign: '5cb0261c86', sha256: 'bd8db2d22e39e3123ecd94701b71d0e15b9088cb353e60656a0ad8c323991c4a' },
  { name: 'sleep-1', sign: '727dfe7c77', sha256: 'db002781f360f1f2102b1a1ae84858fd04c0a42029b7d89bbb5c73debf95b3b8' },
  { name: 'sleep-2', sign: 'ad29478b4d', sha256: '3aade54ee034bb60ad8d77bfcfcb0121f6d0247b3253ff964c3747757d6bc0e8' },
  { name: 'sleep-3', sign: '727dfe7c77', sha256: 'db002781f360f1f2102b1a1ae84858fd04c0a42029b7d89bbb5c73debf95b3b8' },
];
export const AZKON_SLEEP_FOLDER = 'tools/credit-runner/runs/azkon-eat-sleep-frames-1/frames/';
// The Azkon's eat (4, one a beat; eat-2, the bite, is held for two): down, bite, bite, up; slots pixel/azkon-game/eat-1..3 of the ledger.
export const AZKON_EAT_FRAMES = [
  { name: 'eat-1', sign: '07a12db016', sha256: 'c801ada66bd6135ed8c5e049cb209dce4b20b0bb551dfe5dae630e32f339723c' },
  { name: 'eat-2', sign: 'e11dae9c3a', sha256: '7cf2fe67c1d549978b3fc5d9b3d1bd8b35460056759dacb4bc5c24a0924a034e' },
  { name: 'eat-2', sign: 'e11dae9c3a', sha256: '7cf2fe67c1d549978b3fc5d9b3d1bd8b35460056759dacb4bc5c24a0924a034e' },
  { name: 'eat-3', sign: '027a9df5ef', sha256: 'f8bad64473f32167e29a939d4008011c6dbcc15a7a9196cba665789693851d6f' },
];
export const AZKON_EAT_FOLDER = 'tools/credit-runner/runs/azkon-eat-frames-5/frames/';
