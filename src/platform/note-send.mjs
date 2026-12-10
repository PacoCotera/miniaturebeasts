// The playtest note, as the live game sends it (play/src/notes.mjs): one multipart POST to the Caddy service's notes route, the same
// route the live game's notes use, so a note reaches tools/bugs/file_notes.py the way theirs do. The route takes only text, source,
// context (JSON) and shot parts. `context.product` is 'rewrite': the filer reads it to label the issue product:rewrite.
// Page chrome: not C-shaped, never ported.
export const NOTE_ROUTE = '/caddy-api/v1/notes';
export const NOTE_PRODUCT = 'rewrite';
export const NOTE_TEXT_MAX = 4000;   // the route's limit for the words

// What goes with the note: the build, the device, the screen, the tab in view and where he stands. `game` is
// { tab, cell, x, y, phase, save } as main-page.mjs reads them from the game in play; `tab` is 'companion' or 'station'; `save` is the stored save text, which the filer
// writes as the issue's replay file.
export function note_context(build, game, screen) {
  return {
    product: NOTE_PRODUCT,
    build: build.short,
    builtAt: build.built,
    tab: game.tab,
    device: screen.touch ? 'touch' : 'pointer',
    layout: { phone: screen.w < 600, w: screen.w, h: screen.h },
    companion: {
      place: 'cell ' + game.cell, patch: game.cell, tile: game.x + ',' + game.y, phase: game.phase, replay: { save: game.save }
    },
  };
}

// The words "Sent with it" shows, in plain values.
export function note_sent_with(context) {
  const where = context.companion;
  const screen = (context.layout.phone ? 'phone ' : 'laptop ') + context.layout.w + ' × ' + context.layout.h;
  return ['build ' + context.build, context.tab + ' tab', where.place, 'tile ' + where.tile, screen].join(' · ');
}

// The text "Copy playtest notes" puts on the clipboard: what the page knows, then his words.
export function note_copy_text(context, words) {
  return [
    'Miniature Beasts · Companion on LVGL · playtest notes',
    'build ' + context.build + ' (' + context.builtAt + ')',
    'Tab: ' + context.tab,
    'Where: ' + context.companion.place + ' · tile ' + context.companion.tile + ' · ' + context.companion.phase,
    'Screen: ' + context.layout.w + ' × ' + context.layout.h + ' · ' + context.device,
    '',
    'Observations:',
    words === '' ? '- ' : words,
  ].join('\n');
}

// The canvas the note's picture is taken from: the screen of the tab in view. The Station draws in its own frame, same origin.
export function note_canvas(tab, companion, station_frame) {
  return tab === 'station' ? station_frame.contentDocument.getElementById('screen') : companion;
}

// The multipart body of the route. `shot` is the picture of the screen in view (a Blob) or null.
export function note_form(words, context, shot) {
  const form = new FormData();
  form.append('text', words.slice(0, NOTE_TEXT_MAX));
  form.append('source', 'owner');
  form.append('context', JSON.stringify(context));
  if (shot) form.append('shot', shot, 'shot-1.png');
  return form;
}

// Sends one note. 1 when the route has it; 0 when it is offline, full or refused (the note stays in the panel, to send again).
export async function note_send(form) {
  try {
    const reply = await fetch(NOTE_ROUTE, { method: 'POST', body: form });
    return reply.ok ? 1 : 0;
  } catch { return 0; }
}
