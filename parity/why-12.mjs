// Helps find the cause of a state difference in one full-loop replay: for each press where a field differs, prints the key, the reference's and the rewrite's change of the light since the press before,
// the label the reference showed before the press and the pieces next to him. Reads the recording under .scratch/parity12/; prints keys, words and small differences, never positions.
// usage: node parity/why-12.mjs <label> <save file> [<seeds root>] [<field: light|carry|facing>] [<how many presses>]
import { readFileSync } from 'node:fs';
import { game_here, game_new } from '../src/state/game.mjs';
import { save_convert } from '../src/convert/convert.mjs';
import { set_build } from '../src/store/set.mjs';
import { set_files_at, cells_of_save } from './set-files-at.mjs';
import { resume_open } from '../src/rules/resume.mjs';
import { expedition_press, expedition_status } from '../src/rules/expedition.mjs';
import { status_new } from '../src/rules/status.mjs';
import { lines_check, lines_message } from '../src/ui/lines.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { WORD_LAND_NAME } from '../src/data/words.mjs';
import { game_cr_move, game_cr_face, game_cr_held } from '../src/state/creature-turn.mjs';

const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const [label, save, root, field = 'light', max = '12'] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(new URL('../.scratch/parity12/' + label + '.json', import.meta.url).pathname, 'utf8'));
const rec0 = save_convert(JSON.parse(readFileSync(save, 'utf8')), Date.UTC(2026, 11, 1)).record;
const built = set_build(set_files_at(doc.seed, root || undefined, cells_of_save(rec0)));
const w = built.world;
const g = game_new();
resume_open(save_convert(JSON.parse(readFileSync(save, 'utf8')), Date.UTC(2026, 11, 1)).record, g, w);
const st = status_new();
const idx = (id) => { for (let i = 0; i < game_here(g).cr_n; i++) if (game_here(g).cr_id[i] === id) return i; return -1; };
let prev = doc.start, shown = 0, rewrite_before = g.spent;
doc.steps.forEach((s, n) => {
  for (const c of prev.cr.filter((q) => q.sp === 0)) { const i = idx(c.id); if (i >= 0) { game_cr_move(g, i, c.x, c.y, 0); game_cr_face(g, i, c.face); game_cr_held(g, i, c.held); } }
  const before = { spent: g.spent, carry: g.carry, facing: g.facing };
  expedition_press(g, w, keys_action(KEYS[s.key]));
  if (s.phase !== 'patch') return;
  expedition_status(st, g, w);
  const differs = field === 'light' ? s.spent !== g.spent : field === 'carry' ? (s.carry === 'fruit') !== !!g.carry : false;
  const first_facing = field === 'facing' && ({ up: 0, down: 1, left: 2, right: 3 }[s.dir] !== g.facing);
  if ((differs || first_facing) && shown < Number(max)) {
    shown += 1;
    console.log(`press ${n + 1} ${s.key}: reference light +${s.spent - prev.spent} (${prev.ok} -> ${s.ok}; message "${s.msg}"), rewrite light +${g.spent - before.spent} (label now "${lines_check(st)}"; message "${lines_message(st, WORD_LAND_NAME[w.realm.land[g.cell]])}"); carry before ${prev.carry || '-'} after ref ${s.carry || '-'} / rewrite ${g.carry ? 'fruit' : '-'}; ref dir ${s.dir}, rewrite facing ${g.facing}, before ${before.facing}`);
  }
  prev = s;
});
