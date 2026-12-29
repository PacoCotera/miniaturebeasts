// The layer a picture shows on, by family (the art director's layer table, 2026-10-09). Every picture the host sends the face carries it as `policy`, with `status`:
//   "art"      palette-exact pictures: the face's own stand-ins and small marks; the check reads 0 pixels outside the palette on them
// "painted" the studio's masters and the pictures made from them, and the pictures an art-director-signed
// treatment makes from one (the calm unknown on a founder: ghost and veil; a portrait the Station derives from
// its sitting averages to off-palette colours): they leave the palette and show only on the painted pass
// A moving set's atlas (the look in its id) moves with its master as a mibi picture does: art while any cell is a stand-in, painted once every cell is a placed master.
// The kin ring and the hatch are art while they are placeholders and painted once their signed master is placed (status "master"). One table, for the host (station/src) and the tests (face/tests/layers.test.mjs).
// An id outside every family is an error, never a guess: a new family is the art director's to place.
// Sizes and the Probe are rules, not families: see design/art-direction.md, Size and pose. The lying 480x288 Probe and tray ids are withdrawn and belong to no family.
// T-20261019-255: the Home console's five pictures (companion-upright-*, berth-*-26x24 and 18x24) are palette-exact (the art director's make-console-pictures.py): art, as the layer check proves; the art director confirms the family
// The Sitting's families (the art director confirmed them, 2026-10-24): the gilt and its lit form are palette-exact, art (the layer check proves it on the confirm and portrait states); the place cards and thumbs and the five
// place backdrops are painted masters.
const ART = [/^species-mark-S\d{2}-(10|15)$/, /^wish-mark-12$/,   // the Library's marks (the art director's Library masters: 1-bit clear, palette ink)
  /^goal-mark-(20|30|60)$/,   // the breeding goal's mark (pixel desk, ledger 9d2bcad2dc: palette pink, 1 px ink rim)
  /^sitting-gilt(-lit)?-560x424(:\d+x\d+)?$/,   // the Sitting's gilt, at rest and lit
  /^look-disc-open-16$/, /^library-sitting-16x12$/,   // Level 2's unknown look and its sitting (the art director's Library masters: 1-bit clear frostS; palette-exact by hand): proposed here, the art director confirms the family
  /^(companion-upright-(docked|away)-28x46|berth-(shut|crate)-26x24|berth-portrait-18x24)(:\d+x\d+)?$/, /^icon-wait-16$/,
    /^icon-map-14x12$/, /^emblem:/, /^page-mark-/, /^icon:/, /^grow:/, /^waiting:/, /^beam:/, /^glint/, /^star/,
    /^mark-(species|asleep|line-seed|can-grow|waiting|breed|first|line-only|only)/,
    /^mark-(heart|elder|cold|breather|companion-(outline|solid))-16$/, /^place:[a-z]+:16$/, /^find-[a-z]+-16x16$/, /^cell-outline/,
    /^frame-cap-(confirm-16|confirm-16-dim|back-16)(\.|$)/, /^home-(rack-pod|shield|sitting|bed-mark)-/, /^rackpod:/,
    /^home-lamp-(sprout|sky|hairline|amber)-12x12(:\d+x\d+)?$/, /^heart-full-24$/, /^fx-greet-heart-16x16$/, /^notch-skill-16x24$/,
    /^mark-out-with-companion-64x96$/, /^spread-progress-(full|empty)-12x12$/, /^leaf-(empty|full)-(8x12|16x20)(:\d+x\d+)?$/,
    /^sitting-frame-/, /^mark-guide-16$/, /^clan-roundel-C\d{2}-16x16$/, /^spread-gilt-corner-16x16$/, /^spread-seal-16x16$/];
const PAINTED = [
  /^place-(meadow|pond|rock|wood|cave)-(96x96|48x48)(:\d+x\d+)?$/, /^sitting-backdrop-(meadow|pond|rock|wood|cave)-544x408(:\d+x\d+)?$/,   // the Sitting's place cards and thumbs, and its place backdrops
  // the Library: its painted ground and seed (the art director's Library masters), the
  // cell pictures (the specimen generator) and the face pictures (the layered stands)
  /^library-ground-1024x522$/, /^library-seed-24x24$/, /^library-cell-S\d{2}-[0-9a-f]{8}$/,
    /^face:\d+:(18|24|32|40|56|64)(:round)?(:faded)?$/,
  /^lineage-(far|mini)-S\d{2}-[0-9a-f]{8}$/,   // Level 3: the lineage at FAR and its mini (lineage-pictures.mjs: on the ground master's pixels, the dots in the catalogue's pigments; the art director signs them in the goldens)
  // the Map room's pane (map-pane.mjs): the Companion's own map drawer's pixels in the game's palette, not the Station's: painted, as
  // the lineage's; PROPOSED here, the art director confirms the family
  /^mappane-([12]-[0-9a-f]{8}|markrow)$/,
  /^landview:\d+-\d+:[0-9a-f]{8}$/,   // your land (station/src/land-picture.mjs): the painted patch with the Companion's own frames set on it; PROPOSED here, the art director confirms the family
  /^kindface:S\d{2}$/,   // homecoming-3c: a kind's painted face (the Library's 64 x 64 by coat) on the crate's What you learned page; PROPOSED here, the art director confirms the family
  /^cassette-case(-rare)?-cut:\d+x\d+$/,   // the crate's lifted cassette: the signed cut-out reduced once (proposed here, the art director confirms the family)
  /^landmark:[a-z-]+(:5-6|:s\d+)?$/,   // a landmark's signed piece on the What you learned page, at its own size or at a step (:5-6, :s<thousandths>)
  /^specimen:S\d{2}:[0-9a-f]{8}:v\d+(:b[234])?$/,   // T-20261019-258: the Library module's specimen and its three brighter breathing levels (station/src/specimen.mjs): the generator's own painted RGB, never snapped to the palette (the art director's ruling, build spec 4.2)
  /^capsule-(room-(day|dusk)|shell|shell-dusk|interior-day|interior-dusk|bar-lit|door-open|seal-ring|glass-closed|stamp-case-front)-\d+x\d+(:\d+x\d+)?$/,   // T-20261016-222: the Incubator capsule's layers and room crops (the capsule masters list); relit pods and juveniles are relit:
  /^panel-(housing-840x440|card-(248|380|776)x288(-focused)?|stage-(216|348|744)x48|glow-(216|348|744)x160|light-(216|348|744)x160|scene-wild-(216|348|744)x152|contact-shadow-128x16|chip-40x20|veil-1024x522)(:\d+x\d+)?$/, /^mibi-juvenile-S\d{2}-176x128(:\d+x\d+)?$/,   // the decision panel's masters (T-20261016-47, -70): painted, placed 1:1 or nine-sliced
  /^mibi-juvenile-S\d{2}-(304x312|104x112|96x88|48x48):(dawn|dusk|night|@L\d\d|@\d{4})$/, /^mibi-adult-S\d{2}-(304x312|144x152|96x88|48x48):(dawn|dusk|night|@L\d\d|@\d{4})$/, /^mibi-(juvenile|adult)-S\d{2}-(stand|pass|crouch|air|curl|stepa|stepb|blink|stretch|dig|climb|wingup|wingdown|glide|swima|swimb|swim)(-(b[12]|r[1-4]))?-\d+x\d+:(dawn|dusk|night|@L\d\d|@\d{4})$/, /^mibi-(juvenile|adult)-S\d{2}-shadow-\d+x(16|24):(dawn|dusk|night|@L\d\d|@\d{4})$/,
  // the Cross masters (cross.json masters: the gates, ticks, wish glints and the kin corner, placed
  // 1:1, never recoloured): painted masters; proposed here, the art director confirms the family
  /^cross-(gate-(switch|blend)-(8x8|16x16)(-settled)?|tick-[ab]-(6x4|12x8)|wish-(lit|hollow)-(8x8|12x12)|kin-surface-10x10)$/,
  // the Add a feature panel's picture of a kind (the pixel desk's thumb, signed by the art director: art 68628d): a painted master
  /^feature-[a-z]+-52x52$/,
  // the care moment's signed icons (art director, bus 08bd55; 1:1): the ring's hole is half-strength ink, so painted, not palette-exact; PROPOSED, the art director confirms
  /^mark-care-ring-(24|48-fill-(0|25|50|100))$/, /^sample-(tuft|wisp|lock|paw|puff)-24$/,
  /^cargo-crate-64x64$/,/^crate-(open|sealed)-crop-96x96$/,   // T-20261016-150: the report's crate tile picture, painted at 64
  /^label-plate-cream-216x32$/,   // gate batch 1: the Cargo report's cream label plate (the brief: the painted layer)
  /^mark-guide-16(:16x16)?$/, /^gate-wild-(shut|open)-48x48(:48x48)?$/,   // the species line's guide mark and the Wild gate (fix 3c-habitat G1, W1): painted masters
  /^mibi-juvenile-S\d{2}-(304x312|104x112|96x88|48x48)$/, /^mibi-(juvenile|adult)-S\d{2}-(stand|pass|crouch|air|curl|stepa|stepb|blink|stretch|dig|climb|wingup|wingdown|glide|swima|swimb|swim)(-(b[12]|r[1-4]))?-\d+x\d+$/, /^mibi-(juvenile|adult)-S\d{2}-shadow-\d+x(16|24)$/, /^mibi-adult-S\d{2}-(304x312|144x152|96x88|48x48)$/, /^pod[:-]/, /^figure:/, /^mibi-halo/, /^crop:/, /^trait[:-]/, /^plate-/, /^rail-tab-fill-/, /^mark-clan-/, /^mark-seed/, /^place:[a-z]+:(64|112|48|44)$/, /^room-/, /^ring-(arc-)?collection-/, /^panel-/, /^well/, /^pane/, /^page-pane/,
  /^home-crate-48x40(:\d+x\d+)?$/, /^icon-cross-16$/, /^portrait:/, /^founder-shadow-224x14(:224x14)?$/,
    /^founder:S\d{2}:[^:]+:(ghost|veil-(coat|body|face(\+leg)?(\+tail)?|leg(\+tail)?|tail)):\d+x\d+(:whole)?$/, /^stamp:/,
    /^stamp-plate-\d+-k\d+$/, /^frame-(room|companion|settings|sun|lamp|top-bar|bottom-line)/, /^face-/, /^find-/, /^ring-kin-/,
    /^ring-hatch-/,
  // the dock arrival (T-20261016-58): the link light, the apron and the two marks of the band, painted masters
  /^home-(glass|bay|well|chamber|cradle|journal)/, /^idle-vivarium/, /^vivarium-near-/, /^home-bed-(dawn|day|dusk|night)-192x56$/,
    /^bud-shape-S\d{2}-112x112(:\d+x\d+)?$/, /^dome-(back|front|inside-(standby|ready))-304x272(:\d+x\d+)?$/,
    /^stamp-plate-120x120(:\d+x\d+)?$/, /^nest(-front)?-208x48(:\d+x\d+)?$/, /^base-336x96(:\d+x\d+)?$/,
    /^cargo-(energy|data|essence)-72x96(:\d+x\d+)?$/, /^cargo-bay-992x320$/, /^cargo-(link-light-976x8|bay-apron-992x180)$/,
    /^mark-(home|out)-16(:16x16)?$/,
   // T-20261016-216: the Bay's masters and the pieces cut from them (cargo-cuts.py), placed by the build spec 5: painted
   /^cargo-bay-992x506$/, /^berth-(recess|shut)-(256|188)x292$/, /^berth-edge-(258|190)x294$/, /^berth-gilt-198x302$/,
     /^hatch-shut-160x260$/, /^hatch-frame-166x266$/, /^pods-hatch-open-160x260$/, /^well-lit-64x64$/, /^crate-lifting-(256x200|176x138)$/,
     /^crate-shadow-176x16$/, /^cargo-mat-160x80$/, /^cargo-(energy|data|essence)-48x64(:\d+x\d+)?$/, /^cargo-store-shadow-48x14$/,
   /^reading-(ground|chamber|lamp|plate|key|chip|sweep|shine|veil|glint|star|diamond|differs|inset|sprout|lock|moon|tick|wave|podline|badge|scan|rim|body|mask|line|face-window)[a-z0-9-]*-\d+x\d+$/, /^read(chamber|rail|disc|gather|stamp|plate):/, /^pagestage:S\d{2}:[0-9a-f]{8}$/, /^(nursery|podpage|cassettepage|pairing):[0-9a-f]{8}$/, /^pageboard:S\d{2}:[0-9a-f]{8}$/, /^pagescale:S\d{2}:[0-9a-f]{8}$/,   // the reading screen v2 (the reading screen spec): the cut tool's pieces (ui/tools/readinstrument5cuts.py) and the logic process's composed chamber, rail, discs, gathered picture and stamp: painted, off the palette, placed 1:1
   // the pod inventory and the reading room: the cabinet strip (and its top-row crops), the lantern and
   // fern overlays, the reading bench, the put-away jar and the bred-true seal, painted masters at 1x
   /^cabinet-strip-672x228(:top:\d+)?(:\d+x\d+)?$/, /^pods-(lantern-96x160|fern-120x200)(:\d+x\d+)?$/,
     /^reading-bench-1024x520(:top:\d+)?(:\d+x\d+)?$/, /^reading-dish-136x28$/, /^jar-putaway-(96x96|24x24)(:\d+x\d+)?$/,
     /^seal-bredtrue-(96|48|24|12)(x\d+)?(:\d+x\d+)?$/,
   /^cargo-rack-992x168$/, /^cargo-report-plate-560x(128|136|144|152|160|168|176|184|192|200|208|216|224|232|240|248|256|264|272|280|288)$/,
     /^crate-shadow-(256|432)x24(:\d+x\d+)?$/, /^cargo-store-shadow-72x21$/, /^founder-shadow-224x14$/, /^portrait:[^:]+:40x30$/,
     /^chamber-(back|front)-400x320(:\d+x\d+)?$/, /^dome-small-(back|front)-176x224(:\d+x\d+)?$/,
   // the Data store screen (art-cut-station-store, signed by the art director): the pod's painting, the chapters' close-ups
   // and the promise chips, placed 1:1; painted masters, the family proposed here for the art director to confirm
   /^store-pod-200x200$/, /^read-closeup-(coat|face|shape|legs-tail|movement|stamina)$/,
     /^chip-(crown-leaf-crest|markings-pale-patches)-40x50$/,
];
const MOVES_WITH_MASTER = [/^moving:(juvenile|adult):S\d{2}:(walk|close|nap):\d+x\d+:([0-9a-f]{16}|species)(:(dawn|dusk|night|@L\d\d|@\d{4}))?$/, /^moving:(juvenile|adult):S\d{2}:shadow:\d+x\d+(:(dawn|dusk|night|@L\d\d|@\d{4}))?$/, /^chapter-plate-/, /^library-stage-spread-1024x522$/, /^spread-plate-S\d{2}-80x96$/, /^spread-study-S\d{2}-80x96$/, /^kinring:/, /^hatch:/, /^mibi:/, /^crate-(sealed|opening|open|sitting)-\d/, /^crate-(open-done|inside)-\d/, /^seal-broken-\d/, /^nest-rim-(hold-)?\d/, /^cargo-(well|bay-shut|bay-shut-report)-\d/, /^icon-(pod|shield)-\d+$/, /^icon-(pod-empty|probe|arrow)-16$/, /^founder:S\d{2}:[^:]+:clear:\d+x\d+$/, /^roll-/, /^bud-small-/, /^bud-(early|late|ready|ready-front|crack-[12])-128x160(:\d+x\d+)?$/, /^bench-(probe-upright-t[12]|cradle-upright-empty)-288x432$/, /^bench-switch-(track-(off|on)-80x40|knob-40x40)$/, /^bench-socket-160$/, /^bench-part-t2-(dim|ready|fitted)-128$/, /^bench-(reach|deep)-t2-40(-new)?$/, /^bench-plate-(whole|gone)-32x32$/, /^mark-dock-24x24$/, /^icon-(pod|shield)-16-new$/, /^icon-shield-gone-16$/, /^bench-plate-strip-t[12]-(144|192)x48$/];
// A layered stand (station/src/layered-stand.mjs, T-20261016-201): a base and cut-out layers composed in the logic process. It is the painted layer in every status, as the layers are painted cut-outs
// ("painted" is the draw policy, not a sign-off: the register still names the stand-ins), never palette-exact art: mibi:<SXX>~<variant>:<juvenile|adult>:<w>x<h>[:<light>]
const RELIT = [/^relit:/, /^podicon:/, /^podside:/, /^podpart:/];   // T-20261016-222: a pod or a juvenile relit to the capsule's roof lamp (station/src/relight.mjs): painted, with its shadow and moss alpha
// build step 1 (station-build-1): a trait's scale or set, UI chrome made by code (trait-shape-pictures.mjs),
// never painted; the art director confirms the family. "pictured" (station-build-2) is the same chrome with its
// crops of signed S01 art laid in (trait-crops.mjs); the crops are what she signs
const RENDERED = [/^scalebar:[0-9a-f]{6}-[0-9a-f]{6}:\d+:r\d+:\d+x\d+$/,
  /^traitshape:S\d{2}:[a-z0-9-]+:(large|pictured|small|tiny):[0-9a-f]{8}$/];
const LAYERED = [/^mibi:S\d{2}~[0-9a-f]{8}:(juvenile|adult):\d+x\d+(:(dawn|dusk|night|@L\d\d|@\d{4}))?$/];
export function policyOf(id, status = "placeholder") {
  if (RELIT.some((re) => re.test(id))) return "painted";
  if (LAYERED.some((re) => re.test(id))) return "painted";
  if (RENDERED.some((re) => re.test(id))) return "painted";
  if (MOVES_WITH_MASTER.some((re) => re.test(id))) return status === "master" ? "painted" : "art";
  if (ART.some((re) => re.test(id))) return "art";
  if (PAINTED.some((re) => re.test(id))) return "painted";
  throw new Error(`asset ${id} is in no layer family (ui/asset-policy.mjs): the art director places a new family`);
}
export const FAMILIES = { ART, PAINTED, MOVES_WITH_MASTER, LAYERED, RELIT, RENDERED };
