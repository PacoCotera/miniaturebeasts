// The page's Options: the bar's button and the panel it opens (native dialogs, the page's own words from the reference's Options panel,
// play/options/src/parts.jsx). The rewrite holds one thing the reference's panel holds: the whole-game reset, behind the reference's two
// confirms. The rest of that panel is empty by design (docs/differences.md). The reset is done at the NEXT load, before anything reads its
// storage (index.html's first script erases every `mbrw-` key when the flag is set), as the reference does: a frame still open would write
// its save back as it unloaded. Not C-shaped, never ported.
const FRESH_FLAG = 'mbrw-fresh';
// the Station's tree stands beside src/ (tools/stage-web.sh)
const STATION = new URL('../../station/', import.meta.url).href;
const el = {};

function show(dialog) {
  if (!dialog.open) dialog.showModal();
}

// ids are the page's element ids; on_close() is called when the panel is shut, so the page can give the keys back.
export function options_open(on_close) {
  for (
    const id of [
      'options-btn', 'options', 'options-fresh', 'options-done', 'fresh-1', 'fresh-1-no', 'fresh-1-yes', 'fresh-2', 'fresh-2-no',
      'fresh-2-yes'
    ]
  )
    el[id] = document.getElementById(id);
  el['options-btn'].addEventListener('click', () => show(el.options));
  el['options-done'].addEventListener('click', () => el.options.close());
  el['options-fresh'].addEventListener('click', () => show(el['fresh-1']));
  el['fresh-1-no'].addEventListener('click', () => el['fresh-1'].close());
  el['fresh-1-yes'].addEventListener('click', () => { el['fresh-1'].close(); show(el['fresh-2']); });
  el['fresh-2-no'].addEventListener('click', () => el['fresh-2'].close());
  el['fresh-2-yes'].addEventListener('click', async () => {
    // the Station's snapshot copies of the keys erased at the next load go first (its own function, asked for by
    // address as cassettes.mjs asks for its files), or the last copy would come back
    try {
      const { clearSnapshotsWhere } = await import(STATION + 'station/src/snapshots.mjs');
      await clearSnapshotsWhere((key) => key.startsWith('mbrw-'));
    } catch { /* a build with no Station beside it keeps no copies */ }
    try { window.sessionStorage.setItem(FRESH_FLAG, '1'); } catch { return; }   // no flag could be kept: nothing is erased
    window.location.reload();
  });
  el.options.addEventListener('close', () => { el['options-btn'].blur(); on_close(); });
}

// 1 while one of the page's dialogs is open: the game's keys are not the keyboard's then.
export function options_is_open() {
  return document.querySelector('dialog[open]') !== null ? 1 : 0;
}
