// The picture requests the props builders make: a builder collects its requests in one array and each request is a plain object the host reads. Pure.
import { keyToken } from "../looks.mjs";
import { genomeDigest } from "../genome.mjs";
import { kPct } from "../stamplook.mjs";

// req(requests, once = false): the collector for one builder. req(r) pushes the request r onto `requests` and returns r.id.
// With `once`, a request whose id is already in `requests` is not pushed again; the id is returned either way.
export const req = (requests, once = false) => (r) => { if (!once || !requests.some((x) => x.id === r.id)) requests.push(r); return r.id; };

// slot(req, until): the maker of signed-master requests for one builder. slot(id, size, until2) requests { kind: "slot", id, master: id, size, until } through `req` and returns the id;
// `until` (what the picture waits for) is the builder's default and until2, when given, replaces it for that call.
export const slot = (req, until) => (id, size, until2) => req({ kind: "slot", id, master: id, size, until: until2 || until });

// ph(req, until): the maker of placeholder requests for one builder. ph(id, size, hollow = false) requests { kind: "ph", id, size, hollow, until } through `req` and returns the id.
export const ph = (req, until) => (id, size, hollow = false) => req({ kind: "ph", id, size, hollow, until });

// plateDevice(w, h, until = "the device plate (fix 2: placed 1:1)"): the request for the device plate of w x h placed 1:1, { kind: "slot", id: "plate-device-WxH", master: the same, size: [w, h], until }.
// Returns the request; the caller passes it to its req. `until` is the caller's own wording of what the picture waits for, when it has one.
export const plateDevice = (w, h, until = "the device plate (fix 2: placed 1:1)") => ({ kind: "slot", id: `plate-device-${w}x${h}`, master: `plate-device-${w}x${h}`, size: [w, h], until });

// slotAt(req, master, rect, until): the request for a signed master placed at a rect of the spec, requested through `req` and returned as its id: { kind: "slot", id: "<master>:<w>x<h>", master, size: rect.slice(2), until }.
export const slotAt = (req, master, rect, until) => { const size = rect.slice(2); return req({ kind: "slot", id: `${master}:${size.join("x")}`, master, size, until }); };

// ---- Level 3's pictures (lineage-pictures.mjs draws them; library.json l3) ----
// input: the lineage as the pictures draw it (views/library-props.mjs lineageInput: the nodes with their dots' colours, the links). The digest names what sets their pixels: each node's id, kind, place, release and colour,
// and the links; the same lineage is the same picture for both sizes.
export const lineageDigest = (input) => keyToken(JSON.stringify([input.nodes.map((n) => [n.id, n.kind, n.row, n.u, !!n.released, n.colour ?? null]), input.links.map((l) => [l.a, l.b, !!l.faded])]));
// lineageFar(req), lineageMini(req): the makers of Level 3's picture requests for one builder: (spec, input) requests { kind: "lineagefar" | "lineagemini", id: lineage-far-{SNN}-{digest} | lineage-mini-{SNN}-{digest},
// species, input, size: l3.far.rect's or l3.mini.rect's } and returns the id.
export const lineageFar = (req) => (spec, input) => req({ kind: "lineagefar", id: `lineage-far-${input.species}-${lineageDigest(input)}`, species: input.species, input, size: spec.l3.far.rect.slice(2) });
// rackPod(req): the maker of a species' rack pod request (the one pod renderer at rack size: pictures.mjs rackpod, home.json regions.rackPod): rackPod(species, size) requests { kind: "rackpod", id: rackpod:{SNN}, species, size }
// and returns the id (Level 3's CLOSE pods and bud).
export const rackPod = (req) => (species, size) => req({ kind: "rackpod", id: `rackpod:${species ?? "unknown"}`, species, size });
export const lineageMini = (req) => (spec, input) => req({ kind: "lineagemini", id: `lineage-mini-${input.species}-${lineageDigest(input)}`, species: input.species, input, size: spec.l3.mini.rect.slice(2) });
// A stamp request (the id names the genome, the chapters read, the size and, on the Pods, the plate's k); `who` names the mibi, pod or bud it is for.
export const stamp = (req) => ({ genome, read, size, k = null, ...who }) => req({ kind: "stamp", id: `stamp:${genomeDigest(genome)}:${[...read].sort().join(",")}:${size}${k == null ? "" : `:k${kPct(k)}`}`, ...who, read, size, ...(k == null ? {} : { k }) });
