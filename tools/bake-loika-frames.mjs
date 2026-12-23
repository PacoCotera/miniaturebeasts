// The Loika's game frames for tools/bake-creature-art.mjs (the art director's signed ones, kept byte for byte; the folders are the jobs
// that made them): her idle (4), walk (6), sleep (4), eat (4), alert (2), shake (4) and flee (4). Each file's sha256 is the one the art
// desk signed it by (slot pixel/loika-game/<name>); shake-3 is the file of shake-1 and sleep-3 the file of sleep-1.
export const GAME_FRAMES = [
  { name: 'idle-0', sign: 'fe6506ec47', sha256: '7022e3af38dbeebb1ea71b85ff2dd46878f6cec0eb40c6231e0800024e42fa13' },
  { name: 'idle-1', sign: '441f0924a3', sha256: 'dd9e0729444b5cfdb70e0c9c23878b79c01e2d55736cc21edd2b52f900d57d35' },
  { name: 'idle-2', sign: '88addf47a5', sha256: '0fd7b6f4aa07afaa4100adcbecfc18b12823af498b90b4c54b9415851c9d5838' },
  { name: 'idle-3', sign: 'c4dfe8bb10', sha256: '09ff292c37dffa353bc2050b67081b2ace0b517496980560921e4e7f22becb02' },
  { name: 'walk-0', sign: 'fda3f37199', sha256: '83a4d4a14893d6a915d6df3728142d27e3c5c4cb62e66d2bb11b2a0e121a9747' },
  { name: 'walk-1', sign: '75bc89a171', sha256: '0035621031db25a1463c611e8c66e4de00b52f89a7d625e9569671347ff2b9a6' },
  { name: 'walk-2', sign: 'c12819d15e', sha256: 'a861fb93db3d51e87ec59e2e224a75d2490606f0e58cd03824b806c5c12b1424' },
  { name: 'walk-3', sign: '191b31a301', sha256: '621e7de5bb59234806fef716b7b26e50c6b914723e11f5b568c06107357285c8' },
  { name: 'walk-4', sign: 'e81edae470', sha256: 'f28654cb0c9456ec945945f95cd993d70f6f9caaaea50e6f6fa49b087eb56f42' },
  { name: 'walk-5', sign: 'b4b12fb417', sha256: 'ddaafe245b9ca194f5ad37bcb1176591c3776f61a88d120e9bfa9a6a3855e0ff' },
  { name: 'sleep-0', sign: 'f5cac0ac90', sha256: '5a16503032807d03a5801ef3e3052bd0440a196532143477db5edfd1a6004683' },
  { name: 'sleep-1', sign: '7afead0908', sha256: '73b20d266e46e9b48a2771a5b80608590a93b6c6d64eae732b76081036d6754b' },
  { name: 'sleep-2', sign: '5006e9b3ec', sha256: 'b2c3acc9e0211f9ff8be3b8065411bba52dab8f38fa66ed893ebf6b8a5a60a8d' },
  { name: 'sleep-3', sign: '1d5e932711', sha256: '73b20d266e46e9b48a2771a5b80608590a93b6c6d64eae732b76081036d6754b' },
  { name: 'eat-0', sign: '1ed3ce9c41', sha256: '0f4f7777a0da76795695fb5c2976acf98d6b7e9a2e5aee339c04f152ca7d7517' },
  { name: 'eat-1', sign: 'f415e3dcea', sha256: '8547728589ff2839c6f98cdab11643595126539be61c41762a1e638eef296d43' },
  { name: 'eat-2', sign: '2b838754a5', sha256: 'f73fd7d9e5eadebf37aa9499c31c561c4d5a255e564779c97f5d94877c475612' },
  { name: 'eat-3', sign: 'a7f8a34d89', sha256: 'de2c49469375c97d86dc4a4e64ca06f164fc9f4f8624f30e1bb26cdaae6989da' },
  { name: 'alert-0', sign: '18ac98ff6d', sha256: '48688bf072b569541a3ed5d9d4b8f9657d88e51dbd2006029c6a1a046dc467b7' },
  { name: 'alert-1', sign: '716aa576e1', sha256: '3f89460e625bd13a205a655f8dc6e0851f246c0cfdc1f05de06e890006ef9706' },
  { name: 'shake-0', sign: 'ee7c84860a', sha256: '9974ea589266cb35732f7eca93c1ca42a8d75b8c5a78893dab04eec8e8252cce' },
  { name: 'shake-1', sign: '7c2fa394e9', sha256: '570ebdbcc78937f7f25b6705bbdbea710b04a2ecb5d39f94b760a1168b968432' },
  { name: 'shake-2', sign: '2afb1117fc', sha256: '585e0598b40d7bb014a4ef5873d8486f4246612c34e3dd19678d65d5fd661950' },
  { name: 'shake-3', sign: '7c2fa394e9', sha256: '570ebdbcc78937f7f25b6705bbdbea710b04a2ecb5d39f94b760a1168b968432' },
  { name: 'flee-0', sign: '8bc55dad82', sha256: '07c8d9487e02f26499238cc369b0975e9f8e0c0e769a76be2fd22f2a3d6fc5f5' },
  { name: 'flee-1', sign: '33c51fb235', sha256: 'a33846942a97c9d58ebdc1e125d54d0547d033929a60be555db17a9b1e1bdab9' },
  { name: 'flee-2', sign: 'c64a3ad3f0', sha256: '8ac5f7de7a9f72287fb19c75da17dfd8762b13500a9155f34935f3c791d5f7e3' },
  { name: 'flee-3', sign: '39b6b37975', sha256: 'c0f33285a9a4fd7411b5de7900d70f18b4f9fe39fad803e494c11d8134648aa3' },
];
export const LOIKA_IDLE_FRAMES = 4;   // her frames in the pack: these idle ones, then 6 of her walk
export const GAME_FOLDER = 'tools/credit-runner/runs/loika-game-frames-4/frames/';
export const EAT_FOLDER = 'tools/credit-runner/runs/loika-eat-frames-1/sel/';
export const POSE_FOLDER = 'tools/credit-runner/runs/loika-alert-shake-frames-2/sel/';
export const FLEE_FOLDER = 'tools/credit-runner/runs/loika-flee-frames-3/frames/';
