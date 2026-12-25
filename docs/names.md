# Names: one word for one thing

Owner, 12-03 (decisions): "one letter names is not human maintainable". A parameter or a local is a word a maintainer reads without decoding it. This page is the glossary: the same thing has the same name in every layer, so a reader who learned `game` in `render/` meets it again in `rules/` and `land/`. Each layer's rename job extends the table with its own names (the layer's column says where the name was used).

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

Whole words: `abs`, `act`, `add`, `age`, `aim`, `air`, `all`, `alt`, `an`, `and`, `any`, `arm`, `art`, `ask`, `at`, `ate`, `bad`, `bar`, `bay`, `bed`, `big`, `bin`, `bit`, `bob`, `box`, `by`, `can`, `cap`, `cos`, `cup`, `cut`, `day`, `den`, `dew`, `dim`, `dot`, `due`, `ear`, `eat`, `end`, `far`, `fed`, `fit`, `fog`, `for`, `gap`, `get`, `go`, `got`, `had`, `has`, `him`, `hit`, `how`, `hub`, `ice`, `in`, `ink`, `inn`, `is`, `key`, `leg`, `lid`, `lip`, `lit`, `log`, `low`, `map`, `max`, `may`, `met`, `mid`, `min`, `mix`, `mod`, `my`, `new`, `no`, `not`, `now`, `odd`, `of`, `off`, `ok`, `old`, `on`, `one`, `or`, `out`, `own`, `pad`, `pan`, `pay`, `paw`, `per`, `pi`, `pin`, `pip`, `pod`, `pop`, `pre`, `pub`, `put`, `raw`, `red`, `rim`, `row`, `run`, `say`, `sea`, `set`, `sin`, `sit`, `sum`, `sun`, `tab`, `tag`, `ten`, `the`, `to`, `too`, `top`, `try`, `two`, `up`, `was`, `way`, `wet`, `who`, `why`, `win`, `yes`, `you`.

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
| `cue` | cue: the framed arrow at the view's edge that shows the side to leave by (`render/edgecue.mjs`, `state/target-cue.mjs`) | 14 |
| `fx` | effect: a short drawn effect (`FX_*` in `data/effects.mjs`) | 471 |
| `ev` | event: a bay or game event record (`bay_ev_*`) | 463 |
| `err` | error (`SAVE_ERR_*`) | 440 |
| `sp` | species: the kind of a creature or pod (`mibi_sp`, `pl_pod_sp`) | 440 |
| `hab` | habit: what a creature does at a part of the day (`HAB_*` in `convert_day.mjs`) | 434 |
| `dy` | distance in y: an offset down in pixels | 392 |
| `dx` | distance in x: an offset across in pixels | 388 |
| `bt` | beat try: the action count of a Loika's next idle beat (`cr_bt`, `pl_cr_bt`, `game_cr_bt`) | 6 |
| `dip` | the pixels a sniffing or grazing Loika's idle sinks toward the plant (`BEAT_DIP`, `beat_dip`) | 5 |
| `ms` | milliseconds | 313 |
| `pic` | picture: a decoded image, its pixels | 292 |
| `mat` | material: what a crate or strike is made of (`bay_mat`, `MAT_*`) | 281 |
| `ui` | the user interface layer (`src/ui/`) | 258 |
| `exp` | expedition (`exp_n`, `pl_exp_in`) | 239 |
| `cw` | calm window: how one Loika's calm window went in the day record (`CW_DRAWN`, `CW_BUSY`, `CW_ALONE`, `CW_CAME` in data/habit.mjs; `lv.cw` in rules/creatures.mjs is the level's cache of its sites and fields, a different record) | 219 |
| `hud` | head-up display: the bar and icons over the world (`data/hud.mjs`) | 206 |
| `pos` | position | 197 |
| `ty` | tile y | 192 |
| `tx` | tile x | 183 |
| `rt` | routine: a part of the day a creature keeps (`RT_DAWN`, `RT_MORNING`) | 146 |
| `lee` | lee: the shelter a grown Azkon at his heel gives him from the storm when she plants herself at his side (`partner_lee`, `PARTNER_LEE_KINDS`) | 20 |
| `nap` | nap: the actions a creature of a meal kind sleeps where it stopped after eating, before its pod lies beside it (`NAP_T`, `moment_nap_act`) | 3 |
| `ret` | return: a station creature coming back (`ret_seen`, `RET_MAX`) | 144 |
| `px` | pixels | 143 |
| `cam` | camera: the view's top-left corner in place pixels (`cam.x`, `cam.y`; `CAM_MARGIN` is the pixels left before the camera moves) | 139 |
| `wl` | in render/ the frame's weather record (`wl_new`, `wl_set`, `wl_sees`, `wl_sprite_table`: band, fog, storm, sight); in ui/ and rules/wild-line.mjs the wild line record (`st.wl`: stage word, hearing, stay, diet and hint codes) | 138 |
| `rep` | report: a closing report kind (`REP_*` in `data/end.mjs`) | 132 |
| `pri` | priority (`NOTE_PRI_*`: which note wins the line) | 127 |
| `cv` | in ui/ and render/cargo.mjs the cargo view record (cells, selection, positions); in the save and roster (`cr_cv`, `roster.cv`) a creature's cave flag, 1 while she is in the cell's cave | 126 |
| `idk` | id kind: how a pod's id is made (`IDK_SLAB`, `IDK_NIGHT`, `IDK_GROUND`, `IDK_LAID`, `IDK_RETURNED` in data/hold.mjs) | 126 |
| `wcr` | wait creature: the words said while a creature waits (`data/wait-words.mjs`) | 122 |
| `ex` | three meanings by file: the reference's expedition record (`ex` in convert/convert.mjs, rules/probe.mjs); an eighth's column in render/veil.mjs (`ex`, `ex0` the first, `ex1` the last eighth column); an end x in rules/dock-return.mjs (`dist2`) | 120 |
| `py` | pixel y | 117 |
| `pt` | partner tile: where her partner stands in a place and whether she stays there (`pt_x`, `pt_y`, `pt_stay` in state/place.mjs, `pl_pt_*` its save rows); on the status record her kind, name and stay flag (`pt_kind`, `pt_name`, `pt_stays`) | 30 |
| `ps` | place strike: the warned strike kept for one place, aimed at a tile and landing at an action (`ps_on`, `ps_x`, `ps_y`, `ps_at`, `ps_peak` in state/strike.mjs; `PS_SAVE_MAX`, `sk_ps_count` its save rows) | 116 |
| `gs` | genome seed: the number fixed when a pod is taken (`pod_gs`, `GS_NONE` before the take) | 113 |
| `cx` | centre x | 112 |
| `sk` | strike: the record of going dark (`sk_stray_on`, `sk_ms_cell`) | 111 |
| `doc` | document | 107 |
| `lc` | live creature: one row of the save's per-place live entry (`lc_live`, `lc_cell`, `lc_sp`, `lc_fl`, `lc_hs_at`: a creature that is out in a place) | 107 |
| `snd` | sound (`SND_*` in `data/effects.mjs`) | 107 |
| `src` | source | 102 |
| `el` | element | 101 |
| `pc` | piece: a stone, mark or tuft of a place (`pc_count`, `pc_cell`) | 100 |
| `cy` | centre y | 97 |
| `ctx` | context | 89 |
| `bx` | bed x: the tile column of her bed (`pod_bx`, `bx` in the Station's rows; `by` is the row) | 84 |
| `len` | length | 83 |
| `wd` | weather doubles: a slot of the weather record's one Float64Array (`WD_BAND_X`, `WD_BANK_DX`: the band's and the bank's position and step in data/weather.mjs) | 78 |
| `ch` | charge: a stone's storm charge, 2 or 3 for a storm stone, else 0 (`ch` in state/stones.mjs, pieces and the save's piece keys) | 76 |
| `wx` | weather (`wx_band_on`, `wx_bank_on`) | 76 |
| `ida` | id first number: a slab's cell, or her id (`pod_ida`; with `idk`, `idb`) | 72 |
| `num` | number | 72 |
| `pk` | piece kind (`PK_STONE`, `PK_CUP`, `PK_MARK`) | 70 |
| `idb` | id second number: a slab's feature, or a count (`pod_idb`; with `idk`, `ida`) | 69 |
| `fam` | family: a family of props (`FAM_TREES`, `FAM_ROCKS`) | 67 |
| `spf` | species flag (`SPF_EATS`, `SPF_DRINKS`, `SPF_NEST`) | 67 |
| `lut` | look-up table (`lut565_make`, `creature_lut`) | 63 |
| `hs` | haunts: a creature's four haunts as places in the place's site list (`cr_hs`, `token_hs`, `lc_hs_at`; rules/haunts.mjs) | 60 |
| `dv` | two meanings: genome version of a pod, written 2 at every take (`POD_DV`, `ret_dv`); in ui/log.mjs the day view, the log's table of days (day, first entry, count) | 59 |
| `tp` | tile pixels: how many screen pixels one tile is drawn at (`scene.tp` in render/peek.mjs, `tp` in render/decals-small.mjs) | 59 |
| `sel` | selected: the chosen entry (`sel_kind`, `sel_idx`) | 55 |
| `vx` | velocity in x | 55 |
| `vy` | velocity in y | 55 |
| `ax` | anchor in x (`sprite_ax`, `LOOK_MARK_AX`) | 53 |
| `ay` | anchor in y | 53 |
| `fxf` | effect form: the shape of an effect (`FXF_BURST`, `FXF_FLOAT`, `FXF_GLINT`) | 53 |
| `wev` | weather event (`WEV_GROWN`, `WEV_LAMP_LOW`, `WEV_MAX` in `data/cargo.mjs`) | 48 |
| `idx` | index | 47 |
| `fp` | far place: what the storm did to the stones and cups of the places the game does not hold (`fp_ch`, `fp_cup`, `fp_sk_*` (the strike marks drawn for them) in the save's record; `state/far.mjs`) | 1 |
| `pf` | piece, fresh: a fresh mark of a place in the save (`pf_count`, `pf_cell`, `pf_x`, `pf_y`, `pf_born` in the pieces' save record and its restore) | 47 |
| `fr` | fruit in the save and restore (`fr_id`, `fr_put`, `fr_next`, `fr_cell`: a fruit lying in a place, the place's next fruit id); face rows in render/fx-draw.mjs (`fr` in a shape check) | 46 |
| `fxs` | effects state: the one record of the main loop's effects (sound, input lock, floats; `fxs` in main-fx.mjs) | 46 |
| `pr` | probe: the record of rules/probe.mjs read by the probe screen (`pr` in ui/probe.mjs) | 46 |
| `tf` | tuft: a tuft of grass (`tf_cell`, `tf_id`) | 46 |
| `dug` | dug: what a Rupar left in the places on this expedition, a hole she went down or a way she dug (`g.dug`, `dug_add`, `DUG_HOLE`) | 12 |
| `dg` | dug, in the save's record (`dg_count`, `dg_cell`, `dg_kind`, `dg_x`, `dg_y`) | 12 |
| `dsc` | descriptor: the LVGL image descriptor of the loaded picture (`image.dsc` in main-corner.mjs) | 45 |
| `ids` | identifiers: a list of ids (`ids` in convert/convert_map.mjs and migrate.mjs, `ids_max` the largest id in a save) | 44 |
| `nx` | next x | 44 |
| `ny` | next y | 44 |
| `req` | request (`REQ_ADD`, `REQ_HOME`, `req_seq`) | 44 |
| `seq` | sequence number | 43 |
| `lay` | layout: the log page's layout record, picture flag, lines, heading and height (`lay` in ui/log.mjs); in `pic_lay` and `weather_band_lay` the verb 'lay': put a picture on a layer, set a storm band down | 42 |
| `bur` | buried: 1 when a pod was dug up, so it says it came from a hole (`pod_bur`, the reference's `bur`) | 41 |
| `dst` | destination (blit) | 41 |
| `ey` | end y | 38 |
| `sep` | separator | 38 |
| `env` | envelope: how a creature eases in and out (`ease_env_fill`, `ENV`) | 36 |
| `bg` | background | 35 |
| `ew` | eighth width: the veil mask's width in eighths (`ew` in render/veil.mjs; `eh` its height) | 34 |
| `str` | string | 33 |
| `rev` | revealed: 1 where the map shows the cell (`rev`, the reference's `seen.rev`) | 32 |
| `fe` | feature count: how many features a place's fit holds (`fe` in store/place.mjs, read into `feat_n`) | 31 |
| `spr` | sprite | 31 |
| `url` | URL | 31 |
| `fid` | fruit id or target: a fruit's id, or a hole's tile, that a creature goes for (`cr_fid`); a place's next fruit id (`fid` in state/fruit.mjs) | 30 |
| `pp` | place picture: the record a place's picture is drawn into (`pp` in render/placepic.mjs and render/peek.mjs) | 30 |
| `lm` | landmark (`MAPFILE_AT_LM_KIND`, `lm_x`) | 29 |
| `wm` | warm: the stones warm this turn, one entry each by cell and stone id (`wm_count`, `wm_cell`, `wm_id`; the reference's `ex.warm`) | 29 |
| `hid` | hidden | 28 |
| `ss` | struck stones: the stones charged on this expedition, one entry each by cell and stone number (`ss_count`, `ss_cell`, `ss_n`) | 28 |
| `sx` | site x: in rules/ the tile column of a site (`sx` in sites, prints, haunts, probe); in render/ the screen column (`sx` in render/veil.mjs and weather.mjs) | 28 |
| `wt` | warm taken: the world turn a stone's warmth was drawn, spending it for that turn (`wt`, `pc_wt`, `piece_set_wt`) | 28 |
| `inp` | input record of the tag (`inp` in render/tag.mjs) | 27 |
| `ws` | warm set: the world turn a stone was warmed by the sun (`ws`, `pc_ws`, `piece_set_ws`) | 27 |
| `ad` | adapter: the open Station adapter (`link.ad` in main-dock.mjs, `ad` in platform/station-old.mjs) | 26 |
| `bw` | browser width: the width in pixels of the browser window the page fits to (`bw` in platform/frame-fit.mjs) | 26 |
| `sy` | site y: in rules/ the tile row of a site (`sy` in sites, prints, haunts); in render/ the screen row | 26 |
| `cur` | current | 25 |
| `img` | image | 24 |
| `dig` | dig: the creature digs a pod (`CHECK_DIG_POD`, `MOMENT_DIG`) | 23 |
| `fy` | from y: the row of the tile a step or a look starts from (`fy` in rules/her-screen.mjs, idle.mjs, sites.mjs; `fx` its column, against `tx`, `ty`) | 23 |
| `lb` | level b: the second of two places that share a side (`lb` in state/edge.mjs; `la` the first) | 23 |
| `lvl` | level (the weather level in `rules/conditions.mjs`) | 23 |
| `ans` | answer (`ANS_*` of the map answer record) | 22 |
| `fl` | flight: the flight a creature is in, NO_FLIGHT when none (`cr_fl`, `lc_fl`, `pl_cr_fl`) | 22 |
| `mx` | Mexico: the Mexico City clock (`MX_TIME`, `MX`) | 22 |
| `hex` | hexadecimal | 21 |
| `eh` | eighth height: the veil mask's height in eighths (`eh` in render/veil.mjs; `ew` its width) | 20 |
| `opa` | opacity (LVGL style names) | 20 |
| `gen` | generation: the generation a region was written at, 7 for what is played (`GEN_PLAYED`, `region_gen`) | 19 |
| `rle` | run-length encoding | 19 |
| `wid` | width | 19 |
| `buf` | buffer | 18 |
| `isi` | the shape of a dice draw: integer, string, integer (`dice_draw_isi`, beside `isis`, `isisi`) | 17 |
| `hz` | hertz (`SND_ROWS`, `RAIN_DROP_HZ`) | 15 |
| `rel` | relative (`rel_at`, `rel_from` in input/pan.mjs) | 15 |
| `eff` | effect (`EFF_LOW`) | 14 |
| `nb` | number been: how many cells the save says she has been in (`nb` in convert/convert_map.mjs) | 14 |
| `rgb` | red, green, blue | 14 |
| `fn` | function | 13 |
| `nw` | north-west | 13 |
| `sw` | south-west | 13 |
| `dw` | destination width: the width of the target picture in pixels (`dw` in render/blit.mjs and render/peek.mjs) | 12 |
| `lo` | low | 12 |
| `mem` | memory: the ground a creature remembers, `CARE_NO_MEM` (255) when none (`care_mem`, `row.mem`) | 12 |
| `ref` | reference (`FONT_REF`) | 12 |
| `ww` | word width: the width of a line of words in pixels (`ww` in ui/cond-line.mjs) | 12 |
| `es` | ease stage: her stage word in the wild line (`es` in ui/lines-wild.mjs, from `WORD_EASE_STAGE`) | 11 |
| `fi` | find count: how many finds a place's fit holds (`fi` in store/place.mjs, read into `find_n`) | 11 |
| `hb` | habit: the habit of a creature's token in a save (`hb` in convert/convert_map.mjs `token_hab`) | 11 |
| `opt` | option (`OPT_X`) | 11 |
| `pal` | palette | 11 |
| `sn` | seen: a stone's seen flag and the seen record of a save (`sn` in convert/chain.mjs; the reference's stone flag `sn: 1`) | 11 |
| `tot` | total | 11 |
| `ver` | version (`DOCK_VER`) | 11 |
| `yy` | y offset: a row offset inside a loop around a centre (`yy` in render/veil.mjs and render/cargo.mjs) | 11 |
| `amt` | amount | 10 |
| `div` | divide | 10 |
| `dur` | duration | 10 |
| `smp` | sample | 10 |
| `tfs` | tufts: a list of a save's tufts as [cell, tuft] pairs (`tfs` in convert/convert.mjs, convert_pieces.mjs) | 10 |
| `ac` | audio context: the browser's audio context (`ac` in platform/audio.mjs) | 9 |
| `cg` | cargo: the expedition's cargo record of a save (`cg` in convert/convert.mjs, convert_hold.mjs) | 9 |
| `hd` | heading: the heading lines of a log entry (`lay.hd` in ui/log.mjs) | 9 |
| `la` | level a: the first of two places that share a side (`la` in state/edge.mjs; `lb` the second) | 9 |
| `lum` | luminance | 9 |
| `mv` | mask value: the veil mask's value at an eighth (`mv`, `drawn.mv` in render/veil.mjs; 511 reads as all far) | 9 |
| `op` | operation: what a request to the Station asks, add or home (`req_op`, `request.op`); `op-mute` in main-fx.mjs is the page's option element for sound | 9 |
| `ox` | offset x: where a window or a cut begins, in pixels or tiles (`ox` in render/blit.mjs, render/world.mjs, render/veil-cover.mjs, rules/call-next.mjs) | 9 |
| `oy` | offset y: as `ox`, down (`oy` in the same files) | 9 |
| `cf` | creature in front: 1 while a creature that is not the named one stands in front, so its kind's words are used (`cf` in rules/wild-line.mjs) | 8 |
| `fnv` | FNV: the Fowler-Noll-Vo hash (`FNV_START`) | 8 |
| `frs` | fruits: a list of a save's fruits as [cell, fruit] pairs (`frs` in convert/convert.mjs) | 8 |
| `ix` | index across: the camera's rest column in its anchor table (`cam.ix`; `iy` the row) | 8 |
| `lat` | lattice noise: a number between -1 and 1 hashed from an index and a seed (`lat`, `lat_h` in render/weather.mjs) | 8 |
| `ls` | lines: the wrapped body lines of a log entry (`lay.ls` in ui/log.mjs) | 8 |
| `pg` | page | 8 |
| `ph` | height of a pointer in render/tag.mjs (`ph`, with `pw`); height of a stone's picture in rules/stones-warm.mjs | 8 |
| `pw` | width of a pointer in render/tag.mjs (`pw`, with `ph`); width of a stone's picture in rules/stones-warm.mjs | 8 |
| `sh` | shard: the broken-stone picture of the art (`sh` in render/pieces.mjs); sprite height in render/decals-small.mjs (`sh`) | 8 |
| `sig` | signature (`last_sig`) | 8 |
| `sq` | square (`SIGHT_NIGHT_SQ`) | 8 |
| `eb` | eighth block: the pixels in one eighth of a tile, tile size over 4 (`eb` in render/veil.mjs `veil_far_small`) | 7 |
| `hi` | high | 7 |
| `hx` | hole x: the tile column of a hole (`hx` in rules/dive.mjs, rules/flight.mjs; `hy` the row) | 7 |
| `hy` | hole y: the tile row of a hole (`hy`; `hx` the column) | 7 |
| `ind` | index | 7 |
| `iy` | index down: the camera's rest row in its anchor table (`cam.iy`; `ix` the column) | 7 |
| `xx` | x offset: a column offset inside a loop around a centre (`xx` in render/cargo.mjs) | 7 |
| `db` | difference in blue: the blue step between two palette colours (`db` in render/light.mjs, render/takemarks.mjs; `dr` red, `dg` green) | 6 |
| `dg` | difference in green: the green step between two palette colours (`dg`; `dr`, `db`) | 6 |
| `dr` | difference in red: the red step between two palette colours (`dr`; `dg`, `db`) | 6 |
| `lim` | limit | 6 |
| `np` | number of pods: how many pods a save's case holds (`np` in convert/convert_hold.mjs) | 6 |
| `ns` | number of samples: how many samples a save's case holds (`ns` in convert/convert_hold.mjs) | 6 |
| `ptr` | pointer (`TAG_PTR`) | 6 |
| `re` | regular expression | 6 |
| `tap` | tap: a press on the screen (`tap_open`) | 6 |
| `xy` | x and y together (`hash_xy`) | 6 |
| `dh` | destination height: the height of the target picture in pixels (`dh` in render/blit.mjs, render/peek.mjs) | 5 |
| `dpr` | device pixel ratio: the browser's pixels per CSS pixel (`dpr_get` in platform/frame-fit.mjs) | 5 |
| `fmt` | format | 5 |
| `po` | pod count: how many pods a place's fit holds (`po` in store/place.mjs, read into `pod_n`) | 5 |
| `wob` | wobble: the storm band's edge wobble at a row (`wob` in render/veil.mjs, render/weather.mjs `band_hit`) | 5 |
| `co` | the page's `co-window` element that holds the screen canvas (`co` in platform/frame-fit.mjs); the word the letters shorten is not written anywhere | 4 |
| `css` | CSS | 4 |
| `di` | day index: the index of the log's page day (`di` in ui/log.mjs `log_key`) | 4 |
| `ds` | distance from the band's dark edge, in pixels across the screen (`ds` in render/weather.mjs `band_hit`) | 4 |
| `ext` | extension (`PACK_EXT`) | 4 |
| `hop` | hop (`CREATURE_ROW_HOP`: a creature's step in a row) | 4 |
| `im` | image: a browser image being loaded (`im` in platform/dock-sheet.mjs) | 4 |
| `mul` | multiply | 4 |
| `ne` | north-east | 4 |
| `nm` | name: a Loika's name in the Station's rows (`row.nm` in platform/station-old-out.mjs); number of met in convert/convert_hold.mjs (`nm`) | 4 |
| `nth` | nth (`idle_nth`: the nth of a series) | 4 |
| `qn` | queue length: how many cells wait in the shelter search's queue (`qn` in rules/sites.mjs) | 4 |
| `se` | south-east | 4 |
| `tr` | tracks: the tracks kinds of a place's sign (`sign.tr`, `tr` in convert/convert_map.mjs) | 4 |
| `wk` | walked keys: the keys of the places she walked (`wk` in convert/convert_map.mjs) | 4 |
| `wy` | world y: a pixel's row in the world, window row plus the cut's offset (`wy` in render/blit.mjs; `wx` the column) | 4 |
| `bd` | best distance: the nearest distance found so far (`bd` in rules/creatures.mjs) | 3 |
| `dd` | distance: the distance of an eighth to the nearest one that is set (`dd` in render/veil.mjs) | 3 |
| `ddx` | distance x: a cell's column offset from her (`ddx` in rules/call-next.mjs; `ddy` the row) | 3 |
| `ddy` | distance y: a cell's row offset from her (`ddy`; `ddx` the column) | 3 |
| `fb` | framebuffer: the 16-bit colour framebuffer of the LVGL build (`fb16` in platform/browser.mjs) | 3 |
| `gw` | glyph width: the width of one character in pixels (`gw` in ui/type.mjs) | 3 |
| `hc` | horizontal distance to the core: for each eighth, the distance along its row to the nearest core eighth (`mask.hc` in render/veil.mjs; `hf` the far one) | 3 |
| `hf` | horizontal distance to far: for each eighth, the distance along its row to the nearest far eighth (`mask.hf` in render/veil.mjs; `hc` the core one) | 3 |
| `ih` | icon height: the height of a float's icon in pixels (`ih` in ui/fx-floats.mjs; `iw` the width) | 3 |
| `iso` | ISO (a date format) | 3 |
| `iw` | icon width: the width of a float's icon in pixels (`iw` in ui/fx-floats.mjs; `ih` the height) | 3 |
| `kx` | kind x: the pixel column the kind word starts at, after her name (`kx` in ui/herpage.mjs) | 3 |
| `mw` | map width: a place's width plus the edge margin on both sides, in tiles (`mw` in rules/seen.mjs; `mh` its height) | 3 |
| `na` | not a number (`isNaN`) | 3 |
| `nc` | number carried: how many things a save's carried list holds (`nc` in convert/convert_hold.mjs) | 3 |
| `rx` | right x: the right end of the top bar's title room, 26 pixels left of the clock (`rx` in ui/topbar.mjs) | 3 |
| `los` | line of sight: whether one tile sees another (`ease_los` in rules/ease.mjs) | 2 |
| `mh` | map height: a place's height plus the edge margin on both sides, in tiles (`mh` in rules/seen.mjs; `mw` its width) | 2 |
| `ni` | number into: how many cells the save says she went into (`ni` in convert/convert_map.mjs, from `seen.into`) | 2 |
| `pz` | pieces: the scene's pieces record (`pz` in main-scene.mjs, from `pieces_new`) | 2 |
| `uri` | URI (`baseURI`) | 2 |
| `utf` | UTF-8 (`stringToUTF8`) | 2 |
| `mbw` | Miniature Beasts web (`__mbw`, the page's global) | 1 |
| `pd` | pod: the key of a sign's pod in the reference's sign record (`sign.pd` in convert/convert_map.mjs) | 1 |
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
