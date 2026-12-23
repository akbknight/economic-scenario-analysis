/* Recession alarms on real monthly data. Works in the browser (window.Alarm) and in Node (require). No dependencies. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.Alarm = make();
})(typeof self === "undefined" ? this : self, function () {
  "use strict";
  const YEAR = 12;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const chance = (z) => 100 / (1 + Math.exp(-z));

  /* My first formulas, from the first version of this project. */
  const jobsRule = (jobless, fed) => clamp(jobless + 0.15 * (fed - 2.5), 2.5, 12);
  const pricesRule = (inflation, fed) => clamp(0.7 * inflation - 0.08 * fed, -1, 10);
  const firstFormula = (d, i) => chance(-0.8 * (d.fed[i] - 5) + 0.4 * (jobsRule(d.jobless[i], d.fed[i]) - 5));
  const turnedRound = (d, i) => chance(0.8 * (d.fed[i] - 5) + 0.4 * (jobsRule(d.jobless[i], d.fed[i]) - 5));

  /* above: ring when the number is higher than the level. level: where the alarm starts out. y: the chart's scale. */
  const SIGNALS = {
    first: { name: "My first formula", above: true, level: 50, min: 0, max: 100, step: 5, unit: "%", y: { min: 0, max: 100, step: 10 }, of: firstFormula },
    turned: { name: "The same formula, rate turned round", above: true, level: 50, min: 0, max: 100, step: 5, unit: "%", y: { min: 0, max: 100, step: 10 }, of: turnedRound },
    gap: { name: "10-year rate minus 3-month rate", above: false, level: 0, min: -2, max: 3, step: 0.25, unit: " points", y: { min: -3, max: 5, step: 1 }, of: (d, i) => d.long[i] - d.short[i] },
    fed: { name: "The Fed's rate", above: true, level: 5, min: 0, max: 15, step: 0.5, unit: "%", y: { min: 0, max: 20, step: 2 }, of: (d, i) => d.fed[i] },
    rise: { name: "How much the Fed's rate rose in a year", above: true, level: 1, min: 0, max: 5, step: 0.25, unit: " points", y: { min: -8, max: 12, step: 2 }, of: (d, i) => (i < YEAR ? null : d.fed[i] - d.fed[i - YEAR]) },
    jobless: { name: "Unemployment", above: false, level: 4.5, min: 3, max: 8, step: 0.25, unit: "%", y: { min: 2, max: 16, step: 2 }, of: (d, i) => d.jobless[i] },
  };

  const values = (d, key) => d.fed.map((_, i) => SIGNALS[key].of(d, i));
  const rings = (list, level, above) => list.map((v) => v !== null && (above ? v > level : v < level));
  const starts = (d) => d.recession.flatMap((r, i) => (r === 1 && d.recession[i - 1] === 0 ? [i] : []));

  /* What an alarm would have done. A recession is caught when the alarm rang in at least one of the 12 months before it
     began. A quiet month is outside a recession with none starting in the next 12 months, so the last year can't be
     judged yet. */
  function judge(d, on) {
    const begin = starts(d), n = on.length, soon = new Array(n).fill(false);
    begin.forEach((s) => { for (let i = Math.max(0, s - YEAR); i < s; i += 1) soon[i] = true; });
    const quiet = on.map((_, i) => d.recession[i] === 0 && !soon[i] && i < n - YEAR);
    const recessions = begin.map((s) => {
      let first = null;
      for (let i = Math.max(0, s - YEAR); i < s && first === null; i += 1) if (on[i]) first = s - i;
      return { start: s, first };
    });
    const nothing = on.filter((v, i) => v && quiet[i]).length, all = quiet.filter(Boolean).length;
    return { recessions, caught: recessions.filter((r) => r.first !== null).length, soon, quiet, nothing, quietMonths: all, share: nothing / all, now: on[n - 1] };
  }

  /* The level that would have worked best, picked after seeing everything. That is hindsight, not skill. */
  function best(d, key) {
    const s = SIGNALS[key], list = values(d, key);
    let top = null;
    for (let k = 0; k <= Math.round((s.max - s.min) / s.step); k += 1) {
      const level = s.min + k * s.step, j = judge(d, rings(list, level, s.above)), score = j.caught / j.recessions.length - j.share;
      if (!top || score > top.score + 1e-9) top = { level, score, caught: j.caught, share: j.share };
    }
    return top;
  }

  /* How far off a forecast one year ahead is on average, in points. from: index of the first month. */
  function misses(d, from) {
    const n = d.fed.length - YEAR, mean = (f) => { let sum = 0; for (let i = from; i < n; i += 1) sum += Math.abs(f(i)); return sum / (n - from); };
    return {
      jobs: { rule: mean((i) => jobsRule(d.jobless[i], d.fed[i]) - d.jobless[i + YEAR]), same: mean((i) => d.jobless[i] - d.jobless[i + YEAR]) },
      prices: { rule: mean((i) => pricesRule(d.inflation[i], d.fed[i]) - d.inflation[i + YEAR]), same: mean((i) => d.inflation[i] - d.inflation[i + YEAR]), two: mean((i) => 2 - d.inflation[i + YEAR]) },
    };
  }

  const at = (d, month) => { const [y, m] = month.split("-").map(Number), [a, b] = d.first.split("-").map(Number); return (y - a) * 12 + m - b; };
  const label = (d, i, long) => { const [a, b] = d.first.split("-").map(Number), k = a * 12 + b - 1 + i; return `${(long ? ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"])[k % 12]} ${Math.floor(k / 12)}`; };

  return { SIGNALS, YEAR, values, rings, starts, judge, best, misses, at, label };
});
