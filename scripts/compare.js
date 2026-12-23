/* Judges every alarm at its first level and at its best level, and the two forecasts. Writes data/results.json. */
const fs = require("node:fs"), path = require("node:path"), A = require("../src/alarm.js"), d = require("../data/months.json");
const round = (v, k = 3) => Math.round(v * 10 ** k) / 10 ** k, from = (y) => A.at(d, `${y}-01`);
const alarms = Object.fromEntries(Object.entries(A.SIGNALS).map(([key, s]) => {
  const list = A.values(d, key), j = A.judge(d, A.rings(list, s.level, s.above)), b = A.best(d, key);
  return [key, { name: s.name, level: s.level, caught: j.caught, share: round(j.share), best: { level: b.level, caught: b.caught, share: round(b.share) }, monthBefore: j.recessions.map((r) => round(list[r.start - 1], 2)), low: round(Math.min(...list.filter((v) => v !== null)), 2), high: round(Math.max(...list), 2) }];
}));
const errors = (m) => ({ jobs: { rule: round(m.jobs.rule), same: round(m.jobs.same) }, prices: { rule: round(m.prices.rule), same: round(m.prices.same), two: round(m.prices.two) } });
const out = { first: d.first, last: d.last, months: d.fed.length, recessions: A.starts(d).map((i) => A.label(d, i)), alarms, misses: { since1955: errors(A.misses(d, from(1955))), since2000: errors(A.misses(d, from(2000))) } };
fs.writeFileSync(path.join(__dirname, "../data/results.json"), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out, null, 1));
