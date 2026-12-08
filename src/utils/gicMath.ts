import type {
  BankRateEntry,
  CompoundingMode,
  GicTerm,
  ParsedAmountResult,
} from "../types/gic";

const MAX_SAFE_AMOUNT = 1_000_000_000_000; // $1 trillion cap

export function parseDepositAmount(rawInput: string): ParsedAmountResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      amount: null,
      error: "Type an amount to see what you could earn (for example, 5000).",
    };
  }

  // Allow optional leading $, commas, spaces, and one decimal point, but reject letters or invalid chars
  const cleaned = trimmed.replace(/^\$/, "").replace(/[\s,]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    if (/[a-zA-Z]/.test(trimmed)) {
      return {
        valid: false,
        amount: null,
        error:
          "Please enter numbers only—letters cannot be used to calculate GIC earnings.",
      };
    }
    if (cleaned.startsWith("-")) {
      return {
        valid: false,
        amount: null,
        error: "Please enter a positive dollar amount greater than $0.",
      };
    }
    return {
      valid: false,
      amount: null,
      error:
        "Please enter a valid dollar amount (for example, 5000 or 12500.50).",
    };
  }

  const numeric = Number(cleaned);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return {
      valid: false,
      amount: null,
      error: "Please enter an amount greater than $0.",
    };
  }

  if (numeric > MAX_SAFE_AMOUNT) {
    return {
      valid: false,
      amount: null,
      error:
        "That amount is too large to calculate cleanly. Please enter up to $1,000,000,000,000.",
    };
  }

  return {
    valid: true,
    amount: numeric,
    error: null,
  };
}

export function calculateGicEarnings(
  principal: number,
  annualRatePercent: number,
  years: GicTerm,
  mode: CompoundingMode
): { interest: number; totalAtMaturity: number } {
  const r = annualRatePercent / 100;
  if (mode === "simple" || years === 1) {
    const interest = principal * r * years;
    return {
      interest,
      totalAtMaturity: principal + interest,
    };
  }
  const totalAtMaturity = principal * Math.pow(1 + r, years);
  return {
    interest: totalAtMaturity - principal,
    totalAtMaturity,
  };
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatRate(rate: number): string {
  return `${rate.toFixed(2)}%`;
}

export function formatCheckedDate(isoDate: string): string {
  if (!isoDate) return "Unknown date";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dateObj = new Date(year, month, day);
  return new Intl.DateTimeFormat("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(dateObj);
}

export function sortBanksByTerm(
  banks: BankRateEntry[],
  term: GicTerm
): BankRateEntry[] {
  return [...banks].sort((a, b) => {
    const diff = b.rates[term] - a.rates[term];
    if (Math.abs(diff) > 0.0001) return diff;
    return a.name.localeCompare(b.name);
  });
}
