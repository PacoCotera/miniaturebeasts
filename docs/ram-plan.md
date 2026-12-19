# RAM: what the game holds, and the budget on the ESP32-P4

Architect's note, 2026-12-02 (rewrite-architect-6), at main `f9c6d46`. It replaces the note of the same day that cut to 512 KB: that figure was the older ESP32-S3's, kept "until a board is named". The owner, 2026-12-02: "ESP32-P4 has 768KB RAM" (and 2026-11-13: "esp32p4 it is"). Nothing here is built on a board: every figure not from the vendor or from `tools/budget.mjs` is marked an estimate.

## In short

1. **The 768 KB is real, and it is not all ours.** It is the P4's one block of internal memory (HP L2MEM). The chip's L2 cache is taken out of it (128 KB at the least), so 640 KB is left for code that runs from RAM, the system, the stacks and the game.
2. **The game's budget is 256 KB of internal memory**, with 77 KB kept free as headroom. It is for what every press and every frame touch. Today those rows are 159,506 bytes (155.8 KB): within, with 100 KB to grow.
3. **Everything large sits in PSRAM** (32 MB in the chip's package on the shortlisted boards): the view picture, the spare pictures, the veils, every place's facts, LVGL's heap, the save's record, the panel's frame buffer. Together about 3.5 MB, 11 % of it.
4. **None of the earlier cuts is needed to fit any more.** `rewrite-ram-places-1` (nine places in RAM) is dropped: what it freed is PSRAM, which is not short. Two cuts keep a reason, both for speed and both decided on the board (the veil for the view, no spare view pictures).
5. **The likely limit on the chip is the frame's work, not memory** (an estimate, below). A board on the bench is what settles it.
6. **The budget counts only what the Companion plays** (added 2026-12-02 19:0x, rewrite-architect-8): the places it holds, the rules, the state. The land maker is not in it: it runs on the Station (owner 2026-11-13 21:3x: "the processing will happen at the station, like map generation and packaging it"), and its 150 to 223 MB are set against the Station's board, not the P4 ('The Station makes, the Companion plays' below).

## What the 768 KB is made of (vendor figures)

Sources: the ESP32-P4 Series Datasheet v0.7, https://www.espressif.com/sites/default/files/documentation/esp32-p4_datasheet_en.pdf ("Features: CPU and Memory", and sections 4.1.3.1 and 4.1.3.3); ESP-IDF's own files for the chip, read on its master branch 2026-12-02: the linker script https://github.com/espressif/esp-idf/blob/master/components/esp_system/ld/esp32p4/memory.ld.in , the heap's layout https://github.com/espressif/esp-idf/blob/master/components/heap/port/esp32p4/memory_layout.c and the cache options https://github.com/espressif/esp-idf/blob/master/components/esp_system/port/soc/esp32p4/Kconfig.cache .

| Memory | Size | What the vendor says | Counts in the 768 KB |
| --- | --- | --- | --- |
| HP L2MEM | 768 KB | "768 KB of HP L2MEM: 200 MHz, for HP CPU data and instructions". One block, 0x4FF00000 to 0x4FFC0000 | it is the 768 KB |
| L2 cache | 128, 256 or 512 KB | Datasheet: "128 KB/256 KB/512 KB of L2 cache". It is carved out of the L2MEM: the linker script starts the RAM at `0x4FF00000 + CONFIG_CACHE_L2_CACHE_SIZE`; the default is 128 KB | **takes 128 KB at the least** |
| L1 caches | 16 KB instructions, 64 KB data | Listed on their own in the datasheet; the linker script takes nothing for them | no |
| HP ROM | 128 KB | "for HP CPU booting and core functions". Its own memory. Its data and stack use the top 20,544 bytes of the L2MEM while the chip starts; the heap's layout hands that region to the heap after startup | no (0 once the game runs) |
| The bootloader | 0 once the game runs | The second-stage bootloader loads at 0x4FFADFC0 and is gone when the application runs. It only limits the application's fixed data and RAM code to end below that address (567.9 KB with a 128 KB cache) | no |
| SPM | 8 KB | "8 KB of SPM (Scratchpad Memory): 400 MHz, for HP CPU fast access". A separate block | no (not counted in the budget either) |
| LP SRAM, LP ROM | 32 KB, 16 KB | For the low-power core | no |
| The radio | none on the P4 | The Wi-Fi and Bluetooth controller runs on the ESP32-C6 beside it, in the C6's own memory. The P4 holds the link's driver and the host side of the stacks (a deduction below) | no |

So the application as a whole (RAM code, fixed data, stacks, heap) has **640 KB** (655,360 bytes) with the smallest cache. A larger L2 cache makes PSRAM and flash faster and costs the same again in internal memory (512 KB left at 256 KB of cache): a choice for the board, not made here.

The datasheet lists only chip revision v3.x parts (ESP32-P4NRW16X with 16 MB of PSRAM, ESP32-P4NRW32X with 32 MB). On earlier revisions the same RAM is in two pieces around the ROM's region and the hardware's own default cache is 256 KB; with the cache set to 128 KB the total is the same 640 KB. The revision of the board bought is read when it arrives.

## The budget: one number

| Deduction | KB | Source, or why it is an estimate |
| --- | --- | --- |
| HP L2MEM | 768 | Datasheet v0.7 |
| L2 cache | -128 | The smallest setting and the default (`Kconfig.cache`, `memory.ld.in`) |
| **Left for the application** | **640** | |
| Code that runs from RAM, and the system's own fixed data | -80 | ESTIMATE. The RTOS, interrupt handlers and the flash and cache routines run from RAM, not from flash. No vendor figure; the first build's size report gives the real one |
| Task stacks | -40 | 19.3 KB is ESP-IDF's defaults, read from its Kconfig files: main 3,584, timer task 3,584, RTOS timer 2,048, two idle tasks of 1,536, two inter-core tasks of 1,024, two interrupt stacks of 1,536, the event loop 2,304. The rest is an ESTIMATE: the game's own task at 16 KB in place of the default main (rules, the blitter and LVGL's refresh on one stack), a sound task of 4 KB, 4 KB spare. The vendor keeps stacks in internal memory by default (PSRAM cannot be reached while flash is written) |
| Drivers and DMA | -48 | 32 KB is ESP-IDF's default pool "for data that specifically needs to be in DMA or internal memory" (`CONFIG_SPIRAM_MALLOC_RESERVE_INTERNAL`, default 32768). 16 KB more is an ESTIMATE for the sound output's buffers and the file system's caches |
| The radio link to the C6 | -64 | ESTIMATE. The link's queues and buffers, the network stack and the Bluetooth host run on the P4. The vendor's page for the link (https://github.com/espressif/esp-hosted-mcu) gives no figure for the host; ESP-IDF can move part of it to PSRAM (`CONFIG_SPIRAM_TRY_ALLOCATE_WIFI_LWIP`). Measured when the radio is first brought up |
| LVGL's draw buffer | -75 | LVGL's guide (https://lvgl.io/docs/open/main-modules/display/setup): "Use of buffers at least 1/10 display size is recommended" in partial mode. A tenth of the shortlist's first board's panel, 480 x 800 at 16 bits, is 76,800 bytes. The panel is not ruled; a 450 x 600 one would need 54,000. Kept internal by our choice (below) |
| LVGL's own heap | 0 | Planned into PSRAM: 176 KB there (the measured peak of 120,340 bytes with half again, `runs/rewrite-ram-count-1/final.md`). LVGL can be given its pool at an address (`LV_MEM_ADR`, `vendor/lvgl/include/lvgl/config/lv_conf_internal.h`). The game builds every screen at boot, so most of that heap is objects of screens not on show. Kept internal it would take 176 KB and leave the game 80 KB |
| **Left** | **333** | |
| Headroom kept free | -77 | ESP-IDF's guide on RAM use: "firmware should aim to leave some headroom of free internal RAM". 12 % of the 640 KB, and it also covers the estimates above being low |
| **The game's budget in internal memory** | **256** | 262,144 bytes: `INTERNAL` in `tools/budget.mjs` |

Four of the rows carry estimates, 181 KB between them (80, 21 of the stacks, 16 of the drivers, 64), and the draw buffer waits on the panel. The 256 KB is therefore a planning figure with its sources shown, better founded than the 512 KB it replaces, and still to be corrected by the first build on a board.

## The split: what is internal, what is PSRAM

Measured by `tools/budget.mjs` at `f9c6d46` (it prints the memory each row is planned into).

| What | Bytes | Planned into |
| --- | --- | --- |
| The game record, without its places (the tables by creature id apart) | 35,278 | internal |
| The world's own table | 24,320 | internal |
| The level in play (walk grid, creatures' part, fits, masks) | 19,230 | internal |
| The drawing lists (the place in play, the slide's, look around's) | 49,152 | internal |
| The dock link, and the rules' and drawing's small arrays | 33,926 | internal |
| **Internal, the game's rows** | **159,506** (155.8 KB of 256) | |

Measured again by `tools/budget.mjs` when the tables by creature id were widened (format 48): total 2,717,818 bytes, internal 172,907 (within by 89,237 of 256 KB). The figures in the table above are of `f9c6d46`, except the two rows it changed.
| The view picture (450 x 532, one byte a pixel) | 239,400 | PSRAM |
| The slide's two pictures and look around's two | 957,600 | PSRAM |
| Look around's veil over nine places, and its far mask | 532,224 | PSRAM |
| The veil of the place in play | 137,280 | PSRAM |
| Every place's facts: 321 records of 1,820 bytes (`tools/budget.mjs`: the creature part, 16 creatures of 42 bytes each: 672; and what the map keeps of the place, rewrite-map-3b: its trodden line is 128 of the bytes, its tracks, their turn, its seen day and its fruit count a few more. A Loika's last sighting tile, `seen_tile`, 640 bytes in the record, is in the game record, which is internal) | 584,220 | PSRAM |
| Three more levels (the page keeps every one it fetched) | 57,687 | PSRAM |
| The creatures' walking-distance fields, 40 at most | 53,760 | PSRAM |
| The sites' square of distances (`rules/sites.mjs`) | 25,600 | PSRAM |
| 320 cameras | 20,480 | PSRAM |
| The tables by creature id: the night's record and her pages, a place for every id of the realm's list (1,025 places, were 320: names for every kind; `state/night.mjs`, `state/her.mjs`) | 56,495 | PSRAM |
| **PSRAM, the game's rows** | **2,345,031** | |
| LVGL's heap (262,144 as set today; 176 KB planned) | 262,144 | PSRAM |
| The save's record, made whole when a save is written (a peak) | 267,000 | PSRAM |
| The panel's frame buffer (480 x 800 at 16 bits; 1,152,000 at 24) | 768,000 | PSRAM: ESP-IDF's own display driver allocates it there (`MALLOC_CAP_SPIRAM`, https://github.com/espressif/esp-idf/blob/master/components/esp_lcd/dsi/esp_lcd_panel_dpi.c) |
| **PSRAM in all** | **about 3,642,000** (3.5 MB) | 11 % of 32 MB; 22 % of the 16 MB part |

The rule for a new array: internal if a press or a frame reads most of it; PSRAM if it is large and touched a part at a time, or only during an effect. The list of PSRAM rows is `IN_PSRAM` in `tools/budget.mjs`; changing it is the architect's call and changes this page in the same commit.

What must stay internal, whatever the size:
- **Stacks**, and anything used while flash is being written. ESP-IDF's guide (https://docs.espressif.com/projects/esp-idf/en/latest/esp32p4/api-guides/external-ram.html): "When flash cache is disabled (for example, if the flash is being written to), the external RAM also becomes inaccessible." So the code that writes a save runs on an internal stack.
- **DMA buffers** of the drivers (the 32 KB pool).
- **LVGL's draw buffer**, by our choice: every pixel of a refresh is written into it, and in internal memory that stays off the PSRAM bus. LVGL does not say which memory it must be in. The other way (LVGL drawing straight into the PSRAM frame buffer, no draw buffer) frees the 75 KB and is tried on the board.
- **The game's hot rows** above.

In the C port a row goes to PSRAM by where its array is declared (ESP-IDF's `EXT_RAM_BSS_ATTR`, or an allocation with `MALLOC_CAP_SPIRAM`); the rules and the state functions do not change.

## The Station makes, the Companion plays

Added 2026-12-02 19:0x (rewrite-architect-8), for OWNER 2026-12-02 18:4x: "weren't we going to move the map maker to the station? and upload ready made maps to the companion?" The whole of it is the section of the same name in `docs/land-maker-port.md`; this is what it means for the Companion's memory.

- **The maker's memory is the Station's.** rewrite-architect-7 measured 223 MB in the port's arrays as coded (150 MB with the levels' small caches) and set it against the P4, where it fits neither memory. It was never meant to: the maker runs on the Station, a Raspberry Pi 4 with 1 GB, where it fits. No row of this page is the maker's, and `tools/budget-scan.mjs` leaves `src/land/` out.
- **What the Companion holds of the land,** and in which memory:

| What | Bytes | Where | Source |
| --- | --- | --- | --- |
| The region in play: 320 places and the seed's four other files | 5.4 to 6.2 MB packed (an estimate); 2.9 MB with each cell deflated (the hardware desk's measure of the game's format 2) | flash: the 16 MB of files above the two program copies | `docs/land-maker-port.md`; `hardware-desk/boards/devices/architecture.md` section 3 |
| A region arriving at the dock, whole before its fingerprint is checked and it is written | up to 6 MB, at the dock only | PSRAM | the hardware desk's plan: "an arriving file up to 6 at the dock" (`architecture.md` section 6); the largest packed regions would pass it, so the format deflates or sends in parts |
| The place he is in and its eight neighbours, read from flash | 131,571 at the average place of 14,619 bytes; 180,504 if all nine were the largest (20,056) | PSRAM | measured over the 48 seeds, `docs/place-format-3.md` (2026-12-03; it replaces rewrite-architect-7's estimate of about 150,000) |
| A place's state: 321 records of 1,276 bytes | 409,596 | PSRAM | already in the split above |
| The level in play | 19,230 | internal | already in the split above |

- **With the arriving region the PSRAM in use is about 9.5 MB at the dock** (the 3.5 MB of the split and 6 MB), 30 % of 32 MB, and back to about 3.6 MB in play. The internal rows do not change.
- **Not counted here yet:** the dock's receive ring of 16 KB of internal memory that `dock-link` 3.2 asks for. It is a DMA buffer, so it would come out of the 32 KB pool of the budget table's "Drivers and DMA" row, half of that pool; the first build says whether the pool holds.
- **Cut 5** (a limit on the levels kept) now has its number: nine places, the one he is in and its neighbours. It is the reader's job with the place format.

## The map

Added 2026-12-02 19:5x (rewrite-architect-9), for OWNER 2026-12-02 19:3x: "I like it. proceed." (the map proposal). Planned, not built: the rows come with the map's steps 1 and 2. The whole of it is `docs/map.md`.

| What | Bytes | Where |
| --- | --- | --- |
| The seed's map file, `map.bin` | about 465,000 a land (seed 61, an estimate from the proposal's pictures); format 2 (map step 3) adds the landmarks' tables (1,602 bytes in the header) and the names (61 bytes on seed 61, at most 40 a place) | flash, with the region |
| The reader's tables (told, the flags' tiles, the offsets; from map step 3 also the landmarks' kinds and tiles and the names' starts: +1,602) | 6,414 (the budget counts 6,417; 5,120 less since the survey left the file, `rewrite-map-bin-trim-1`) | read-only: flash, or PSRAM if copied |
| One place's picture, unpacked while the map is drawn | 6,048 | internal |
| His place at 1 px a tile and the top bar's corner picture (step 2, built; `render/cornermap.mjs`, measured by `tools/budget.mjs`) | 2,592: the two 672-byte pictures (1,344 as planned), the picture's 256-entry palette (1,024) and the rows and tables the corner keeps (224) | internal |
| Step 3W, the weather on the map (rewrite-map-3w): three more 20 px marks, the skull and the two yellow arrows | 1,200 (3 x 400 one-byte pixels, as the other marks) | read-only: flash |
| Step 3W's mark row: how many pieces of each place's mark row are stood (`render/mapmarks.mjs`) | 320 (a byte a place) | internal |

- **Step 3W draws no buffer:** the storm's layer works in the view picture, the `storm` table (256 bytes) and the bolt are loaded already, and the band's record is a few numbers.
- **Internal memory grows by 7,392 bytes over the two steps:** from 161,042 (at `78af046`) to 168,434 of 262,144.
- **No picture of the whole map is held.** The map is drawn a place at a time into the view picture, which is already counted. The proposal's 217,728 bytes of PSRAM while the map is open are not needed.
- **Not measured:** the time to unpack and draw 320 places on the chip.

## The cover

Added 2026-12-03 (rewrite-overlay-1b); built by `rewrite-overlay-2` (the row "the cover picture" in `tools/budget.mjs`, floor raised). The whole of it is `runs/rewrite-overlay-1b/final.md` and `DECISIONS`.

| What | Bytes | Where |
| --- | --- | --- |
| The cover picture (450 x 532, one byte a pixel) and its palette | 240,424 | PSRAM |
| The cards' picture as it is held today (450 x 600 at 32 bits, `platform/image-live.mjs`) | 1,080,000 | PSRAM; in the module's memory, so `tools/budget.mjs` does not count it |

- **Internal memory does not change** (168,484 bytes before and after, `tools/budget.mjs`). LVGL's heap peak over the played walk (`parity/play-mem.mjs`) went from 136,396 to 136,840 bytes, 444 more (the probe saw 1,548: one line of the picture being decoded).
- **PSRAM grows by 240,424 bytes:** the picture is large and touched only while a box lies over a screen, which is the rule for a PSRAM row. The game's total went from 2,818,214 to 3,058,638 bytes.
- **The cards' picture was in no row.** Its pictures are indexed; held as an indexed picture it would be 271,024 bytes. Not planned yet.
- **Frame time with the cover up** (`parity/frame-cost.mjs`, headless Chromium on the dev machine, not a board): in four runs back to back (the machine's load moves the numbers by a factor of two between runs) a frame that drew with the field menu open took 3.4 and 3.0 ms on average before the cover and 3.1 and 1.7 ms after, against 10 to 11 ms for a frame of a held arrow in a place: no rise that these runs can show, and far under twice a frame without the menu. Not verified on a board.

## What PSRAM costs in speed

- **The vendor's figures.** Datasheet 4.1.3.1: the in-package PSRAM has a 16-bit data bus, a "maximum clock frequency: 250 MHz", both clock edges, and "its maximum theoretical bandwidth is 16 x 2 x 250 MHz = 8 Gbit/s" (1,000 MB a second). ESP-IDF's default clock for it is 200 MHz (https://github.com/espressif/esp-idf/blob/master/components/esp_psram/esp32p4/Kconfig.spiram): 800 MB a second by the same formula. The datasheet's table 5-9 gives 80 MHz as the clock it guarantees: 320 MB a second. The internal memory runs at 200 MHz with no bus between.
- **It is read through the cache.** ESP-IDF's guide: "frequently accessed variables in external RAM can be read and modified almost as quickly as in internal RAM. However, when accessing large chunks of data (> 32 KB), the cache can be insufficient, and speeds will fall back to the access speed of the external RAM. Moreover, accessing large chunks of data can 'push out' cached flash, possibly making the execution of code slower afterwards." A place's record in play (1,000 bytes) is the first kind; the view picture is the second.
- **A frame while he walks**, counted in bytes over the PSRAM bus when the whole view is redrawn: the blitter writes the view picture (239,400), LVGL reads it once to turn it into 16-bit colour (239,400), and the frame buffer takes 450 x 532 x 2 = 478,800. That is 957,600 bytes a frame, 57 MB a second at 60 frames: 7 % of the theoretical bandwidth at 200 MHz, 18 % at 80 MHz.
- **What the choice itself costs.** With the view picture internal, 478,800 of those bytes would not cross the bus. At the theoretical rates that is 0.6 ms a frame at 200 MHz and 1.5 ms at 80 MHz, of a 16.7 ms frame. NOT VERIFIED: the real rate through the cache; the vendor gives only the formula. It is the first thing to measure on a board.
- **Beside the measured frame.** `rewrite-pawn-anim-2` measured 3.2 ms a frame at 60 frames a second on the dev machine (the effects' drawing, LVGL's refresh and the canvas copy, in headless Chromium). The datasheet gives the P4 6.92 CoreMark/MHz for its two cores at up to 400 MHz, about 1,380 for one core. A desktop core is of the order of twenty times that (ESTIMATE, the dev machine was not measured), so the same work is of the order of 60 ms on one P4 core if nothing else changes. If that holds, the frame on the chip is decided by how much is redrawn (only what changed, a 33 ms refresh, the second core for the blitter), and the PSRAM's millisecond is small beside it.

## The earlier cuts, re-priced

| # | Cut | What it frees today | Needed to fit the P4 | What it still buys |
| --- | --- | --- | --- | --- |
| 0 | The script counts everything | done (`rewrite-ram-count-1`) | | Every figure on this page |
| 1 | All places' facts in the save; nine places in RAM | 311,000 of PSRAM | no | Nothing in internal memory: the records are PSRAM rows either way, and the place in play is 1,000 bytes that the cache keeps. **Dropped** (below) |
| 2 | One camera a place held | 19,904 of PSRAM | no | Nothing. Dropped with 1 |
| 3 | No spare view pictures (the slide, look around) | 957,600 of PSRAM | no | Speed only: a frame of a slide reads two more view-sized pictures over the PSRAM bus. Decided on the board |
| 4 | The veil only for what the view shows | 110,580 of the place's veil, and look around's 524,160 | no | The one cut that changes the split: at 26,700 bytes the view's veil fits the internal line (internal would be 186,206 bytes, 182 KB of 256). Done if the board shows the blitter slow on a veil read from PSRAM |
| 5 | One whole level, the neighbours' parts, the fields capped | the levels kept have no limit today: 5.9 MB for the whole map | not on 32 MB; on the 16 MB part it is over a third | A limit on the levels kept is still owed before the C port. Small; it belongs with the port's store |
| 6 | LVGL's heap set from the measured peak | 81,634 of PSRAM (262,144 to 176 KB) | no | Set when the device's LVGL configuration is written. It matters again only if the heap moves back to internal memory |
| 7 | The save written a place at a time | 267,000 of PSRAM, for a moment | no | No longer a RAM matter. On the device a save that rewrites 267 KB of flash each time is a matter of time and of the flash's wear: it belongs to the C port's store, with place format 2 |

## `rewrite-ram-places-1`: dropped

- **What it was for:** to fit 512 KB, by keeping nine places' facts in RAM and the rest in the save (cuts 1, 2 and 7).
- **Why it goes:** the 321 records are 321,000 bytes of PSRAM, 1 % of it. The cut moves no byte of internal memory. Each fact a later job adds to a place costs 321 times its size in PSRAM, which is not short.
- **What it would have cost:** a medium to large job in `state/`, the save and every rule that reads a far place, needing a quiet window while weather and the night's order are being built on the same files.
- **Its other reasons:** parity 1's F1 (the cap of 32 places) was already ended by `rewrite-fix-6` (321 records by realm cell). The save's whole record per write is cut 7, re-priced above.
- **What the budget floor needs without it:** nothing lowered. The floor keeps the total (2,504,537 bytes) and now also the internal rows' sum (159,506); neither rises without `--raise "<why>"`. No brief replaces it.

## Not verified, and to measure on a board

- The estimates of the budget table: code in RAM (80 KB), the game's and the sound's stacks (21 KB), the drivers beyond the 32 KB pool (16 KB), the radio link (64 KB).
- The real PSRAM rate through the cache, and which clock (80, 200 or 250 MHz) the board's part runs at.
- The frame time on the chip, and the estimate that a P4 core is of the order of twenty times slower than the dev machine's.
- The chip revision of the board bought (v3.x assumed, as the datasheet lists).
- The C6's own memory was not looked up: it does not count in the P4's.
- The datasheet is v0.7; a later one may restate a figure.
- Place format 2 (Review 1 item 13): the places as read are counted as flash here; today they are JSON turned into lists, which no device reads. The format is now the dock upload's: what the Station packs, the Caddy hands on and the Companion reads from its flash. A job for the C port's start, with the hardware desk (its line is 4 MB a region).
- The land's rows of 'The Station makes, the Companion plays': the packed and deflated sizes, the 6 MB of an arriving file, the nine places in memory. All estimates or another format's measure.
