# Frozen saves: one written record for each format 2 to 63

`<format>.bin` is the text the save code wrote at the commit that made that format, kept as bytes. `state.mjs` is the one game state every
record holds (the fields that format had; the generic pass gives each field a format added a value, the explicit part sets the pods,
creatures, flags and habits the migration steps work on). `frozen.mjs` reads a record with `codec_read` (which runs `migrate_up` to the format
in force) and compares it with the record the same state makes directly in the format in force.

Made by `node write-frozen.mjs <checkout of the commit> <format> <out>`, in a scratch checkout of each commit, with that commit's own `save_new`
and `codec_write`: no record was written by a documented layout. Each commit is the first one whose `SAVE_FORMAT` has that number (the title of
97b985ce says 23; its record is format 24). Re-running the writer at the same commit gives the same bytes.

| format | commit | how made |
|---|---|---|
| 2 | c19a2949 | that commit's codec_write |
| 3 | c8945689 | that commit's codec_write |
| 4 | d4b79f3a | that commit's codec_write |
| 5 | 80f336d4 | that commit's codec_write |
| 6 | 1a92b5fd | that commit's codec_write |
| 7 | 84aea048 | that commit's codec_write |
| 8 | 25ac0775 | that commit's codec_write |
| 9 | 6a297cd3 | that commit's codec_write |
| 10 | 69ab8139 | that commit's codec_write |
| 11 | 1649e425 | that commit's codec_write |
| 12 | b9e2c6da | that commit's codec_write (six scalars of one warned strike, which the reader lifts since this job) |
| 13 | 35edbfe8 | that commit's codec_write |
| 14 | eb1374f2 | that commit's codec_write |
| 15 | d0447699 | that commit's codec_write |
| 16 | 9e6e25ae | that commit's codec_write |
| 17 | 9a271818 | that commit's codec_write |
| 18 | 05a04f81 | that commit's codec_write |
| 19 | 035adbfe | that commit's codec_write |
| 20 | 182ccfe2 | that commit's codec_write |
| 21 | 891910bb | that commit's codec_write |
| 22 | a618e19e | that commit's codec_write |
| 23 | 48430b41 | that commit's codec_write |
| 24 | 97b985ce | that commit's codec_write |
| 25 | 9d8c7847 | that commit's codec_write |
| 26 | 8630700f | that commit's codec_write |
| 27 | 50e6cfbf | that commit's codec_write |
| 28 | da8663c4 | that commit's codec_write (made by rewrite-turn-stream-2, the job that made format 29) |
| 29 | fdd381bf | that commit's codec_write (made by rewrite-map-layers-3, the job that made format 30) |
| 30 | 1626e75d | that commit's codec_write (the last commit of format 30: 7e5c7ce1 made it and c6304068 added pl_kinds to it; made by rewrite-calm-habit-1, the job that made format 31) |
| 31 | 7d9e5c8c | that commit's codec_write (made by rewrite-expedition-rest-1, the job that made format 32) |
| 32 | 035cfded | that commit's codec_write (the last commit of format 32 when this was made; made by rewrite-turn-lines-1, the job that made format 33) |
| 33 | 56d3529a | that commit's codec_write (the last commit of format 33; made by rewrite-save-fields-1, the job that made format 34) |
| 34 | d8e3b263 | that commit's codec_write (the last commit of format 34 when this was made; made by rewrite-far-place-1, the job that made format 35) |
| 35 | e7ba2bae | that commit's codec_write (the last commit of format 35 on main when this was made; made by rewrite-minis-2, the job that made format 36) |
| 36 | 797e5bea | that commit's codec_write (the last commit of format 36 on main when this was made; made by rewrite-coat-read-2, the job that made format 37) |
| 37 | f995ea71 | that commit's codec_write (the last commit of format 37 on main when this was made; made by rewrite-sweep-signs-2, the job that made format 38) |
| 38 | 9af5e8d2 | that commit's codec_write (the last commit of format 38 on main when this was made; made by rewrite-finish-resid-1, the job that made format 39) |
| 39 | 6cc218ae | that commit's codec_write (the last commit of format 39 on main when this was made; made by rewrite-bare-bit-1, the job that made format 40) |
| 40 | db81cdf5 | that commit's codec_write (the last commit of format 40 on main when this was made; made by rewrite-beats-1, the job that made format 41) |
| 41 | 905b46b5 | that commit's codec_write (the last commit of format 41 on main when this was made; made by rewrite-map-5-marks-2, the job that made format 42) |
| 42 | 78e725ce | that commit's codec_write (the last commit of format 42 on main when this was made; made by rewrite-map-7a-target-1, the job that made format 43) |
| 43 | 3fb9f629 | that commit's codec_write (the last commit of format 43 on main when this was made; made by cassettes-build-1a2, the job that made format 44) |
| 44 | a40c63009 | that commit's codec_write (the last commit of format 44 on main when this was made; made by s1b-sharp-3, the job that made format 45) |
| 45 | 8e9dc038e | that commit's codec_write (the last commit of format 45 on main when this was made; made by first-loika-start-9, the job that made format 46) |
| 46 | 3bb8bcf12 | that commit's codec_write (the last commit of format 46 on main when this was made; made by w7-heel-1, the job that made 47) |
| 47 | eaf62360a | that commit's codec_write (the last commit of format 47 on main when this was made; made by names-widen-1, the job that made 48) |
| 48 | 664a17c40 | that commit's codec_write (the last commit of format 48 on main when this was made; made by names-tuikis-1, the job that made 49) |
| 49 | 91c9cd27c | that commit's codec_write (the last commit of format 49 on main when this was made; made by lands-save-regions-1, the job that made 50) |
| 50 | f675ee850 | that commit's codec_write (the last commit of format 50 on main when this was made; made by lands-save-parts-1, the job that made 51) |
| 51 | 41537c647 | that commit's codec_write (the last commit of format 51 on main when this was made; made by rupar-ground-1, the job that made 52) |
| 52 | 89214413c | that commit's codec_write (the last commit of format 52 on main when this was made; made by settled-kept-1, the job that made 53) |
| 53 | 79f914978 | that commit's codec_write (the last commit of format 53 on main when this was made; made by day-long-1, the job that made 54) |
| 54 | b92b06c65 | that commit's codec_write (the last commit of format 54 on main when this was made; made by partner-vigour-2, the job that made 55) |
| 55 | 8315ece57 | that commit's codec_write (the commit that made format 55: the vigour of each mibi; made by landmark-camp-1, the job that made 56) |
| 56 | 4c89d73f1 | that commit's codec_write (the last commit of format 56 on main when this was made; made by homecoming-2a-trip-record, the job that made 57) |
| 57 | 9f8e9b19c | that commit's codec_write (the last commit of format 57 on main when this was made; made by homecoming-3a-learned-data, the job that made 58) |
| 58 | 3e2d0139d | that commit's codec_write (main's merge of PR 1503, the commit that made format 58; made by trip-days-own-2, the job that made 59) |
| 59 | 75478dcfc | that commit's codec_write (main's merge of PR 1505, the commit that made format 59; made by cassettes-untuva-2, the job that made 60) |
| 60 | 7b0a376b36 | that commit's codec_write (main's merge of PR 1532, the commit that made format 60; made by homecoming-cassette-row-1, the job that made 61) |
| 61 | 544157a93d | that commit's codec_write (main's tree when format 62 was made; the last commit of format 61 on main; made by home-mark-kept-1, the job that made 62) |
| 62 | 825db3afbc | that commit's codec_write (main's tree when format 63 was made; the last commit of format 62 on main; made by find-kind-1, the job that made 63) |
| 63 | 7bcd225903 | that commit's codec_write (main's tree when format 64 was made; the last commit of format 63 on main; made by log-earned-2, the job that made 64) |

A new format adds its own record here in the commit that makes it: write it with `write-frozen.mjs` at that commit, add its row, and add
the names it added to `ADDED` in `state.mjs`.
