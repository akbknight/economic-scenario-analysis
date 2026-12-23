const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const A = require("../src/alarm.js"), d = require("../data/months.json"), results = require("../data/results.json");
const page = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
const judged = (key, level) => A.judge(d, A.rings(A.values(d, key), level, A.SIGNALS[key].above));

test("every month is there, once, in every series", () => {
  const months = A.at(d, d.last) + 1;
  for (const k of ["fed", "jobless", "inflation", "long", "short", "recession"]) { assert.equal(d[k].length, months, k); assert.ok(d[k].every(Number.isFinite), k); }
  assert.equal(A.label(d, 0), "Jul 1954");
  assert.equal(A.label(d, months - 1, true), "November 2026");
  assert.ok(page.includes("November 2026, the last month I have"));
  assert.ok(Math.floor(months / 12) === 72 && page.includes("72 years"));
});

test("known months have the numbers everyone remembers", () => {
  assert.equal(d.jobless[A.at(d, "2020-04")], 14.8);
  assert.ok(d.fed[A.at(d, "1981-07")] > 19);
  assert.ok(Math.abs(d.inflation[A.at(d, "2022-06")] - 9) < 0.1);
});

test("the ten recessions start where the bureau says", () => assert.deepEqual(A.starts(d).map((i) => A.label(d, i)), ["Sep 1957", "May 1960", "Jan 1970", "Dec 1973", "Feb 1980", "Aug 1981", "Aug 1990", "Apr 2001", "Jan 2008", "Mar 2020"]));

test("an alarm that always rings catches all and cries wolf always, a dead one does neither", () => {
  const all = A.judge(d, d.fed.map(() => true)), none = A.judge(d, d.fed.map(() => false));
  assert.deepEqual([all.caught, all.share, all.now], [10, 1, true]);
  assert.deepEqual([none.caught, none.share, none.now], [0, 0, false]);
  assert.equal(all.quiet.slice(-A.YEAR).some(Boolean), false); // the last year can't be judged
  assert.equal(all.quiet.some((q, i) => q && (d.recession[i] || all.soon[i])), false);
});

test("judging works on a made-up case", () => {
  const m = { recession: [...Array(20).fill(0), 1, 1, ...Array(20).fill(0)] }, on = m.recession.map((_, i) => i === 2 || i === 15);
  const j = A.judge(m, on);
  assert.deepEqual(j.recessions, [{ start: 20, first: 5 }]);
  assert.equal(j.nothing, 1);
  assert.equal(j.quietMonths, 8 + 8); // months 0 to 7, and 22 to 29
});

test("the first formula said 0% before 1980 and 1981 and missed six", () => {
  const list = A.values(d, "first");
  for (const m of ["1980-01", "1981-07"]) assert.equal(Math.round(list[A.at(d, m)]), 0);
  assert.equal(judged("first", 50).caught, 4);
  assert.ok(page.includes("stayed quiet before six of the ten recessions"));
  assert.equal(results.alarms.first.best.level, 0); // no level is better than an alarm that never stops
});

test("the results file is up to date", () => {
  for (const [key, s] of Object.entries(A.SIGNALS)) {
    const j = judged(key, s.level), b = A.best(d, key), r = results.alarms[key];
    assert.deepEqual([r.caught, r.best.level, r.best.caught], [j.caught, b.level, b.caught], key);
    assert.ok(Math.abs(r.share - j.share) < 6e-4 && Math.abs(r.best.share - b.share) < 6e-4, key);
    for (const v of A.values(d, key)) assert.ok(v === null || (v >= s.y.min && v <= s.y.max + 1e-9), `${key} fits the chart`);
  }
});

test("the numbers in the text are the numbers in the results", () => {
  const turned = judged("turned", 50), gap = judged("gap", 0.25), from = A.at(d, "2022-11"), on = A.rings(A.values(d, "gap"), 0.25, false);
  const recent = on.map((v, i) => (v && i >= from ? i : -1)).filter((i) => i >= 0), below = d.fed.slice(A.at(d, "2000-01"), -A.YEAR);
  assert.equal(turned.caught, 7);
  assert.equal(gap.caught, 10);
  assert.ok(recent.length > gap.nothing / 2);
  assert.equal(A.label(d, recent[recent.length - 1], true), "October 2025");
  assert.ok(below.filter((v) => v < 2.5).length > below.length / 2);
  assert.ok(d.jobless[A.at(d, "2010-01")] > d.jobless[A.at(d, "2019-12")]);
  for (const text of [`for nothing in ${Math.round(turned.share * 100)}% of the quiet months`, `for nothing in ${Math.round(gap.share * 100)}% of the quiet months`, `It rang in ${recent.length} months between November 2022`,
    `${d.fed[A.at(d, "1980-01")].toFixed(1)}% in January 1980`, `${d.fed[A.at(d, "1981-07")].toFixed(1)}% in July 1981`]) assert.ok(page.includes(text), text);
  const { since1955: a, since2000: b } = results.misses;
  assert.ok(a.jobs.rule > a.jobs.same && a.prices.rule > a.prices.same); // both rules lose since 1955
  assert.ok(b.jobs.rule < b.jobs.same && b.prices.two < Math.min(b.prices.rule, b.prices.same));
});
