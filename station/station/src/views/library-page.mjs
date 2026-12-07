// The words and boxes of a Library page, and the props both states of the page share (library.json l2; her page's regions.page.texts).
// The words and boxes of one page, collected: text(...) is regions.page.texts (the baseline and the role as her page's), box(id, group, rect) a target's box in the picture's coordinates.
export function pageWriter() {
  const texts = [], targets = [];
  const text = (words, x, base, role, align = "l", width = 0) => { if (words) texts.push({ text: words, x: Math.round(x), ...(width ? { w: width } : {}), base: Math.round(base), role, align }); };
  const centred = (words, middle, base, role, width) => text(words, middle - width / 2, base, role, "c", width);
  return { texts, targets, text, centred, box: (id, group, rect) => targets.push({ id, group, rect: rect.map(Math.round) }) };
}

// The props of either state: the ground, the page's picture and words, the targets and the ring (the host asks for the ground with the rest).
export function viewProps(spec, { id, writer, cur, state }, slot) {
  const ground = slot(spec.l1.stage.master, spec.l1.stage.rect.slice(2));
  return { state, regions: { stage: { picture: [ground] }, page: { picture: id, texts: writer.texts, targets: writer.targets } }, focus: { cur, targets: writer.targets.map(({ id: target, group }) => ({ id: target, group, enabled: true })) } };
}
