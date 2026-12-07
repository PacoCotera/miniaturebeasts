// Checks the words of a Loika's idle beat line against the reference, letter for letter (rewrite-beats-1): WORDS.beat of the reference's
// src/data/words.mjs, a function of her name and the plant's class, against the pieces of src/data/beat-words.mjs put together the way
// ui/beat-lines.mjs puts them.
// usage: REF_TREE=<unpacked reference> node parity/check-words-beat.mjs      exit code 1 on a difference
import * as WORDS from '../src/data/beat-words.mjs';
import { compare } from './words-ref.mjs';

const check = compare();
const { WORDS: REF } = await check.load('src/data/words.mjs');
const CLASSES = ['flowers', 'tufts', 'clump', 'shrub', 'bush'];
const NAME = 'Mallow';

CLASSES.forEach((plant, code) => {
  check.same('beat: graze at ' + plant, REF.beat.graze(NAME, plant), NAME + WORDS.WORD_BEAT_GRAZE + WORDS.WORD_BEAT_PLANT[code]);
  const sniffed = plant === 'flowers' ? WORDS.WORD_BEAT_SNIFF_FLOWERS : WORDS.WORD_BEAT_PLANT[code];
  check.same('beat: sniff at ' + plant, REF.beat.sniff(NAME, plant), NAME + WORDS.WORD_BEAT_SNIFF + sniffed);
});
check.same('beat: groom', REF.beat.groom(NAME), NAME + WORDS.WORD_BEAT_GROOM);
check.same('beat: look', REF.beat.look(NAME), NAME + WORDS.WORD_BEAT_LOOK);

check.finish('the beat\'s words are the reference\'s');
