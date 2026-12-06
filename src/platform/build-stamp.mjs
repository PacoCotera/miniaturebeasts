// The build line at the page's foot, in the reference's form (play/src/stamp.mjs stampText): "build <short> · YYYY-MM-DD HH:MM Mexico
// City", the time always Mexico City's, 24-hour, whatever the viewer's zone; "build local" where the page has no build.json beside it. The
// rewrite's build id is the commit tools/deploy.sh writes into build.json (`commit`, `builtAt`); the reference's file says `built`, read
// the same. Page chrome: not C-shaped, never ported.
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

// The build.json beside the page, or null where there is none.
async function stamp_read() {
  try {
    const reply = await fetch(new URL('build.json', document.baseURI).href, { cache: 'no-store' });
    return reply.ok ? await reply.json() : null;
  } catch { return null; }
}

// Writes the line into `el`: build.json beside the page, or "build local".
export async function stamp_show(el) {
  el.textContent = stamp_text(await stamp_read());
}

// The build a note names: { short, built }, "local" where the page has no build.json.
export async function stamp_build() {
  const j = await stamp_read();
  return { short: j ? j.short || String(j.commit || '').slice(0, 7) : 'local', built: j ? j.built || j.builtAt || '' : '' };
}
