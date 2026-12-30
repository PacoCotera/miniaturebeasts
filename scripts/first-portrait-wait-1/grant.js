// made field: a second held sitting for the second mibi (devGrantSitting, as in make2.js)
const T = await import(root + "sitting.mjs"); const st = W.ST; const r = T.devGrantSitting(st, Date.now()); G.save(); return { r: JSON.stringify(r).slice(0, 80), sitting: st.sitting && st.sitting.source };
