"""Downloads the six monthly series from FRED and writes data/months.json.  python scripts/get_data.py"""
import csv, io, json, sys, urllib.request
from datetime import date
from pathlib import Path

SERIES = {"fed": "FEDFUNDS", "jobless": "UNRATE", "prices": "CPIAUCSL", "long": "GS10", "short": "TB3MS", "recession": "USREC"}
FIRST = date(1954, 7, 1)  # the Fed's rate starts here
OUT = Path(__file__).resolve().parent.parent / "data" / "months.json"


def read(name):
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else None  # a folder with fred_NAME.csv files, to work offline
    if folder:
        text = (folder / f"fred_{name}.csv").read_text()
    else:
        with urllib.request.urlopen(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={name}", timeout=60) as r:
            text = r.read().decode()
    rows = list(csv.reader(io.StringIO(text)))[1:]
    return {date.fromisoformat(d): float(v) if v not in ("", ".") else None for d, v in rows}


def fill(values):
    """A single missing month gets the average of its neighbors. October 2025 was never published."""
    keys = sorted(values)
    for a, b, c in zip(keys, keys[1:], keys[2:]):
        if values[b] is None and values[a] is not None and values[c] is not None:
            values[b] = (values[a] + values[c]) / 2
    return values


def month_before(d, n):
    k = d.year * 12 + d.month - 1 - n
    return date(k // 12, k % 12 + 1, 1)


raw = {k: fill(read(name)) for k, name in SERIES.items()}
last = min(max(d for d, v in s.items() if v is not None) for s in raw.values())
months = [d for d in sorted(raw["fed"]) if FIRST <= d <= last]
out = {
    "first": f"{FIRST:%Y-%m}", "last": f"{last:%Y-%m}",
    "fed": [raw["fed"][d] for d in months],
    "jobless": [round(raw["jobless"][d], 2) for d in months],
    "inflation": [round(100 * (raw["prices"][d] / raw["prices"][month_before(d, 12)] - 1), 2) for d in months],
    "long": [raw["long"][d] for d in months],
    "short": [raw["short"][d] for d in months],
    "recession": [int(raw["recession"][d]) for d in months],
}
assert all(v is not None for k, s in out.items() if isinstance(s, list) for v in s), "a month is missing"
OUT.write_text(json.dumps(out, separators=(",", ":")) + "\n")
print(f"{len(months)} months, {out['first']} to {out['last']}, {OUT.stat().st_size / 1024:.0f} KB")
