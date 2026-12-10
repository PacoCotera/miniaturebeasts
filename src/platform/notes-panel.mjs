// The playtest notes panel: the Options row "Send a note" opens a dialog where he types a note; Send puts it, with a picture of the
// screen of the tab he is on, as he left it, on the live game's notes route (note-send.mjs); "Copy playtest notes" puts the page's facts
// on the clipboard. The words are the live game's (play/src/note-strings.json). Page chrome: not C-shaped, never ported.
import { stamp_build } from './build-stamp.mjs';
import { note_context, note_canvas, note_sent_with, note_copy_text, note_form, note_send } from './note-send.mjs';

const MX_TIME = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', hour12: false });
const $ = (id) => document.getElementById(id);

function status(text) {
  $('note-status').textContent = text;
}

function picture(canvas) {
  return new Promise((done) => canvas.toBlob((blob) => done(blob), 'image/png'));
}

// Opens the note: the picture is taken now, before the dialog covers the screen. `note` holds `read()` (the game as
// { tab, cell, x, y, phase, save }) and what the open note carries: its context and its picture.
async function note_open(note) {
  $('options').close();
  const game = note.read();
  note.shot = await picture(note_canvas(game.tab, $('screen'), $('st-frame')));
  const touch = window.matchMedia('(pointer: coarse)').matches;
  note.context = note_context(await stamp_build(), game, { touch, w: window.innerWidth, h: window.innerHeight });
  $('note-from').textContent = 'From: owner · ' + MX_TIME.format(new Date());
  $('note-with').textContent = note_sent_with(note.context);
  $('note-shot').src = note.shot ? URL.createObjectURL(note.shot) : '';
  $('note-shot-box').hidden = note.shot === null;
  status('');
  $('note').showModal();
}

function note_close() {
  if ($('note-shot').src) URL.revokeObjectURL($('note-shot').src);
  $('note').close();
}

async function note_go(note) {
  const words = $('note-text').value;
  if (words.trim() === '' && note.shot === null) return;
  $('note-send').disabled = true;
  status('Sending…');
  const sent = await note_send(note_form(words, note.context, note.shot));
  $('note-send').disabled = false;
  if (sent === 0) {
    status('Not sent. Your words are still here: try again.');
    return;
  }
  $('note-text').value = '';
  note_close();
}

// The clipboard where the page may use it; the words selected in the box where it may not.
async function note_copy(note) {
  const text = note_copy_text(note.context, $('note-text').value);
  try {
    await navigator.clipboard.writeText(text);
    status('Copied to the clipboard.');
  } catch {
    $('note-text').value = text;
    $('note-text').select();
    status('Selected. Press Ctrl+C or ⌘C to copy.');
  }
}

// `read` returns the game in play as { tab, cell, x, y, phase, save }; `on_close` gives the keys back to the game.
export function notes_open(read, on_close) {
  const note = { read, context: null, shot: null };
  $('note-open').addEventListener('click', () => note_open(note));
  $('note-keep').addEventListener('click', note_close);
  $('note-send').addEventListener('click', () => note_go(note));
  $('note-copy').addEventListener('click', () => note_copy(note));
  $('note').addEventListener('close', on_close);
}
