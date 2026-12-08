import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_BANKS,
  DEFAULT_HISTORY_SNAPSHOTS,
} from "../data/gicRates";
import type {
  BankRateEntry,
  RateHistorySnapshot,
  TermRates,
} from "../types/gic";

const BANKS_STORAGE_KEY = "perfect_investment_banks_v1";
const HISTORY_STORAGE_KEY = "perfect_investment_history_v1";
const COMPARE_STORAGE_KEY = "perfect_investment_compare_v1";

function isValidTermRates(obj: unknown): obj is TermRates {
  if (!obj || typeof obj !== "object") return false;
  const r = obj as Record<string, unknown>;
  return [1, 2, 3, 4, 5].every(
    (term) => typeof r[String(term)] === "number" && Number.isFinite(r[String(term)])
  );
}

function loadBanks(): BankRateEntry[] {
  try {
    const raw = localStorage.getItem(BANKS_STORAGE_KEY);
    if (!raw) return DEFAULT_BANKS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length !== DEFAULT_BANKS.length) {
      return DEFAULT_BANKS;
    }
    const valid = parsed.every(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.checkedDate === "string" &&
        isValidTermRates(item.rates)
    );
    return valid ? parsed : DEFAULT_BANKS;
  } catch {
    return DEFAULT_BANKS;
  }
}

function loadHistory(): RateHistorySnapshot[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return DEFAULT_HISTORY_SNAPSHOTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_HISTORY_SNAPSHOTS;
    }
    return parsed;
  } catch {
    return DEFAULT_HISTORY_SNAPSHOTS;
  }
}

function loadCompareIds(): string[] {
  try {
    const raw = localStorage.getItem(COMPARE_STORAGE_KEY);
    if (!raw) return ["national-bank", "cibc", "rbc"];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ["national-bank", "cibc", "rbc"];
    return parsed.filter((id) => typeof id === "string").slice(0, 3);
  } catch {
    return ["national-bank", "cibc", "rbc"];
  }
}

export function useGicStore() {
  const [banks, setBanks] = useState<BankRateEntry[]>(loadBanks);
  const [history, setHistory] = useState<RateHistorySnapshot[]>(loadHistory);
  const [comparedBankIds, setComparedBankIds] =
    useState<string[]>(loadCompareIds);

  useEffect(() => {
    try {
      localStorage.setItem(BANKS_STORAGE_KEY, JSON.stringify(banks));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [banks]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(comparedBankIds));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [comparedBankIds]);

  const updateBankRates = useCallback(
    (
      bankId: string,
      newRates: TermRates,
      checkedDate: string,
      source: "manual" | "ai"
    ) => {
      setBanks((prev) =>
        prev.map((bank) =>
          bank.id === bankId
            ? {
                ...bank,
                rates: { ...newRates },
                checkedDate,
              }
            : bank
        )
      );

      const targetBank = banks.find((b) => b.id === bankId);
      if (targetBank) {
        const snapshot: RateHistorySnapshot = {
          id: `${source}-${bankId}-${Date.now()}`,
          bankId,
          bankName: targetBank.name,
          checkedDate,
          recordedAt: new Date().toISOString(),
          source,
          rates: { ...newRates },
        };
        setHistory((prev) => [...prev, snapshot]);
      }
    },
    [banks]
  );

  const batchUpdateBankRates = useCallback(
    (
      updates: Array<{ bankId: string; rates: TermRates; checkedDate: string }>,
      source: "manual" | "ai"
    ) => {
      if (updates.length === 0) return;

      const updateMap = new Map(updates.map((u) => [u.bankId, u]));
      setBanks((prev) =>
        prev.map((bank) => {
          const match = updateMap.get(bank.id);
          return match
            ? {
                ...bank,
                rates: { ...match.rates },
                checkedDate: match.checkedDate,
              }
            : bank;
        })
      );

      const nowIso = new Date().toISOString();
      const newSnapshots: RateHistorySnapshot[] = [];
      for (const u of updates) {
        const targetBank = banks.find((b) => b.id === u.bankId);
        if (targetBank) {
          newSnapshots.push({
            id: `${source}-${u.bankId}-${Date.now()}-${newSnapshots.length}`,
            bankId: u.bankId,
            bankName: targetBank.name,
            checkedDate: u.checkedDate,
            recordedAt: nowIso,
            source,
            rates: { ...u.rates },
          });
        }
      }
      if (newSnapshots.length > 0) {
        setHistory((prev) => [...prev, ...newSnapshots]);
      }
    },
    [banks]
  );

  const toggleCompareBank = useCallback((bankId: string) => {
    setComparedBankIds((prev) => {
      if (prev.includes(bankId)) {
        return prev.filter((id) => id !== bankId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), bankId];
      }
      return [...prev, bankId];
    });
  }, []);

  const resetToDefaults = useCallback(() => {
    setBanks(DEFAULT_BANKS);
    setHistory(DEFAULT_HISTORY_SNAPSHOTS);
    setComparedBankIds(["national-bank", "cibc", "rbc"]);
    try {
      localStorage.removeItem(BANKS_STORAGE_KEY);
      localStorage.removeItem(HISTORY_STORAGE_KEY);
      localStorage.removeItem(COMPARE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const hasCustomEdits =
    JSON.stringify(banks) !== JSON.stringify(DEFAULT_BANKS) ||
    history.length > DEFAULT_HISTORY_SNAPSHOTS.length;

  return {
    banks,
    history,
    comparedBankIds,
    hasCustomEdits,
    updateBankRates,
    batchUpdateBankRates,
    toggleCompareBank,
    resetToDefaults,
  };
}
