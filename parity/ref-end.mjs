// The end of an expedition on the reference, by the page's own menu: ← opens it, the End expedition row, ✓ in the Case (the tally and the seal's preview), ✓ again (the crate sealed into the Bay, or why not).
// Records what End will do and what the tally counts, how the tally counts up through the two seconds, and after the end the report, the Bay, the hold, the pods lying about, who went home, and the number.
// Used by record-ref-7.mjs (a walk with slabs and pods) and record-ref-6.mjs (a night: the `end` word of its program). `p` is the page of parity/ref-plain.mjs.
const crate_of = (c) => c && { n: c.n, e: c.e, d: c.d, s: c.s, explored: c.explored, of: c.of, turn: c.turn,
  pods: (c.pods || []).map((q) => ({ g: q.g, how: q.how, d: q.got ? q.got.d : null, loika: q.loika || null, nm: q.nm || null })), samples: (c.samples || []).map((q) => q.item) };

export function record_end(p) {
  const J = (src) => JSON.parse(p.run(`JSON.stringify(${src})`));
  const hold_now = () => J(`(() => { const h = caseHold(); return { e: h.e | 0, d: h.d | 0, s: h.s | 0, pods: (h.pods || []).map((q) => ({ g: q.g, how: q.how, loika: q.loika || null })), samples: (h.samples || []).length }; })()`);
  const can = J('canSend()');
  const end = { can, from: J('S.phase'), pre_hold: hold_now(), pre_bay: J('S.bay.length'), pre_exp_n: J('S.expN'), pre_pods: J('S.exp.cargo.pods') };   // pre_pods: the pods as the page holds them, for the stills' own states
  p.key('back');
  end.menu = J('menuItems().map((i) => i.id)');
  p.run(`S.ui.menuSel = menuItems().findIndex((i) => i.id === 'send')`);
  p.key('confirm');
  if (!can) {
    end.far = J('FX.msg');
    end.after_phase = J('S.phase');
    return end;
  }
  end.case_phase = J('S.phase');
  end.branch = J('sealBranch(S.exp)');
  end.seals = J('sealsCrate(S.exp)');
  end.preview = J('sealPreview()');
  end.tally = J('tallyTotals()');
  end.pages = J(`Object.entries(S.pages || {}).flatMap(([id, m]) => Object.keys(m).map((k) => id + ':' + k))`);   // which pages: met, bed, a part of the day
  end.shown = [];
  for (let e = 0; e <= 2000; e += 25) end.shown.push([e, J(`tallyShown(${JSON.stringify(end.tally)}, ${e})`)]);
  p.key('confirm');
  end.after_phase = J('S.phase');
  end.exp_n = J('S.expN');
  end.report = J(`(() => { const r = S.report; return { reason: r.reason, n: r.n, days: r.days, places: r.places, habits: r.habits, waited: !!r.waited, kept: !!r.kept, empty: !!r.empty, sealed: r.sealed ? (${crate_of.toString()})(r.sealed) : null,
    yield: r.yield ? { tier: r.yield.tier, data: r.yield.data, moments: r.yield.moments } : null }; })()`);
  end.bay = J(`S.bay.map(${crate_of.toString()})`);
  end.bay_whole = J(`S.bay.map((c) => ({ ...c, at: 0, lines: [] }))`);   // the whole of each crate as the page holds it (the real time and the words of the lines left out): step 9a compares every field the Station reads
  end.hold = hold_now();
  end.ground = J(`S.pods.filter((q) => q.loika).map((q) => ({ k: q.k, x: q.x, y: q.y, how: q.how, loika: q.loika }))`);
  end.home = J(`Object.keys(S.homeIds || {})`);
  return end;
}

// What is put in the hold just before the end: supplies and whiskers (the calm habit's sample, Loika 1's, with the id the page makes for it).
export function inject_hold(p, start, inject) {
  p.run(`S.exp.cargo.e += ${inject.e}; S.exp.cargo.d += ${inject.d}; S.exp.cargo.s += ${inject.s};`);
  for (let i = 0; i < inject.samples; i++) p.run(`S.exp.cargo.samples.push({ id: sampleId(S.seed, 1, 'calm'), lo: 1, name: 'Old', sp: 0, habit: 'calm', item: 'whisker', chapter: 'face', turn: S.turn, got: { d: S.exp.n, place: ${start} } });`);
}
