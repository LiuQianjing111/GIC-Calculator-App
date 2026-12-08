import type { BankRateEntry, GicTerm, RateHistorySnapshot } from "../types/gic";

export const GIC_TERMS: GicTerm[] = [1, 2, 3, 4, 5];

export const BASELINE_DATE = "2026-12-07";

export const DEFAULT_BANKS: BankRateEntry[] = [
  {
    id: "national-bank",
    name: "National Bank of Canada",
    shortName: "National Bank",
    accentColor: "#14532D",
    checkedDate: BASELINE_DATE,
    rates: {
      1: 3.15,
      2: 3.55,
      3: 3.75,
      4: 3.85,
      5: 4.0,
    },
  },
  {
    id: "cibc",
    name: "CIBC",
    shortName: "CIBC",
    accentColor: "#9A3412",
    checkedDate: BASELINE_DATE,
    rates: {
      1: 3.0,
      2: 3.2,
      3: 3.3,
      4: 3.4,
      5: 3.6,
    },
  },
  {
    id: "bmo",
    name: "BMO",
    shortName: "BMO",
    accentColor: "#1E3A8A",
    checkedDate: BASELINE_DATE,
    rates: {
      1: 3.0,
      2: 3.2,
      3: 3.3,
      4: 3.35,
      5: 3.55,
    },
  },
  {
    id: "td",
    name: "TD",
    shortName: "TD",
    accentColor: "#15803D",
    checkedDate: BASELINE_DATE,
    rates: {
      1: 3.0,
      2: 3.2,
      3: 3.3,
      4: 3.35,
      5: 3.55,
    },
  },
  {
    id: "rbc",
    name: "RBC",
    shortName: "RBC",
    accentColor: "#57534E",
    checkedDate: BASELINE_DATE,
    rates: {
      1: 2.45,
      2: 2.55,
      3: 2.55,
      4: 2.7,
      5: 2.75,
    },
  },
  {
    id: "scotiabank",
    name: "Scotiabank",
    shortName: "Scotiabank",
    accentColor: "#B45309",
    checkedDate: BASELINE_DATE,
    rates: {
      1: 2.45,
      2: 2.5,
      3: 2.6,
      4: 2.7,
      5: 2.75,
    },
  },
];

export const DEFAULT_HISTORY_SNAPSHOTS: RateHistorySnapshot[] = DEFAULT_BANKS.map(
  (bank) => ({
    id: `baseline-${bank.id}`,
    bankId: bank.id,
    bankName: bank.name,
    checkedDate: bank.checkedDate,
    recordedAt: "2026-12-07T12:00:00.000Z",
    source: "baseline",
    rates: { ...bank.rates },
  })
);
