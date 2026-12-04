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
  const date = new Date(iso);
  if (!iso || isNaN(date)) return '';
  const parts = Object.fromEntries(MX.formatToParts(date).map((x) => [x.type, x.value]));
  return parts.year + '-' + parts.month + '-' + parts.day + ' ' + parts.hour + ':' + parts.minute + ' Mexico City';
}

// The line for a build.json record (null for none).
function stamp_text(j) {
  const short = j && (j.short || String(j.commit || '').slice(0, 7));
  if (!short) return 'build local';
  const stamp = mexico_city(j.built || j.builtAt);
  return (j.name ? j.name + ' · ' : '') + 'build ' + short + (stamp ? ' · ' + stamp : '');
}

// Writes the line into `el`: build.json beside the page, or "build local".
export async function stamp_show(el) {
  let j = null;
  try {
    const reply = await fetch(new URL('build.json', document.baseURI).href, { cache: 'no-store' });
    j = reply.ok ? await reply.json() : null;
  } catch { j = null; }
  el.textContent = stamp_text(j);
}
