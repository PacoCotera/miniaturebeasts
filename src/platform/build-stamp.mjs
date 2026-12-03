// The build line at the page's foot, in the reference's form (play/src/stamp.mjs stampText): "build <short> · YYYY-MM-DD HH:MM Mexico City", the time always Mexico City's, 24-hour, whatever the viewer's zone;
// "build local" where the page has no build.json beside it. The rewrite's build id is the commit tools/deploy.sh writes into build.json (`commit`, `builtAt`); the reference's file says `built`, read the same.
// Page chrome: not C-shaped, never ported.
const MX = new Intl.DateTimeFormat(
  'en-US',
  {
    timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }
);

function mexico_city(iso) {
  const d = new Date(iso);
  if (!iso || isNaN(d)) return '';
  const p = Object.fromEntries(MX.formatToParts(d).map((x) => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute + ' Mexico City';
}

// The line for a build.json record (null for none).
function stamp_text(j) {
  const short = j && (j.short || String(j.commit || '').slice(0, 7));
  if (!short) return 'build local';
  const t = mexico_city(j.built || j.builtAt);
  return (j.name ? j.name + ' · ' : '') + 'build ' + short + (t ? ' · ' + t : '');
}

// Writes the line into `el`: build.json beside the page, or "build local".
export async function stamp_show(el) {
  let j = null;
  try {
    const r = await fetch(new URL('build.json', document.baseURI).href, { cache: 'no-store' });
    j = r.ok ? await r.json() : null;
  } catch (e) { j = null; }
  el.textContent = stamp_text(j);
}
