# Names: one word for one thing

Owner, 12-03 (decisions.md): "one letter names is not human maintainable". A parameter or a local is a word a maintainer reads without decoding it. This page is the glossary: the same thing has the same name in every layer, so a reader who learned `game` in `render/` meets it again in `rules/` and `land/`. Each layer's rename job extends the table with its own names (the layer's column says where the name was used).

## The rule

- A name is the word for the thing: where the reference (`index.html`, commit f901589) names it and the function copies the reference's function, the reference's word; where the reference uses one letter too, the codebase's own word from `data/` and `architecture.md`.
- One letter stays only as `x`, `y` (a tile's or a pixel's coordinates), `i`, `j`, `k` (a loop counter) and `_` (an unused slot). `tools/check-sizes.mjs` counts every other one-letter name (`tools/check-sizes-names.mjs`) in `src/` and in `tools/`, each folder with its own floor in `tools/sizes-floor.json`, and the sum only goes down. The floor is kept per layer (the folder of `src/`, `tools`), so a layer at 0 stays at 0; one-letter keys of object literals and one-letter exports are counted per layer too (`x y w h r` pass in a literal that has both `x` and `y`).
- Not `data`, `info`, `tmp`, `obj`, `val`, `thing`, `item`, unless the thing is exactly that.
- A name for a number says what it counts or measures (`count`, `width`, `radius`, `elapsed`), not that it is a number.

## How a rename is made

`tools/rename-locals.mjs` renames a binding with its uses and proves the file is the same code. `--list <file>` prints the functions and their one-letter bindings; a map `{ "<file>": { "<function>": { "<old>": "<new>" } } }` renames them. The script refuses a name that is already declared in the scope, that would capture a use of another binding or shadow a global or an import, and writes a file only when its tokens, with every binding replaced by the number of its declaration, are identical before and after (`renamed only`). The comments that name a renamed binding are listed and corrected by hand in the same commit. The script's header says what it reads and what it does not.

## The table

| Old | New | What it is | Where |
| --- | --- | --- | --- |
| `g` | `game` | the game record (`state/game.mjs`) | render |
| `w` (a record) | `world` | the record one place is drawn from (`render/world.mjs`: props and crowns as lists) | render |
| `w` (a number) | `width` | a width in pixels or tiles | render |
| `h` | `height` | a height | render |
| `L` | `light` | the day's light record (`render/light.mjs`) | render |
| `c` (a record) | `corner` | the top bar's corner map record (`render/cornermap.mjs`) | render |
| `c` (a number) | `colour` | a palette number | render |
| `c` (a tally) | `count` | how many of something | render |
| `r` (a radius) | `radius` | a circle's radius in pixels | render |
| `r` (a rectangle) | `rect` | a rectangle `{ x, y, w, h }` | render |
| `m` | `mask` | the veil's mask (`render/veil.mjs`) | render |
| `e` (an eighth) | `drawn` | the eighth of the veil being drawn | render |
| `e` (time) | `elapsed` | milliseconds since a start | render |
| `s` (a slide) | `slide` | the pawn's slide record (`render/pawnslide.mjs`) | render |
| `s` (a feature) | `feature_i` | the index of a stone, cup, mark, bush or slab in the level's feature list | render |
| `s` (a neighbour) | `neighbour` | the slot of a place next door in the held world | render |
| `p` (a piece) | `pieces` | the place's stones, marks and tufts (`game_here(game).piece`) | render |
| `p` (a pod) | `pod` | a pod's picture | render |
| `o` | `area`, `at`, `spot` | a clipped rectangle, an offset into a picture, a tag's spot: the word of the thing | render |
| `n` | `count`, `side`, `rank`, `run`, `kept` | the number of: the word says of what | render |
| `a`, `b` | `first`, `second` | the two arguments of an event, two indices or two numbers | render |
| `a` (a table) | `answer`, `rests` | the map's answer record (`render/mapanswer.mjs`), the camera's rests | render |
| `f` | `fruit` | the place's fruit record | render |
| `d` | `distance`, `depth`, `drift`, `decal`, `distances` | the word of the thing measured | render |
| `v` | `colour`, `value`, `state`, `moved`, `chunk_y`, `pixel_y` | the word of the thing | render |
| `g` | `game` | the game record (as in render) | ui |
| `c` (conditions) | `conditions` | the weather conditions record `{ lvl, dir, fog, fdir, wind }` (`rules/conditions.mjs`) | ui |
| `c` (index) | `colour_at`, `cell`, `column` | the offset of a palette entry, a dot's cell, a pixel column | ui |
| `b` (book) | `book` | the game's book rows (`game.book`) | ui |
| `b` (bay) | `bay` | the crates' bay record (`game.bay`) | ui |
| `s` (strike) | `strike` | the strike record that holds what going dark cost | ui |
| `s` (text) | `text`, `clean` | a string being cut or measured | ui |
| `s` (tag spot) | `spot` | the name tag's spot record | ui |
| `m` | `marked` | the entry marked in the Log | ui |
| `e` | `passed` | milliseconds since a start (the glossary's `elapsed`; `passed` where a function of that name is in scope) | ui |
| `n` | `count`, `cell`, `turn`, `number`, `pod_count`, `met_count`, `keep` | the number of: the word says of what | ui |
| `w`, `h` | `width`, `height` | a width or height in pixels | ui |
| `l` (arm) | `arm` | the length of a bracket's arm in pixels | ui |

## Short words

The gate row (`tools/check-maint.mjs`, row 8 of `docs/maintainability.md`): every two- or three-letter part of a name in `src/` outside `land/` is listed here, or the gate fails. A part is a run of letters of a name split at `_`, at a digit and at a lower-to-upper step (`pawnStep` is `pawn`, `Step`; `LVGL` is one part). `node tools/short-words.mjs --list` prints what the code uses now. The `Whole words` line lists ordinary English words and the language's own (`max`, `abs`); the table lists the abbreviations with what each stands for. `meaning unknown` is a finding, not a gap to fill by guessing: the name is the one to rename (or to give a meaning, read from its code) when its layer's rename job reaches it. The uses are the counts when the list was written; they are not gated.

Whole words: `abs`, `act`, `add`, `age`, `aim`, `air`, `all`, `alt`, `an`, `and`, `any`, `arm`, `art`, `ask`, `at`, `ate`, `bad`, `bar`, `bay`, `bed`, `big`, `bin`, `bit`, `bob`, `box`, `by`, `can`, `cap`, `cos`, `cup`, `cut`, `day`, `den`, `dew`, `dim`, `dot`, `due`, `ear`, `eat`, `end`, `far`, `fed`, `fit`, `fog`, `for`, `gap`, `get`, `go`, `got`, `had`, `has`, `him`, `hit`, `how`, `hub`, `ice`, `in`, `ink`, `inn`, `is`, `key`, `leg`, `lid`, `lip`, `lit`, `log`, `low`, `map`, `max`, `may`, `met`, `mid`, `min`, `mix`, `mod`, `my`, `new`, `no`, `not`, `now`, `odd`, `of`, `off`, `ok`, `old`, `on`, `one`, `or`, `out`, `own`, `pad`, `pan`, `paw`, `per`, `pi`, `pin`, `pip`, `pod`, `pop`, `pre`, `pub`, `put`, `raw`, `red`, `rim`, `row`, `run`, `say`, `sea`, `set`, `sin`, `sum`, `sun`, `tab`, `tag`, `ten`, `the`, `to`, `too`, `top`, `try`, `two`, `up`, `was`, `way`, `wet`, `who`, `why`, `win`, `yes`, `you`.

| Short word | What it stands for | Uses |
| --- | --- | --- |
| `rec` | a record: a plain object of fields (`REC_*` are the day record's kinds) | 2037 |
| `lv` | LVGL (`lv_bind`, `src/lvgl/lv.mjs`), or the level record where a function takes `sc = { g, lv, st, veil }` (render) | 1816 |
| `cr` | creature (a wild or kept animal: `cr_id`, `cr_sp`, `CR_MAX`) | 1771 |
| `id` | identifier: the number that names one creature, pod or place | 1417 |
| `msg` | message: a code of the line the game says (`MSG_*` in `data/codes.mjs`) | 1111 |
| `st` | a state or status record, by file (the stream of the world turn; `ST_*` are states) | 993 |
| `her` | she: the player's pawn, the companion (her screen, her page, her pod dots) | 869 |
| `sc` | scene: the record a function is called with (render: `{ g, lv, st, veil }`; the walk's record in input) | 828 |
| `pl` | place: one cell of the realm (`pl_pod_*`, `pl_last_in`) | 679 |
| `dir` | direction | 571 |
| `int` | integer (`scan_int`, `dice_int`, typed arrays) | 539 |
| `col` | column | 486 |
| `obj` | object: an LVGL object (`obj_create`), or any plain object (`is_obj`) | 474 |
| `fx` | effect: a short drawn effect (`FX_*` in `data/effects.mjs`) | 471 |
| `ev` | event: a bay or game event record (`bay_ev_*`) | 463 |
| `err` | error (`SAVE_ERR_*`) | 440 |
| `sp` | species: the kind of a creature or pod (`mibi_sp`, `pl_pod_sp`) | 440 |
| `hab` | habit: what a creature does at a part of the day (`HAB_*` in `convert_day.mjs`) | 434 |
| `dy` | distance in y: an offset down in pixels | 392 |
| `dx` | distance in x: an offset across in pixels | 388 |
| `ms` | milliseconds | 313 |
| `pic` | picture: a decoded image, its pixels | 292 |
| `mat` | material: what a crate or strike is made of (`bay_mat`, `MAT_*`) | 281 |
| `ui` | the user interface layer (`src/ui/`) | 258 |
| `exp` | expedition (`exp_n`, `pl_exp_in`) | 239 |
| `cw` | meaning unknown (`CW_DRAWN`, `CW_BUSY`, `CW_ALONE`: a flag of the day record in `convert_day.mjs`) | 219 |
| `hud` | head-up display: the bar and icons over the world (`data/hud.mjs`) | 206 |
| `pos` | position | 197 |
| `ty` | tile y | 192 |
| `tx` | tile x | 183 |
| `rt` | routine: a part of the day a creature keeps (`RT_DAWN`, `RT_MORNING`) | 146 |
| `ret` | return: a station creature coming back (`ret_seen`, `RET_MAX`) | 144 |
| `px` | pixels | 143 |
| `cam` | meaning unknown (e.g. `CAM_MARGIN`) | 139 |
| `wl` | meaning unknown (`wl_sprite_table`, `wl_set`, `wl_sees` in render/weather.mjs and pieces.mjs) | 138 |
| `rep` | report: a closing report kind (`REP_*` in `data/end.mjs`) | 132 |
| `pri` | priority (`NOTE_PRI_*`: which note wins the line) | 127 |
| `cv` | meaning unknown (`cr_cv`, a creature field in `convert_map.mjs`) | 126 |
| `idk` | meaning unknown (`IDK_SLAB`, `IDK_NIGHT`, `IDK_GROUND`: kinds in `convert_hold.mjs`) | 126 |
| `wcr` | wait creature: the words said while a creature waits (`data/wait-words.mjs`) | 122 |
| `ex` | meaning unknown (`ex`, `ex0`, `ex1`) | 120 |
| `py` | pixel y | 117 |
| `ps` | meaning unknown (`PS_SAVE_MAX`, `sk_ps_count`: a list of the strike record) | 116 |
| `gs` | meaning unknown (`GS_NONE`, `pl_pod_gs`: a field of a pod) | 113 |
| `cx` | centre x | 112 |
| `sk` | strike: the record of going dark (`sk_stray_on`, `sk_ms_cell`) | 111 |
| `doc` | document | 107 |
| `lc` | meaning unknown (`lc_live`, `lc_cell`, `lc_sp`: the map's live-creature rows in `convert_map.mjs`) | 107 |
| `snd` | sound (`SND_*` in `data/effects.mjs`) | 107 |
| `src` | source | 102 |
| `el` | element | 101 |
| `pc` | piece: a stone, mark or tuft of a place (`pc_count`, `pc_cell`) | 100 |
| `cy` | centre y | 97 |
| `ctx` | context | 89 |
| `bx` | meaning unknown (`bx`, `pod_bx`: a field of a pod) | 84 |
| `len` | length | 83 |
| `wd` | meaning unknown (`WD_BAND_X`, `WD_BANK_DX`: the weather record's band and bank in `convert_weather.mjs`) | 78 |
| `ch` | meaning unknown (e.g. `ch`) | 76 |
| `wx` | weather (`wx_band_on`, `wx_bank_on`) | 76 |
| `ida` | meaning unknown (`ida`, `pod_ida`: one of two ids of a pod, with `idb`) | 72 |
| `num` | number | 72 |
| `pk` | piece kind (`PK_STONE`, `PK_CUP`, `PK_MARK`) | 70 |
| `idb` | meaning unknown (`idb`, `pod_idb`: one of two ids of a pod, with `ida`) | 69 |
| `fam` | family: a family of props (`FAM_TREES`, `FAM_ROCKS`) | 67 |
| `spf` | species flag (`SPF_EATS`, `SPF_DRINKS`, `SPF_NEST`) | 67 |
| `lut` | look-up table (`lut565_make`, `creature_lut`) | 63 |
| `hs` | meaning unknown (`token_hs`, `cr_hs`, `lc_hs_at`) | 60 |
| `dv` | meaning unknown (`POD_DV`, `ret_dv`) | 59 |
| `tp` | meaning unknown (`Tp`, `tp` in render/peek.mjs and decals-small.mjs) | 59 |
| `sel` | selected: the chosen entry (`sel_kind`, `sel_idx`) | 55 |
| `vx` | velocity in x | 55 |
| `vy` | velocity in y | 55 |
| `ax` | anchor in x (`sprite_ax`, `LOOK_MARK_AX`) | 53 |
| `ay` | anchor in y | 53 |
| `fxf` | effect form: the shape of an effect (`FXF_BURST`, `FXF_FLOAT`, `FXF_GLINT`) | 53 |
| `wev` | weather event (`WEV_GROWN`, `WEV_LAMP_LOW`, `WEV_MAX` in `data/cargo.mjs`) | 48 |
| `idx` | index | 47 |
| `pf` | meaning unknown (`pf_count`, `pf_cell`, `pf_born` in convert_pieces.mjs) | 47 |
| `fr` | face rows (`fr` in a shape check) or meaning unknown (`fr_next`, `fr_cell` in convert.mjs) | 46 |
| `fxs` | meaning unknown (`fxs` in main-fx.mjs) | 46 |
| `pr` | meaning unknown (`pr` in ui/probe.mjs) | 46 |
| `tf` | tuft: a tuft of grass (`tf_cell`, `tf_id`) | 46 |
| `dsc` | meaning unknown (`dsc` in main-corner.mjs) | 45 |
| `ids` | meaning unknown (e.g. `ids_max`) | 44 |
| `nx` | next x | 44 |
| `ny` | next y | 44 |
| `req` | request (`REQ_ADD`, `REQ_HOME`, `req_seq`) | 44 |
| `seq` | sequence number | 43 |
| `lay` | meaning unknown (e.g. `pic_lay`) | 42 |
| `bur` | meaning unknown (`bur`, `pod_bur`: a field of a pod) | 41 |
| `dst` | destination (blit) | 41 |
| `ey` | end y | 38 |
| `sep` | separator | 38 |
| `env` | envelope: how a creature eases in and out (`ease_env_fill`, `ENV`) | 36 |
| `bg` | background | 35 |
| `ew` | meaning unknown (`ew`) | 34 |
| `str` | string | 33 |
| `rev` | meaning unknown (e.g. `rev`) | 32 |
| `fe` | meaning unknown (`fe`) | 31 |
| `spr` | sprite | 31 |
| `url` | URL | 31 |
| `fid` | meaning unknown (`fid`, `cr_fid`: a creature field) | 30 |
| `pp` | meaning unknown (`pp`) | 30 |
| `lm` | landmark (`MAPFILE_AT_LM_KIND`, `lm_x`) | 29 |
| `wm` | meaning unknown (`wm_cell`, `wm_keep` in the pieces and their restore) | 29 |
| `hid` | hidden | 28 |
| `ss` | meaning unknown (`ss_count`, `ss_cell` in convert_strike.mjs) | 28 |
| `sx` | start x or screen x (`sx` in render/veil.mjs): meaning unknown | 28 |
| `wt` | meaning unknown (`wt`, `pc_wt`, `piece_set_wt`: a piece field) | 28 |
| `inp` | input record of the tag (`inp` in render/tag.mjs) | 27 |
| `ws` | meaning unknown (`ws`, `pc_ws`, `piece_set_ws`: a piece field) | 27 |
| `ad` | meaning unknown (`ad` in main-dock.mjs) | 26 |
| `bw` | meaning unknown (`bw` in platform/frame-fit.mjs) | 26 |
| `sy` | meaning unknown (e.g. `sy`) | 26 |
| `cur` | current | 25 |
| `img` | image | 24 |
| `dig` | dig: the creature digs a pod (`CHECK_DIG_POD`, `MOMENT_DIG`) | 23 |
| `fy` | meaning unknown (`fy` in rules/her-screen.mjs) | 23 |
| `lb` | meaning unknown (`lb` in state/edge.mjs) | 23 |
| `lvl` | level (the weather level in `rules/conditions.mjs`) | 23 |
| `ans` | answer (`ANS_*` of the map answer record) | 22 |
| `fl` | meaning unknown (`lc_fl`, `cr_fl`: a creature field in flight) | 22 |
| `mx` | Mexico: the Mexico City clock (`MX_TIME`, `MX`) | 22 |
| `hex` | hexadecimal | 21 |
| `eh` | meaning unknown (`eh` in render/veil.mjs) | 20 |
| `opa` | opacity (LVGL style names) | 20 |
| `gen` | meaning unknown (`GEN_PLAYED`) | 19 |
| `rle` | run-length encoding | 19 |
| `wid` | width | 19 |
| `buf` | buffer | 18 |
| `isi` | meaning unknown (e.g. `dice_draw_isi`) | 17 |
| `hz` | hertz (`SND_HZ`) | 15 |
| `rel` | relative (`rel_at`, `rel_from` in input/pan.mjs) | 15 |
| `eff` | effect (`EFF_LOW`) | 14 |
| `nb` | meaning unknown (e.g. `nb`) | 14 |
| `rgb` | red, green, blue | 14 |
| `fn` | function | 13 |
| `nw` | north-west | 13 |
| `sw` | south-west | 13 |
| `dw` | meaning unknown (e.g. `dw`) | 12 |
| `lo` | low | 12 |
| `mem` | meaning unknown (`CARE_NO_MEM`) | 12 |
| `ref` | reference (`FONT_REF`) | 12 |
| `ww` | meaning unknown (e.g. `ww`) | 12 |
| `es` | meaning unknown (`es`) | 11 |
| `fi` | meaning unknown (`fi`) | 11 |
| `hb` | meaning unknown (`hb`) | 11 |
| `opt` | option (`OPT_X`) | 11 |
| `pal` | palette | 11 |
| `sn` | meaning unknown (`sn`) | 11 |
| `tot` | total | 11 |
| `ver` | version (`DOCK_VER`) | 11 |
| `yy` | meaning unknown (`yy`) | 11 |
| `amt` | amount | 10 |
| `div` | divide | 10 |
| `dur` | duration | 10 |
| `smp` | sample | 10 |
| `tfs` | meaning unknown (e.g. `tfs`) | 10 |
| `ac` | meaning unknown (e.g. `ac`) | 9 |
| `cg` | meaning unknown (e.g. `cg`) | 9 |
| `hd` | meaning unknown (e.g. `hd`) | 9 |
| `la` | meaning unknown (e.g. `la`) | 9 |
| `lum` | luminance | 9 |
| `mv` | meaning unknown (e.g. `mv`) | 9 |
| `op` | meaning unknown (e.g. `op`) | 9 |
| `ox` | meaning unknown (e.g. `ox`) | 9 |
| `oy` | meaning unknown (e.g. `oy`) | 9 |
| `cf` | meaning unknown (e.g. `cf`) | 8 |
| `fnv` | FNV: the Fowler-Noll-Vo hash (`FNV_START`) | 8 |
| `frs` | meaning unknown (e.g. `frs`) | 8 |
| `ix` | meaning unknown (e.g. `ix`) | 8 |
| `lat` | meaning unknown (`lat_h`) | 8 |
| `ls` | meaning unknown (e.g. `ls`) | 8 |
| `pg` | page | 8 |
| `ph` | meaning unknown (`ph` in render) | 8 |
| `pw` | meaning unknown (`pw` in render) | 8 |
| `sh` | meaning unknown (e.g. `sh`) | 8 |
| `sig` | signature (`last_sig`) | 8 |
| `sq` | square (`SIGHT_NIGHT_SQ`) | 8 |
| `eb` | meaning unknown (e.g. `eb`) | 7 |
| `hi` | high | 7 |
| `hx` | meaning unknown (e.g. `hx`) | 7 |
| `hy` | meaning unknown (e.g. `hy`) | 7 |
| `ind` | index | 7 |
| `iy` | meaning unknown (e.g. `iy`) | 7 |
| `xx` | meaning unknown (`xx`) | 7 |
| `db` | meaning unknown (e.g. `db`) | 6 |
| `dg` | meaning unknown (e.g. `dg`) | 6 |
| `dr` | meaning unknown (e.g. `dr`) | 6 |
| `lim` | limit | 6 |
| `np` | meaning unknown (e.g. `np`) | 6 |
| `ns` | meaning unknown (e.g. `ns`) | 6 |
| `ptr` | pointer (`TAG_PTR`) | 6 |
| `re` | regular expression | 6 |
| `tap` | tap: a press on the screen (`tap_open`) | 6 |
| `xy` | x and y together (`hash_xy`) | 6 |
| `dh` | meaning unknown (e.g. `dh`) | 5 |
| `dpr` | meaning unknown (e.g. `dpr_get`) | 5 |
| `fmt` | format | 5 |
| `po` | meaning unknown (e.g. `po`) | 5 |
| `wob` | meaning unknown (e.g. `wob`) | 5 |
| `co` | meaning unknown (e.g. `co`) | 4 |
| `css` | CSS | 4 |
| `di` | meaning unknown (e.g. `di`) | 4 |
| `ds` | meaning unknown (e.g. `ds`) | 4 |
| `ext` | extension (`PACK_EXT`) | 4 |
| `hop` | hop (`CREATURE_ROW_HOP`: a creature's step in a row) | 4 |
| `im` | meaning unknown (e.g. `im`) | 4 |
| `mul` | multiply | 4 |
| `ne` | north-east | 4 |
| `nm` | meaning unknown (e.g. `nm`) | 4 |
| `nth` | nth (`idle_nth`: the nth of a series) | 4 |
| `qn` | meaning unknown (e.g. `qn`) | 4 |
| `se` | south-east | 4 |
| `tr` | meaning unknown (e.g. `tr`) | 4 |
| `wk` | meaning unknown (e.g. `wk`) | 4 |
| `wy` | meaning unknown (e.g. `wy`) | 4 |
| `bd` | meaning unknown (e.g. `bd`) | 3 |
| `dd` | meaning unknown (e.g. `dd`) | 3 |
| `ddx` | meaning unknown (e.g. `ddx`) | 3 |
| `ddy` | meaning unknown (e.g. `ddy`) | 3 |
| `fb` | meaning unknown (e.g. `fb16`) | 3 |
| `gw` | meaning unknown (e.g. `gw`) | 3 |
| `hc` | meaning unknown (e.g. `hc`) | 3 |
| `hf` | meaning unknown (e.g. `hf`) | 3 |
| `ih` | meaning unknown (e.g. `ih`) | 3 |
| `iso` | ISO (a date format) | 3 |
| `iw` | meaning unknown (e.g. `iw`) | 3 |
| `kx` | meaning unknown (e.g. `kx`) | 3 |
| `mw` | meaning unknown (e.g. `mw`) | 3 |
| `na` | not a number (`isNaN`) | 3 |
| `nc` | meaning unknown (e.g. `nc`) | 3 |
| `rx` | meaning unknown (e.g. `rx`) | 3 |
| `los` | meaning unknown (e.g. `ease_los`) | 2 |
| `mh` | meaning unknown (e.g. `mh`) | 2 |
| `ni` | meaning unknown (e.g. `ni`) | 2 |
| `pz` | meaning unknown (e.g. `pz`) | 2 |
| `uri` | URI (`baseURI`) | 2 |
| `utf` | UTF-8 (`stringToUTF8`) | 2 |
| `mbw` | Miniature Beasts web (`__mbw`, the page's global) | 1 |
| `pd` | meaning unknown (e.g. `pd`) | 1 |
| `utc` | UTC | 1 |
## The fields

A one-letter key of an object literal is renamed like a binding, with every reader and writer. A field a save or a pack carries keeps its wire name.

| Old | New | What it is | Where |
| --- | --- | --- | --- |
| `BOOT_GLYPHS` keys | a `Map` | the small type's glyphs, keyed by the character they draw (`ui/boot-glyphs.mjs`) | ui |
| `y` (a line) | `top` | the row a boot or failure line stands on | ui |
| `w`, `h` (a picture) | `width`, `height` | a picture `{ width, height, bgra }` or a HUD piece `{ dsc, width, height }` | ui, main |
| `a`, `b` (seps) | `with_wind`, `without_wind` | where the conditions' divider stands with and without the wind's words | ui |
| `n` (days, rows, cells) | `days`, `rows`, `cells` | how many days the Log holds, rows the menu shows, cells the cargo screen has | ui |
| `d`, `h`, `y` (Log) | `day`, `height`, `top` | a day's number, an entry's height, where the next entry goes | ui |
| `a`, `b` (a note) | `first`, `second` | the two numbers a note carries (`{ kind, first, second, pri, age }`) | rules, state |
| `n` (a list) | `count` | how many entries of a list or table are in use (roster, fruit, book, once, world, bay, pods, sites, stones, sets of sites, marks) | rules, state, store, render, sound, lvgl |
| `n` (a report) | `number` | the expedition's number on its end card | rules, state |
| `n` (her record) | `met_count` | how many times she has been met | rules |
| `k` (sites) | `kind` | a site's kind | rules, state |
| `g` (a context) | `game` | the game in a haunt's stand context and in a drawn scene | rules, render, main |
| `w`, `h` (the ease environment) | `width`, `height` | the place's size in tiles | rules |
| `e`, `q` (the ease step) | `ease`, `quiet` | her ease and her quiet count while one light is worked out | rules |
| `d` (near) | `distance` | the Manhattan distance a near-search fills | rules |
| `d` (weather) | `values` | the weather's numbers (`WD_*` slots) | state |
| `b`, `s` (roster) | `bold`, `shed_exp` | her bold in hundredths, the expedition she last dropped a pod on | state |
| `t` (a creature) | `timer` | how many actions its state lasts | state |
| `i`, `k` (prints) | `creature`, `print` | the creature a print search is for, the print picked | rules |
| `w`, `h` (a picture, a place, a mask) | `width`, `height` | a picture's size (pack, piece, puff, sprite, blit source), the place record the level's `grid` is, the veil's mask, the pan view's tiles | store, render |
| `w`, `h` (art tables) | `widths`, `heights` | the width and height of each piece in a HUD, probe or map art table | store, render, main |
| `x` (the band) | `west` | the band's west edge in map columns (`{ on, west, dir, heading }`) | rules, state, render |

Left as they are, because the name is the wire's: the stones file's tables `w`, `h` (`store/stones.mjs`, read by name from the baked file), and the pack builders' entries in `store/pack.test.mjs` and `store/artpack.test.mjs`.
