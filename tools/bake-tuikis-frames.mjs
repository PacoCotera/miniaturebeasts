// The Tuikis's game pictures for tools/bake-creature-art.mjs: the art desk's signed cells in her page's coat (grey-brown with rust
// spots, coat B3-dark: the pixel desk's field-colour job, set B3), in one folder, named as the game names them (assets/creature/<name>).
// Each is signed under the ledger id of its own slot (art/desk, slots pixel/tuikis-game/<slot>). A file that serves two names (idle-2 is
// idle-1's, idle-3 and eat-0 idle-0's, curl-2 curl-1's, curl-3 curl-0's) is one file under two ids. Her ember, dig-gap and dig-grit
// pictures are kept as they are and are not baked here.
export const TUIKIS_FOLDER = 'art-jobs/2027-01-01-tuikis-field-colour/set-B3/';
// Her idle (4, one a beat), then her walk (6, one a half step).
export const TUIKIS_FRAMES = [
  { name: 'tuikis_idle_0', sign: '324ec3e3fd',
    sha256: 'd3e67ed2a5075ef4ec8b431ecba9b1f0568317bd2920ea3c44466f84a41aa23e' },
  { name: 'tuikis_idle_1', sign: '2752f89dda',
    sha256: 'd891483948707dd198bf6ca20da0154ca8ce5861fe432a165bc379fb896ce5ea' },
  { name: 'tuikis_idle_2', sign: 'c2cfd1672e',
    sha256: 'd891483948707dd198bf6ca20da0154ca8ce5861fe432a165bc379fb896ce5ea' },
  { name: 'tuikis_idle_3', sign: '0f196617a1',
    sha256: 'd3e67ed2a5075ef4ec8b431ecba9b1f0568317bd2920ea3c44466f84a41aa23e' },
  { name: 'tuikis_walk_0', sign: 'e9aca9cae5',
    sha256: 'e775e448f8b6853320b961a4b5c874838d5699cc18ab907b285f5be59ba3792c' },
  { name: 'tuikis_walk_1', sign: '7f88c8600f',
    sha256: '184a5e6e7eb8efe251d751f58802627a23f4b0142c4caa7229fd7b3ef0237695' },
  { name: 'tuikis_walk_2', sign: 'ca278127dd',
    sha256: 'ea963109a327ecef328cc7c922bc878daa3dd595c3a0c04f9bfe3f2b72806455' },
  { name: 'tuikis_walk_3', sign: '783a0ffc96',
    sha256: 'e3190c83de15a9367c386b4bad1d40119f58202eeca04d7373259ef7cc0f0ff4' },
  { name: 'tuikis_walk_4', sign: 'd2f9bc46e7',
    sha256: 'ffa70dad7f38c22656461fb29d8c1971fdfaa3b902c9a3e088ae1308653e6c53' },
  { name: 'tuikis_walk_5', sign: 'f7448b74b7',
    sha256: '750696a4ec89975de103e80357c6fc8717af9d1bcde8813d3679f42721289d6c' },
];
// Her eat (4, one a beat while she eats) and her curled sleep (4, one a beat while she lies curled).
export const TUIKIS_EAT_FRAMES = [
  { name: 'tuikis_eat_0', sign: '404523d91c',
    sha256: 'd3e67ed2a5075ef4ec8b431ecba9b1f0568317bd2920ea3c44466f84a41aa23e' },
  { name: 'tuikis_eat_1', sign: 'cb51413d45',
    sha256: '0195f86f77cfb8fc85fae83546d46d5e0e62fb7a1a38edede7e4b447934bbeae' },
  { name: 'tuikis_eat_2', sign: '81aa7b82fe',
    sha256: '622ea969b94f36c3d5149214b480590b2e0cca67deac3c4fccc0c74682dd3cce' },
  { name: 'tuikis_eat_3', sign: 'fa145f65e8',
    sha256: '69808876c1d0fe5c5f6a8fb79f9cdd48b224e1d930c901672c19474a1302ffe8' },
];
export const TUIKIS_SLEEP_FRAMES = [
  { name: 'tuikis_curl_0', sign: '2981b30f75',
    sha256: '66fa4a59d4cb8eb706e13e4d5f8c9db41ae1d81ac457f7b34abc24ef100d4689' },
  { name: 'tuikis_curl_1', sign: 'd43f048e15',
    sha256: '954872352bc3d66114402869f5e2d370d8da0deb8df859876591aa8e27cec227' },
  { name: 'tuikis_curl_2', sign: '31b34048e9',
    sha256: '954872352bc3d66114402869f5e2d370d8da0deb8df859876591aa8e27cec227' },
  { name: 'tuikis_curl_3', sign: '19580de1f1',
    sha256: '66fa4a59d4cb8eb706e13e4d5f8c9db41ae1d81ac457f7b34abc24ef100d4689' },
];
// Her drink (3: down, low, up) and her flee (4, her scuttle: gathered, reaching, gathered, reaching).
export const TUIKIS_DRINK_FRAMES = [
  { name: 'tuikis_drink_0', sign: '2575aa13ce',
    sha256: 'da5a9ba9af1fa9ed367e3cbe1659cf612f3058ecf4308a9a059b8ec2cef330c4' },
  { name: 'tuikis_drink_1', sign: '6152b9dc4e',
    sha256: '6427320dccdb2bbf6354c9212539f9c7733328c8ad417a1ee321c0da3c81307f' },
  { name: 'tuikis_drink_2', sign: '592e9fc3ae',
    sha256: 'eadeccab8f5dc07a5b894a8298f29fd121097f404a3b865d2d96722f69b8bb54' },
];
export const TUIKIS_FLEE_FRAMES = [
  { name: 'tuikis_flee_0', sign: '374bec1283',
    sha256: 'a8dada482c83fe0991c96f0b4b74f363be5acc46e69d15ea15705d3f9d359a39' },
  { name: 'tuikis_flee_1', sign: 'fa37715812',
    sha256: 'f60fab3f73eeb17f79a3320fa84a21a13e38ddab98da370e9ec325647eb8b516' },
  { name: 'tuikis_flee_2', sign: 'a0cd533ed4',
    sha256: '5e57e1387d3806f43a8d03524cd0e98a0c1668d1811873932bd466ac7b261e88' },
  { name: 'tuikis_flee_3', sign: '5bddfe55df',
    sha256: 'a3233cc209684194c44de0c2f02bcadc5eccb925dedeb293794b3ed4148140cb' },
];
// Her dig-in (32 x 32, the frame she goes down in) and her mini (12 x 12, her own colours only).
export const TUIKIS_DIG_IN = [
  { name: 'tuikis_dig-in', sign: '78f0e06b87',
    sha256: 'deed3a778a14dd47919972eaf6ea576574a15985769328fb0c8f9134c9a1ad22' },
];
export const TUIKIS_MINI = [
  { name: 'mini_tuikis', sign: '30b3d7d01e',
    sha256: '95d8e59802c86f52aec1dd3774867ab0d1e84c3d13c74db45d38d86db5348dd0' },
];
