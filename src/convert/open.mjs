// A save file he picked, as text: this game's own save (read as the page reads its stored one) or the old game's (converted).
// The old game's saves carry a version (v); this game's carry a format mark; a file of neither kind is refused by the converter.
// text is a JSON object (the caller has checked). Returns { err, record, dropped, own }.
import { codec_read } from '../store/save/codec.mjs';
import { save_convert } from './convert.mjs';

export function open_read(text, now) {
  const old = JSON.parse(text);
  if (old.v === undefined && old.format !== undefined) {
    const got = codec_read(text);
    return { err: got.err, record: got.record, dropped: [], own: 1 };
  }
  const out = save_convert(old, now);
  return { err: out.err, record: out.record, dropped: out.dropped, own: 0 };
}
