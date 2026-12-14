// The facts the nine lines of the walkthrough compare (section 6 of the step-9 brief), read from the pin's play page after each: the Companion's own state (window.__mb), the Companion's stored save (its bay) and
// the Station's part of that save (`st`, written by the Station, read here only). The recorder (record-ref-9e.mjs) asks for them in order.
import { hatch_in_station } from './hatch-op.mjs';

const cargo_of = (a, w) => w.__mb.S.exp.cargo.pods.map((q) => ({ id: q.id, how: q.how || 'ground', g: q.g, gs: q.loika == null ? q.gs : null, k: q.k || null, d: q.got ? q.got.d : null, loika: q.loika == null ? null : String(q.loika), nm: q.nm || null, bx: q.loika == null ? null : q.bx, by: q.loika == null ? null : q.by }));
const stored_of = (a, w) => JSON.parse(w.localStorage.getItem(w.__mb.SAVE_KEY));

export function ref_lines(ref, rec) {
  const read = (fn, arg) => ref.mb(fn, arg);
  const stored = () => read(stored_of);
  const settle_ms = async (ms) => { await ref.page.waitForTimeout(ms); };
  const quiet = async (st_ms = 1500) => { await settle_ms(st_ms); };
  // what the Companion holds of the Station's mibis: who, their kind, birth and name, who is with him, the Station's count and request numbers taken
  const companion_facts = () => read((a, w) => { const S = w.__mb.S; return { mibis: S.mibis.map((m) => ({ id: m.id, sp: m.sp, name: m.name, born: m.born })), carried: S.carried.slice(), dock_seen: S.dockSeen, carry_seen: S.carrySeen || 0 }; });
  return {
    hold: async () => ({ cargo: await read(cargo_of) }),
    fed: async () => ({ fed: rec.now.fed, data: rec.now.mats[1], msg: rec.now.msg }),
    page: async (id) => ({ named: rec.now.named, fed: rec.now.fed.includes(String(id)), in_case: (await read(cargo_of)).filter((q) => q.loika === String(id)).map((q) => q.nm) }),
    reach: async () => read((a, w) => { const m = w.__mb, rc = m.reachCounts(); return { found: rc.found, total: rc.total, entered: (m.S.exp.entered || []).length }; }),
    // End by the menu, which ← has opened already: ↓ to the End expedition row, ✓ opens the Case (the tally), ✓ again (the first skips the count) seals
    end: async () => {
      for (let i = 0; i < 10; i++) {
        const sel = await read((a, w) => { const m = w.__mb; return m.menuItems().findIndex((x) => x.id === 'send') === m.S.ui.menuSel; });
        if (sel) break;
        await rec.press('down', { nav: 1 });
      }
      await rec.press('confirm');
      for (let i = 0; i < 4 && rec.now.phase !== 'sealed'; i++) await rec.press('confirm');
      if (rec.now.phase !== 'sealed') throw new Error('the end did not seal: phase ' + rec.now.phase);
    },
    crate: async () => read((a, w) => { const S = w.__mb.S, r = S.report, doc = JSON.parse(w.localStorage.getItem(w.__mb.SAVE_KEY));
      return { bay_whole: S.bay.map((c) => ({ ...c, at: 0, lines: [] })), exp_n: S.expN, stored_bay: doc.bay.length,
        report: { reason: r.reason, n: r.n, days: r.days, places: r.places, habits: r.habits, waited: !!r.waited, kept: !!r.kept, empty: !!r.empty, yield: r.yield ? { tier: r.yield.tier, data: r.yield.data, moments: r.yield.moments } : null } }; }),
    // Dock: the page's own Dock key; the Station docks, takes the crates and mends the Probe, and its part of the save says so
    dock: async () => {
      await ref.page.click('#dockKey');
      const ok = await ref.st((a, w) => new Promise((done) => { const t0 = Date.now(), tick = () => (w.__st.ST.dock.docked || Date.now() - t0 > 15000 ? done(w.__st.ST.dock.docked) : w.setTimeout(tick, 100)); tick(); }));
      if (!ok) throw new Error('the Station did not dock');
      await ref.mb((a, w) => new Promise((done) => { const t0 = Date.now(), tick = () => (w.__mb.S.bay.length === 0 || Date.now() - t0 > 8000 ? done(1) : w.setTimeout(tick, 100)); tick(); }));
      await quiet();
      const doc = await stored();
      return { docked: true, bay_left: await read((a, w) => w.__mb.S.bay.length), st: doc.st, dock_seen: await read((a, w) => w.__mb.S.dockSeen), shield: doc.shield, tier: doc.tier };
    },
    // the crates open at the Bay (the Station's own openBay, the one its Cargo key and "Open the bay" call)
    open: async () => {
      await ref.st((a, w) => w.__st.openBay());
      await quiet();
      const doc = await stored();
      return { st: doc.st, bay_left: await read((a, w) => w.__mb.S.bay.length), line: await read((a, w) => w.__mb.FX.msg || '') };
    },
    // the second replay: the Station hatches the pod and asks to take her along (parity/hatch-op.mjs), the Companion (docked, between expeditions) hears it through the shared save
    hatch: async () => {
      const made = await ref.stf(hatch_in_station);
      if (!made.ok) throw new Error('the Station did not hatch: ' + made.why);
      await quiet();
      return { made, companion: await companion_facts() };
    },
    // Lift and Dock again: the second dock's count, and what the Companion holds
    redock: async () => {
      await ref.page.click('#dockKey');
      await ref_until_undocked(ref);
      await ref_settle_wait(ref);
      await ref.page.click('#dockKey');
      await ref.st((a, w) => new Promise((done) => { const t0 = Date.now(), tick = () => (w.__st.ST.dockN >= 2 || Date.now() - t0 > 15000 ? done(w.__st.ST.dockN) : w.setTimeout(tick, 100)); tick(); }));
      await quiet();
      return { companion: await companion_facts(), station_dock_n: await ref.st((a, w) => w.__st.ST.dockN) };
    },
    // Lift, then ✓ until the Companion is out on Expedition 2
    lift: async () => {
      await ref.page.click('#dockKey');
      await ref_until_undocked(ref);
      await ref_settle_wait(ref);
      for (let i = 0; i < 16 && !(rec.now.expN >= 2 && rec.now.phase !== 'sealed' && rec.now.phase !== 'setup' && rec.now.pos >= 0); i++) await rec.press('confirm');
      const f = await read((a, w) => { const m = w.__mb, S = m.S; return { docked: m.isDocked(), exp_n: S.exp ? S.exp.n : -1, shield: S.exp ? S.exp.shield : null, smax: S.exp ? S.exp.shieldMax : null, phase: S.phase, tier: S.tier, bay: S.bay.length }; });
      return { ...f, presses: rec.now && rec.now.pos };
    },
  };
}

async function ref_until_undocked(ref) {
  await ref.mb((a, w) => new Promise((done) => { const t0 = Date.now(), tick = () => (!w.__mb.isDocked() || Date.now() - t0 > 8000 ? done(1) : w.setTimeout(tick, 100)); tick(); }));
}

async function ref_settle_wait(ref) {
  await ref.page.waitForTimeout(900);
}
