# Perfect Investment: the plan

## What it does

Perfect Investment shows the 1-year GIC rate at Canada's Big 6 banks, with the
date each was checked, and highlights the highest.

**For:** people with savings looking for the best GIC rate.

## The key feature

The six banks sorted from highest rate to lowest, with the top one highlighted.

Rates found online on Dec 7, 2026:

| Bank | 1 year | 2 years | 3 years | 4 years | 5 years |
| --- | --- | --- | --- | --- | --- |
| BMO | 3.00% | 3.20% | 3.30% | 3.35% | 3.55% |
| CIBC | 3.00% | 3.20% | 3.30% | 3.40% | 3.60% |
| National Bank of Canada | 3.15% | 3.55% | 3.75% | 3.85% | 4.00% |
| RBC | 2.45% | 2.55% | 2.55% | 2.70% | 2.75% |
| Scotiabank | 2.45% | 2.50% | 2.60% | 2.70% | 2.75% |
| TD | 3.00% | 3.20% | 3.30% | 3.35% | 3.55% |

## Later features

1. A calculator: "$5,000 at 4% for a year earns about $200". (built)
2. Other terms, like 2 or 5 years. (built: 1 to 5 years)
3. Updating rates yourself. (built: an Edit button on each bank)

## The AI part (built)

Paste a bank's rate page, and the AI picks out its rates for 1 to 5 years and the date.
Nothing is saved until you press "Save these rates".
What is pasted goes to Google, and the answer can be wrong.

## Steps for the key feature

1. Make one page with the app's name at the top.
2. Fill it with the six rates above, each with the date it was checked.
3. Sort the banks from highest rate to lowest.
4. Highlight the top bank, so the best rate stands out at a glance.
5. Make it look clean and fit a phone screen.
6. Put it on Google and check it opens there.

## What we found

- Editing a bank's rates: you tried it and it works.
- An amount with letters or an empty amount box shows a plain message instead of numbers.
- AI part: a made-up BMO page was read correctly (it skipped the cashable rate). A grocery list got "no GIC rates found". Tried by Claude, not by you yet.

## Still broken

- None that we know of. Not tested yet: very large amounts typed by hand, the page on a phone, a real bank page pasted into the AI part, and tricking the AI part.
