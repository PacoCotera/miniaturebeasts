// Format 53 to 54 (the day is three times as long, 1800 light, src/data/day.mjs): a record of an older format counted the light of the day
// on the old day of 600. Every count of light that says WHEN IN THE DAY it is (day_spent, and the stamp a creature drawn to a calm window
// keeps until the window's end, one per creature of a place and one per live creature) keeps its place in the day: times three. A count
// that says how long a thing takes (the acts of a strike, the bank's start, the weather's own clock) is not touched.
export const DAY_OLD_TO_NEW = 3;

export function migrate_53_to_54(rec) {
  rec.format = 54;
  rec.day_spent *= DAY_OLD_TO_NEW;
  for (const key of ['pl_cr_visit_until', 'lc_visit_until']) {
    const list = rec[key];
    for (let i = 0; i < list.length; i++) list[i] *= DAY_OLD_TO_NEW;
  }
}
