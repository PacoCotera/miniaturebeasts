// The playtest notes panel: the Options row "Send a note" opens a dialog where he types a note; Send puts it, with a picture of the
// Companion's screen as he left it, on the live game's notes route (note-send.mjs); "Copy playtest notes" puts the page's facts on the
// clipboard. The words are the live game's (play/src/note-strings.json). Page chrome: not C-shaped, never ported.
import { stamp_build } from './build-stamp.mjs';
import { note_context, note_sent_with, note_copy_text, note_form, note_send } from './note-send.mjs';

const el = {};
const note = { read: null, context: null, shot: null };
const MX_TIME = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', hour12: false });

function status(text) {
  el['note-status'].textContent = text;
}

function picture(canvas) {
  return new Promise((done) => canvas.toBlob((blob) => done(blob), 'image/png'));
}

// Opens the note: the picture is taken now, before the dialog covers the screen. `read()` is the game's { cell, x, y, phase, save }.
async function note_open() {
  const canvas = document.getElementById('screen');
  note.shot = await picture(canvas);
  const build = await stamp_build();
  const touch = window.matchMedia('(pointer: coarse)').matches;
  note.context = note_context(build, note.read(), { touch, w: window.innerWidth, h: window.innerHeight });
  el['note-from'].textContent = 'From: owner · ' + MX_TIME.format(new Date());
  el['note-with'].textContent = note_sent_with(note.context);
  el['note-shot'].src = note.shot ? URL.createObjectURL(note.shot) : '';
  el['note-shot-box'].hidden = note.shot === null;
  status('');
  el.note.showModal();
}

function note_close() {
  if (el['note-shot'].src) URL.revokeObjectURL(el['note-shot'].src);
  el.note.close();
}

async function note_go() {
  const words = el['note-text'].value;
  if (words.trim() === '' && note.shot === null) return;
  el['note-send'].disabled = true;
  status('Sending…');
  const sent = await note_send(note_form(words, note.context, note.shot));
  el['note-send'].disabled = false;
  if (sent === 0) {
    status('Not sent. Your words are still here: try again.');
    return;
  }
  el['note-text'].value = '';
  status('Note sent. Thank you!');
  note_close();
}

// The clipboard where the page may use it; the words selected in the box where it may not.
async function note_copy() {
  const text = note_copy_text(note.context, el['note-text'].value);
  try {
    await navigator.clipboard.writeText(text);
    status('Copied to the clipboard.');
  } catch {
    el['note-text'].value = text;
    el['note-text'].select();
    status('Selected. Press Ctrl+C or ⌘C to copy.');
  }
}

// `read` returns the game in play as { cell, x, y, phase, save }; `on_close` gives the keys back to the game.
export function notes_open(read, on_close) {
  note.read = read;
  for (
    const id of [
      'note', 'note-open', 'note-from', 'note-shot', 'note-shot-box', 'note-text', 'note-with', 'note-status', 'note-copy', 'note-keep',
      'note-send'
    ]
  )
    el[id] = document.getElementById(id);
  el['note-open'].addEventListener('click', () => { document.getElementById('options').close(); note_open(); });
  el['note-keep'].addEventListener('click', note_close);
  el['note-send'].addEventListener('click', note_go);
  el['note-copy'].addEventListener('click', note_copy);
  el.note.addEventListener('close', on_close);
}
