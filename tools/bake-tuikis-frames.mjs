// The Tuikis's game frames for tools/bake-creature-art.mjs (signed the same way, slot pixel/tuikis-game/<name>): her idle (4, one a beat;
// idle-2 is the file of idle-1 and idle-3 the file of idle-0) and her walk (6, one a half step); below, her eat and sleep.
export const TUIKIS_FRAMES = [
  { name: 'idle-0', sign: '03555f0b8f',
    sha256: 'a158dfdabb3dd4196f39a8646b13459fce20da7724acfcd8eed0e75c812173d2' },
  { name: 'idle-1', sign: 'ffabf5dfd7',
    sha256: 'dd02652e39c19a0c8563c73537d1362372a88dca6197a3ae4a115b1f5f2b8ccd' },
  { name: 'idle-2', sign: 'ffabf5dfd7',
    sha256: 'dd02652e39c19a0c8563c73537d1362372a88dca6197a3ae4a115b1f5f2b8ccd' },
  { name: 'idle-3', sign: '03555f0b8f',
    sha256: 'a158dfdabb3dd4196f39a8646b13459fce20da7724acfcd8eed0e75c812173d2' },
  { name: 'walk-0', sign: '02c74b7dcb',
    sha256: 'cb4e14b92628a9ff550fbf69556414e1ad0ffc5b49fad6f962bc5dfc90374b2f' },
  { name: 'walk-1', sign: '301ce8df1f',
    sha256: '31433e6e7017ddd0e2e9e54a230d09de98f2ffc4e54908e4159702a16c90ccff' },
  { name: 'walk-2', sign: '4a7f2b7ac2',
    sha256: 'a93d326697d127e19c3752455ddff2322de8fcd85d54d03a0135ccd33745b5d8' },
  { name: 'walk-3', sign: '29a4db77ce',
    sha256: '6b1e3c6e814aeab3bf9fa21f03becc2b50cc92b9f4130bec4f15ecdcc09dc225' },
  { name: 'walk-4', sign: '27dec49a88',
    sha256: '4e4b18762f0dc8bbb415929e278c2480ea5313b141d415cd9a1f8b4e15d2240a' },
  { name: 'walk-5', sign: 'b57e088e49',
    sha256: '630b7bb036f182fecf5287abcff0f049a9c6e959dbb25cbca610b2a98da71ae3' },
];
export const TUIKIS_FOLDER = 'tools/credit-runner/runs/tuikis-game-frames-3/sel/';
// Her eat (4, one a beat while she eats; eat-0 is idle-0's file) and her sleep (4, one a beat while she lies curled; sleep-2 is the file
// of sleep-1 and sleep-3 the file of sleep-0), signed the same way (slots pixel/tuikis-game/eat-1..3 and sleep-0..1).
export const TUIKIS_EAT_FRAMES = [
  { name: 'eat-0', sign: '03555f0b8f',
    sha256: 'a158dfdabb3dd4196f39a8646b13459fce20da7724acfcd8eed0e75c812173d2' },
  { name: 'eat-1', sign: '9c2b4476c7',
    sha256: '406190953c2e4fba9e3911aae13a58bbaec7ba04ef2e5628103c934923f4595a' },
  { name: 'eat-2', sign: '8fa88e3cad',
    sha256: 'c35334ffeef28cacf3a87bbc3ff5eb227bd9fd58404a8f4d3b3152dca12fb506' },
  { name: 'eat-3', sign: '3c3eb0bea6',
    sha256: 'd359c66b10276d08ffc49b52c4aee95e74d8ecf9e935c3e5037f3cf3136175ca' },
];
export const TUIKIS_SLEEP_FRAMES = [
  { name: 'sleep-0', sign: 'bbe7535205',
    sha256: 'e0b442f9b73b0a2a91ce4fc26569e876a3e58bedb667594bee2bf1da8d4bc76d' },
  { name: 'sleep-1', sign: 'f14a2afe38',
    sha256: '2495a4e8cad1220cc446559a123c23389b5a5d624a2472048c64ec2387df6df5' },
  { name: 'sleep-2', sign: 'f14a2afe38',
    sha256: '2495a4e8cad1220cc446559a123c23389b5a5d624a2472048c64ec2387df6df5' },
  { name: 'sleep-3', sign: 'bbe7535205',
    sha256: 'e0b442f9b73b0a2a91ce4fc26569e876a3e58bedb667594bee2bf1da8d4bc76d' },
];
// Her drink (3: down, low, up; slots pixel/tuikis-game/drink-1..3); the low one is the half-shut frame, not the unsigned drink-2.
export const TUIKIS_DRINK_FRAMES = [
  { name: 'drink-1', sign: 'e5d2301d4f',
    sha256: '61e6dc66b45ae08cfd07b6195f5f88c635491114457d46e36b46cac79b0b2a96' },
  { name: 'drink-2-halfshut', sign: '85acdc5d5d',
    sha256: '5418508a7251209d1b65a82b71ab74a18e3ff5d3b8893c0f57f91cf26be1142b' },
  { name: 'drink-3', sign: 'c4d6489e2b',
    sha256: '4b32b57945f01b2b6d1e4945dd091f45d958b38d064db1be60cd2c333871b8b9' },
];
// Her flee (4, her scuttle: gathered, reaching, gathered, reaching; slots pixel/tuikis-game/flee-0..3).
export const TUIKIS_FLEE_FRAMES = [
  { name: 'flee-0', sign: '615e7dd333',
    sha256: '69c2099244941d3b180e894c3415cc6781c755b76e5d81639cca53e531467626' },
  { name: 'flee-1', sign: '20ffa7329c',
    sha256: 'aef0cc72415a10b5d1dbbbb7c0eb4f46ffb3ac4606eb004fafb1e5590d480b5b' },
  { name: 'flee-2', sign: 'b66c5b21c7',
    sha256: 'c6973df49276f56406875b4987639d50f91f5da6fb74252f4ccac8192d7e81d3' },
  { name: 'flee-3', sign: '42a2be8c6e',
    sha256: '8e5c0e006f2cc6d457bb3ee979ea3b13765d850f73540c0babc410877ce6c690' },
];
export const TUIKIS_FLEE_FOLDER = 'tools/credit-runner/runs/tuikis-flee-frames-3/frames/';
export const TUIKIS_DRINK_FOLDER = 'tools/credit-runner/runs/tuikis-drink-frames-2/frames/';
export const TUIKIS_EAT_SLEEP_FOLDER = 'tools/credit-runner/runs/tuikis-eat-sleep-frames-1/sel/';
