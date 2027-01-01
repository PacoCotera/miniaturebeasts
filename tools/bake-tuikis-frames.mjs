// The Tuikis's game pictures for tools/bake-creature-art.mjs: the art desk's signed cells in her page's coat (grey-brown with rust
// spots: the pixel desk's field-colour job, set B), all in one folder and named as the game names them (assets/creature/<name>.png).
// Each is signed under the ledger id of its own slot (art/desk, slots pixel/tuikis-game/<slot>). A file that serves two names (idle-2 is
// idle-1's, idle-3 and eat-0 idle-0's, curl-2 curl-1's, curl-3 curl-0's) is one file under two ids. Her ember, dig-gap and dig-grit
// pictures are kept as they are and are not baked here.
export const TUIKIS_FOLDER = 'art-jobs/2027-01-01-tuikis-field-colour/set-B/';
// Her idle (4, one a beat), then her walk (6, one a half step).
export const TUIKIS_FRAMES = [
  { name: 'tuikis_idle_0', sign: 'f703c48b73',
    sha256: '8610c824377cee90fd7cde7bb4b4cb61e28453eb0a477220c7f1b1f17a04e510' },
  { name: 'tuikis_idle_1', sign: '58b1d4bdf7',
    sha256: 'f62f26a189a4f3b970b3fe609cdf35c19e74c97cec14d55e2ef90837b86669fe' },
  { name: 'tuikis_idle_2', sign: 'a64ca34f5c',
    sha256: 'f62f26a189a4f3b970b3fe609cdf35c19e74c97cec14d55e2ef90837b86669fe' },
  { name: 'tuikis_idle_3', sign: 'ea98803db0',
    sha256: '8610c824377cee90fd7cde7bb4b4cb61e28453eb0a477220c7f1b1f17a04e510' },
  { name: 'tuikis_walk_0', sign: 'e1a53be9c7',
    sha256: 'c0885baa4b09996cd1532cda419bc466bd897597386346b9d7e3cf1f53bbdee8' },
  { name: 'tuikis_walk_1', sign: 'eff7dab38c',
    sha256: 'dd32cee0a7e3f2138921a66c4d4cc50a57ddd6ecf6dd90426641cf99beb9b50c' },
  { name: 'tuikis_walk_2', sign: 'da76000e22',
    sha256: '20481083c7d1c9a48ae0eeb849584a7257ee18cdcc00ce3e87b2c01874c31e22' },
  { name: 'tuikis_walk_3', sign: '38f37220a7',
    sha256: '9993fb50e2f3c7b1a191bab75d16151941531a36f6c0530b145eabfee1a4dffa' },
  { name: 'tuikis_walk_4', sign: '736eaa38db',
    sha256: '84b733d4e4b851200bf96e592e10290f77ee22db1f688b7ec07ac3f45d52f462' },
  { name: 'tuikis_walk_5', sign: '1d087df153',
    sha256: '694aa870ae7f437fb78350401306a7e349eaf0a746849ff7c88df03193e13f83' },
];
// Her eat (4, one a beat while she eats) and her curled sleep (4, one a beat while she lies curled).
export const TUIKIS_EAT_FRAMES = [
  { name: 'tuikis_eat_0', sign: '2479ac46d4',
    sha256: '8610c824377cee90fd7cde7bb4b4cb61e28453eb0a477220c7f1b1f17a04e510' },
  { name: 'tuikis_eat_1', sign: '8b823ced95',
    sha256: 'bd5137d4fc58a532d23f1bcfb134936d8002db209b8b355fb67a5f9b819bce98' },
  { name: 'tuikis_eat_2', sign: '38dd9ec5f4',
    sha256: '51306cc6c02b2bde72a062201c07d5b3a6c1bb533cb33082ddee9b10be403d49' },
  { name: 'tuikis_eat_3', sign: 'dc2fb45f54',
    sha256: '31c5cc8f2f7b9bcb86250f2c9fe2616d8ac162567252325bcfec745799ec5d5a' },
];
export const TUIKIS_SLEEP_FRAMES = [
  { name: 'tuikis_curl_0', sign: '93a49667fb',
    sha256: '2bba4bbf7dc0a5ab5b5a0713227850e6f521358650e8b3af43f93371c79a95d7' },
  { name: 'tuikis_curl_1', sign: '9774bc5162',
    sha256: '0ffea516af6b43a5ac0fa080e998d49658fe0b07e2502646ac72b76d766ceec8' },
  { name: 'tuikis_curl_2', sign: 'c0fbf3a905',
    sha256: '0ffea516af6b43a5ac0fa080e998d49658fe0b07e2502646ac72b76d766ceec8' },
  { name: 'tuikis_curl_3', sign: '65980b59bf',
    sha256: '2bba4bbf7dc0a5ab5b5a0713227850e6f521358650e8b3af43f93371c79a95d7' },
];
// Her drink (3: down, low, up) and her flee (4, her scuttle: gathered, reaching, gathered, reaching).
export const TUIKIS_DRINK_FRAMES = [
  { name: 'tuikis_drink_0', sign: '308f309dfc',
    sha256: 'dbea9a002bc8b9164108bfaf6f9e7165f504d9d2b51925602988aa3b05c52270' },
  { name: 'tuikis_drink_1', sign: '9357cfaa3c',
    sha256: '868efd0e9ebcb29621a6c57e15e12dab7d1107e72ffecd2e365c537e5c97b5a8' },
  { name: 'tuikis_drink_2', sign: 'bb2826117b',
    sha256: 'dfc7c971207e8e65d06d42a4a32a7eaff3b9da461a57df446b5414f0efc1be0b' },
];
export const TUIKIS_FLEE_FRAMES = [
  { name: 'tuikis_flee_0', sign: 'e7501be0bd',
    sha256: '16dcf7748085bfb78324ff8363158ec3aca6752dfe974b429d17fea70cc20884' },
  { name: 'tuikis_flee_1', sign: 'aa99939e84',
    sha256: '231af44053175b22d044e33f9a545d9889276bcb0892b4ffc1c28989b7677e74' },
  { name: 'tuikis_flee_2', sign: '7d68467449',
    sha256: '3e2ccd44a85d13a9c076b29515522d61699988c7c3e8bb0fe88cf66777306e74' },
  { name: 'tuikis_flee_3', sign: 'a2fa884fdf',
    sha256: 'f6ba5d97708e1f4e5e55ea4b73519ad217bf6864b5149705f6472801d90765c9' },
];
// Her dig-in (32 x 32, the frame she goes down in) and her mini (12 x 12, her own colours only).
export const TUIKIS_DIG_IN = [
  { name: 'tuikis_dig-in', sign: '43ac4baae1',
    sha256: 'ac2ca65e59cd2586142767f0bee3cf5497a851554f7a2371526abb8b84efb765' },
];
export const TUIKIS_MINI = [
  { name: 'mini_tuikis', sign: '7d2572f5ca',
    sha256: '7c277acd822fea10bf8fce948264676b7e1a0db39c04c1897bc19329addda0b4' },
];
