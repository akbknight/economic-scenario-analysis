# Set your own recession alarm

72 years of real monthly numbers, ten recessions, and an alarm you set yourself. See it at https://akbknight.github.io/economic-scenario-analysis/

The first version of this project had a formula for the chance of a recession. I had never checked it against history. When I did, it said 0% the month before the recessions of 1980 and 1981, because it had the Fed's interest rate the wrong way round.

## What I found

- My first formula rang before 4 of 10 recessions and for nothing in 70% of the quiet months. With the sign turned round it is 7 of 10 and 37%.
- The gap between the 10-year and the 3-month rate rang before all ten when set to 0.25 points, and for nothing in 11% of the quiet months. More than half of those are from November 2022 on, and no recession has been called since.
- For unemployment and inflation a year ahead, "same as today" beats both of my rules since 1955.

## Run it

```
npm test                      # Node 20 or newer, nothing to install
python scripts/get_data.py    # downloads the newest months from FRED
npm run compare               # judges every alarm again, writes data/results.json
npm start                     # opens the page on your computer
```

## Files

| File | What it does |
| --- | --- |
| `src/alarm.js` | The signals, the alarm, and how it is judged |
| `src/page.js`, `index.html` | The page |
| `scripts/get_data.py` | Downloads the six series, plain Python |
| `scripts/compare.js` | Finds the best level for each signal |
| `data/months.json` | July 1954 to November 2026, one number a month per series |
| `tests/alarm.test.js` | The data, the judging, and the numbers in the page's text |
| `assets/` | Styles and charts shared with my other project pages |

## Data

From [FRED](https://fred.stlouisfed.org/), the St. Louis Fed: FEDFUNDS, UNRATE, CPIAUCSL, GS10, TB3MS and USREC (recession months named by the National Bureau of Economic Research). Unemployment and prices were never published for October 2025. That month is the average of the months around it.

## Limits

Ten recessions are very few, and a level picked after seeing all ten looks better than it will do next time. These are today's corrected numbers, not the ones people saw back then. A recession is named many months after it began, so the last twelve months aren't judged. None of this is a reason to move money.
