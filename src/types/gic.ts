export type GicTerm = 1 | 2 | 3 | 4 | 5;

export type TermRates = Record<GicTerm, number>;

export interface BankRateEntry {
  id: string;
  name: string;
  shortName: string;
  accentColor: string;
  rates: TermRates;
  checkedDate: string; // YYYY-MM-DD
}

export interface RateHistorySnapshot {
  id: string;
  bankId: string;
  bankName: string;
  checkedDate: string;
  recordedAt: string; // ISO timestamp
  source: "baseline" | "manual" | "ai";
  rates: TermRates;
}

export type CompoundingMode = "compound" | "simple";

export interface ParsedAmountResult {
  valid: boolean;
  amount: number | null;
  error: string | null;
}

export interface ExtractedBankUpdate {
  bankId: string;
  detectedBankName: string;
  checkedDate: string;
  rates: Record<GicTerm, number | null>;
}

export interface ExtractedRatesResponse {
  disabled?: boolean;
  foundGicRates: boolean;
  summaryNote: string;
  updates: ExtractedBankUpdate[];
}
