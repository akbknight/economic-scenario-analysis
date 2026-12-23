(async function () {
  "use strict";
  const A = window.Alarm, { lineChart, table, range } = window.GB, $ = (id) => document.getElementById(id);
  const [d, results] = await Promise.all(["data/months.json", "data/results.json"].map(async (u) => (await fetch(u)).json()));
  const n = d.fed.length, begin = A.starts(d), names = d.fed.map((_, i) => A.label(d, i));
  const lists = Object.fromEntries(Object.keys(A.SIGNALS).map((k) => [k, A.values(d, k)]));
  const state = { key: "first", level: A.SIGNALS.first.level };
  const minus = (text) => text.replace("-", "−");
  const show = (key, v) => `${minus(v.toFixed(key === "first" || key === "turned" ? 0 : key === "fed" || key === "jobless" ? 1 : 2))}${A.SIGNALS[key].unit}`;
  const level = (key, v) => `${minus(String(v))}${A.SIGNALS[key].unit}`;

  $("key").innerHTML = Object.entries(A.SIGNALS).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join("");
  const paint = range($("level"), $("level-out"), (v) => level(state.key, v), (v) => { state.level = v; draw(); });

  function pick(key, to = A.SIGNALS[key].level) {
    const s = A.SIGNALS[key];
    state.key = key; state.level = to;
    $("key").value = key;
    Object.assign($("level"), { min: s.min, max: s.max, step: s.step });
    $("level").value = to;
    $("side").textContent = `Ring when it is ${s.above ? "above" : "below"}`;
    paint();
    draw();
  }

  const recessions = begin.map((s) => {
    let e = s; while (d.recession[e + 1] === 1) e += 1;
    return { lo: (y) => d.fed.map((_, i) => (i >= s && i <= e ? y.min : null)), hi: (y) => d.fed.map((_, i) => (i >= s && i <= e ? y.max : null)) };
  });

  function strip(on, j) {
    const box = document.createElement("div"), kinds = on.map((v, i) => (!v || d.recession[i] ? "" : j.soon[i] ? "rang" : j.quiet[i] ? "nothing" : "early"));
    let rects = "", from = 0;
    for (let i = 1; i <= n; i += 1) if (kinds[i] !== kinds[from]) { if (kinds[from]) rects += `<rect class="${kinds[from]}" x="${from - 0.5}" y="0" width="${i - from}" height="1"/>`; from = i; }
    box.className = "strip";
    box.innerHTML = `<svg viewBox="0 0 ${n - 1} 1" preserveAspectRatio="none" aria-hidden="true">${rects}</svg>`;
    return box;
  }

  function draw() {
    const { key } = state, s = A.SIGNALS[key], list = lists[key], on = A.rings(list, state.level, s.above), j = A.judge(d, on);
    $("caught").textContent = `${j.caught} of ${begin.length}`;
    $("nothing").textContent = `${Math.round(j.share * 100)}%`;
    $("now").textContent = j.now ? "Ringing" : "Quiet";
    const unit = s.unit === "%" ? "%" : "";
    lineChart($("chart"), {
      x: names, height: 380, label: `${s.name}, ${names[0]} to ${names[n - 1]}, with the alarm level and ten recessions`,
      y: { ...s.y, fmt: (v) => `${minus(String(v))}${unit}`, every: 2, zero: true },
      bands: recessions.map((r) => ({ lo: r.lo(s.y), hi: r.hi(s.y), color: "color-mix(in srgb, var(--red) 34%, transparent)" })),
      series: [{ name: s.name, values: list, color: "var(--ink)", width: 2 }, { name: "", values: list.map(() => state.level), color: "var(--green)", width: 2, dash: "7 6" }],
      ticks: [1960, 1970, 1980, 1990, 2000, 2010, 2020].map((y) => ({ i: A.at(d, `${y}-01`), label: String(y) })),
      tip: (i) => `<b>${names[i]}</b><br>${list[i] === null ? "No number yet" : show(key, list[i])}${d.recession[i] ? "<br>Recession" : on[i] ? `<br>${j.soon[i] ? "Rang, a recession came" : j.quiet[i] ? "Rang for nothing" : "Rang, too soon to tell"}` : ""}`,
    });
    $("chart").insertBefore(strip(on, j), $("chart").querySelector(".gb-x"));
    $("each-title").textContent = `${s.name}, ring ${s.above ? "above" : "below"} ${level(key, state.level)}`;
    table($("each"), [{ name: "Recession began" }, { name: "Warning" }, { name: "Month before", right: true }], j.recessions.map((r) => [
      A.label(d, r.start, true), r.first === null ? "None" : r.first === A.YEAR ? "A year or more" : r.first === 1 ? "1 month" : `${r.first} months`, show(key, list[r.start - 1])]));
    $("each").querySelectorAll("td").forEach((t) => t.classList.toggle("no", t.textContent === "None"));
  }

  $("key").addEventListener("change", () => pick($("key").value));
  $("best").addEventListener("click", () => pick(state.key, results.alarms[state.key].best.level));
  $("reset").addEventListener("click", () => pick("first"));
  document.querySelectorAll("[data-set]").forEach((b) => b.addEventListener("click", () => {
    pick(b.dataset.set, results.alarms[b.dataset.set].best.level);
    $("try").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }));
  pick("first");

  table($("all"), [{ name: "Watch" }, { name: "Ring" }, { name: "Caught", right: true }, { name: "For nothing", right: true }],
    Object.entries(results.alarms).map(([k, r]) => [r.name, `${A.SIGNALS[k].above ? "above" : "below"} ${level(k, r.best.level).replace(" points", "")}`, `${r.best.caught} of ${begin.length}`, `${Math.round(r.best.share * 100)}%`]));
  const m = results.misses, p = (v) => (v === undefined ? "" : v.toFixed(2));
  table($("misses"), [{ name: "" }, { name: "My rule", right: true }, { name: "Same as today", right: true }, { name: "Always 2%", right: true }], [
    ["Unemployment since 1955", p(m.since1955.jobs.rule), p(m.since1955.jobs.same), ""],
    ["Unemployment since 2000", p(m.since2000.jobs.rule), p(m.since2000.jobs.same), ""],
    ["Inflation since 1955", p(m.since1955.prices.rule), p(m.since1955.prices.same), p(m.since1955.prices.two)],
    ["Inflation since 2000", p(m.since2000.prices.rule), p(m.since2000.prices.same), p(m.since2000.prices.two)],
  ]);
})();
