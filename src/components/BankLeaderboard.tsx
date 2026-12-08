import { useState } from "react";
import { Award, Check, Pencil, Scale, X } from "lucide-react";
import { GIC_TERMS } from "../data/gicRates";
import type {
  BankRateEntry,
  CompoundingMode,
  GicTerm,
  TermRates,
} from "../types/gic";
import {
  calculateGicEarnings,
  formatCheckedDate,
  formatCurrency,
  formatRate,
  parseDepositAmount,
} from "../utils/gicMath";

interface BankLeaderboardProps {
  sortedBanks: BankRateEntry[];
  selectedTerm: GicTerm;
  onSelectTerm: (term: GicTerm) => void;
  amountInput: string;
  compoundingMode: CompoundingMode;
  comparedBankIds: string[];
  onToggleCompare: (bankId: string) => void;
  onSaveEdit: (bankId: string, rates: TermRates, checkedDate: string) => void;
}

export function BankLeaderboard({
  sortedBanks,
  selectedTerm,
  onSelectTerm,
  amountInput,
  compoundingMode,
  comparedBankIds,
  onToggleCompare,
  onSaveEdit,
}: BankLeaderboardProps) {
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [draftRates, setDraftRates] = useState<Record<GicTerm, string>>({
    1: "",
    2: "",
    3: "",
    4: "",
    5: "",
  });
  const [draftDate, setDraftDate] = useState<string>("");
  const [editError, setEditError] = useState<string | null>(null);

  const highestRate = sortedBanks[0]?.rates[selectedTerm] ?? 0;
  const parsedAmount = parseDepositAmount(amountInput);

  function startEditing(bank: BankRateEntry) {
    setEditingBankId(bank.id);
    setDraftRates({
      1: bank.rates[1].toFixed(2),
      2: bank.rates[2].toFixed(2),
      3: bank.rates[3].toFixed(2),
      4: bank.rates[4].toFixed(2),
      5: bank.rates[5].toFixed(2),
    });
    setDraftDate(bank.checkedDate);
    setEditError(null);
  }

  function cancelEditing() {
    setEditingBankId(null);
    setEditError(null);
  }

  function commitEdit(bankId: string) {
    const parsedRates = {} as TermRates;
    for (const term of GIC_TERMS) {
      const val = Number(draftRates[term].trim());
      if (!Number.isFinite(val) || val < 0 || val > 25) {
        setEditError(
          `Please enter a valid percentage between 0% and 25% for the ${term}-year term.`
        );
        return;
      }
      parsedRates[term] = Math.round(val * 100) / 100;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(draftDate)) {
      setEditError("Please choose a valid checked date.");
      return;
    }

    onSaveEdit(bankId, parsedRates, draftDate);
    setEditingBankId(null);
    setEditError(null);
  }

  return (
    <section id="rates" aria-labelledby="rates-heading" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#57534E]">
            Non-Cashable Fixed-Term GICs · Ranked Highest to Lowest
          </p>
          <h2
            id="rates-heading"
            className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Canada&apos;s Big 6 Banks — {selectedTerm}-Year Rates
          </h2>
        </div>

        {/* Interactive Term Filter Controls */}
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE6] border border-[#E4DFD5] rounded-lg self-start"
          role="tablist"
          aria-label="GIC term length"
        >
          {GIC_TERMS.map((term) => {
            const active = selectedTerm === term;
            return (
              <button
                key={term}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectTerm(term)}
                className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#14532D] text-white"
                    : "text-[#57534E] hover:text-[#18181B] hover:bg-white/60"
                }`}
              >
                {term} {term === 1 ? "Year" : "Years"}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop & Tablet Editorial Ledger Table */}
      <div className="hidden md:block bg-white border border-[#E4DFD5] rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E4DFD5] bg-[#FBF9F5] text-xs font-semibold text-[#57534E]">
              <th className="py-3.5 pl-6 pr-3">Rank</th>
              <th className="py-3.5 px-3">Bank</th>
              <th className="py-3.5 px-3 text-right">
                {selectedTerm}-Year Rate
              </th>
              <th className="py-3.5 px-3 text-right">
                {parsedAmount.valid && parsedAmount.amount !== null
                  ? `Est. Earnings (${formatCurrency(parsedAmount.amount)})`
                  : "All Terms (1Y–5Y)"}
              </th>
              <th className="py-3.5 px-3">Date Checked</th>
              <th className="py-3.5 pl-3 pr-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4DFD5]">
            {sortedBanks.map((bank, index) => {
              const rate = bank.rates[selectedTerm];
              const isTop = Math.abs(rate - highestRate) < 0.0001;
              const isEditing = editingBankId === bank.id;
              const isCompared = comparedBankIds.includes(bank.id);
              const projection =
                parsedAmount.valid && parsedAmount.amount !== null
                  ? calculateGicEarnings(
                      parsedAmount.amount,
                      rate,
                      selectedTerm,
                      compoundingMode
                    )
                  : null;

              return (
                <tr
                  key={bank.id}
                  className={`transition-colors ${
                    isTop ? "bg-[#F0F7F2]" : "hover:bg-[#FBF9F5]"
                  }`}
                >
                  <td className="py-4 pl-6 pr-3 align-top font-mono text-sm tabular-nums text-[#57534E]">
                    #{index + 1}
                  </td>

                  <td className="py-4 px-3 align-top">
                    <div className="flex flex-col">
                      <span className="text-base font-semibold text-[#18181B]">
                        {bank.name}
                      </span>
                      {isTop ? (
                        <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D]">
                          <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Highest {selectedTerm}-Year Rate</span>
                        </span>
                      ) : (
                        <span className="mt-1 text-xs font-mono tabular-nums text-[#57534E]">
                          1Y {formatRate(bank.rates[1])} · 3Y{" "}
                          {formatRate(bank.rates[3])} · 5Y{" "}
                          {formatRate(bank.rates[5])}
                        </span>
                      )}

                      {isEditing && (
                        <div className="mt-4 p-4 bg-white border border-[#E4DFD5] rounded-lg space-y-3">
                          <p className="text-xs font-semibold text-[#18181B]">
                            Edit rates for {bank.shortName}
                          </p>
                          <div className="grid grid-cols-5 gap-2">
                            {GIC_TERMS.map((term) => (
                              <label key={term} className="block">
                                <span className="block text-[11px] font-medium text-[#57534E]">
                                  {term}Y (%)
                                </span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  max="25"
                                  value={draftRates[term]}
                                  onChange={(e) =>
                                    setDraftRates((prev) => ({
                                      ...prev,
                                      [term]: e.target.value,
                                    }))
                                  }
                                  className="mt-1 w-full px-2 py-1.5 text-xs font-mono tabular-nums rounded border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus:border-[#14532D]"
                                />
                              </label>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-end justify-between gap-3">
                            <label className="block">
                              <span className="block text-[11px] font-medium text-[#57534E]">
                                Date checked
                              </span>
                              <input
                                type="date"
                                value={draftDate}
                                onChange={(e) => setDraftDate(e.target.value)}
                                className="mt-1 px-2.5 py-1.5 text-xs font-mono rounded border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus:border-[#14532D]"
                              />
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={cancelEditing}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#57534E] bg-[#F3EFE6] rounded-md hover:text-[#18181B] cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Cancel</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => commitEdit(bank.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#14532D] rounded-md hover:bg-[#114224] cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Save</span>
                              </button>
                            </div>
                          </div>
                          {editError && (
                            <p className="text-xs font-medium text-[#B91C1C]">
                              {editError}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </td>

                  <td className="py-4 px-3 align-top text-right">
                    <span
                      className={`font-mono text-xl font-semibold tabular-nums ${
                        isTop ? "text-[#14532D]" : "text-[#18181B]"
                      }`}
                    >
                      {formatRate(rate)}
                    </span>
                  </td>

                  <td className="py-4 px-3 align-top text-right">
                    {projection ? (
                      <div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#18181B]">
                          +{formatCurrency(projection.interest)}
                        </span>
                        <span className="block text-xs font-mono tabular-nums text-[#57534E]">
                          Total {formatCurrency(projection.totalAtMaturity)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs font-mono tabular-nums text-[#57534E]">
                        {formatRate(bank.rates[1])} – {formatRate(bank.rates[5])}
                      </span>
                    )}
                  </td>

                  <td className="py-4 px-3 align-top text-xs font-mono tabular-nums text-[#57534E] whitespace-nowrap">
                    {formatCheckedDate(bank.checkedDate)}
                  </td>

                  <td className="py-4 pl-3 pr-6 align-top text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleCompare(bank.id)}
                        aria-pressed={isCompared}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isCompared
                            ? "bg-[#18181B] text-white border-[#18181B]"
                            : "bg-white text-[#18181B] border-[#E4DFD5] hover:border-[#18181B]/40"
                        }`}
                      >
                        <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isCompared ? "Comparing" : "Compare"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          isEditing ? cancelEditing() : startEditing(bank)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#E4DFD5] bg-white text-[#18181B] hover:border-[#14532D]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Phone Card Layout */}
      <div className="md:hidden space-y-3">
        {sortedBanks.map((bank, index) => {
          const rate = bank.rates[selectedTerm];
          const isTop = Math.abs(rate - highestRate) < 0.0001;
          const isEditing = editingBankId === bank.id;
          const isCompared = comparedBankIds.includes(bank.id);
          const projection =
            parsedAmount.valid && parsedAmount.amount !== null
              ? calculateGicEarnings(
                  parsedAmount.amount,
                  rate,
                  selectedTerm,
                  compoundingMode
                )
              : null;

          return (
            <article
              key={bank.id}
              className={`rounded-xl border p-4 space-y-3 ${
                isTop
                  ? "bg-[#F0F7F2] border-[#14532D]/35"
                  : "bg-white border-[#E4DFD5]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#57534E]">
                    <span className="font-mono tabular-nums">#{index + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Checked {formatCheckedDate(bank.checkedDate)}
                    </span>
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-[#18181B]">
                    {bank.name}
                  </h3>
                  {isTop && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#14532D]">
                      <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Highest {selectedTerm}-Year Rate</span>
                    </p>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`font-mono text-2xl font-semibold tabular-nums ${
                      isTop ? "text-[#14532D]" : "text-[#18181B]"
                    }`}
                  >
                    {formatRate(rate)}
                  </span>
                  <span className="block text-[11px] text-[#57534E]">
                    {selectedTerm}Y rate
                  </span>
                </div>
              </div>

              {projection && (
                <div className="pt-2 border-t border-[#E4DFD5] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#57534E]">Estimated earnings</span>
                  <span className="font-mono font-semibold tabular-nums text-[#18181B]">
                    +{formatCurrency(projection.interest)}
                  </span>
                </div>
              )}

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleCompare(bank.id)}
                  aria-pressed={isCompared}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    isCompared
                      ? "bg-[#18181B] text-white border-[#18181B]"
                      : "bg-white text-[#18181B] border-[#E4DFD5]"
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isCompared ? "Comparing" : "Compare"}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    isEditing ? cancelEditing() : startEditing(bank)
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border border-[#E4DFD5] bg-white text-[#18181B] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEditing ? "Close" : "Edit Rates"}</span>
                </button>
              </div>

              {isEditing && (
                <div className="pt-3 border-t border-[#E4DFD5] space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {GIC_TERMS.map((term) => (
                      <label key={term} className="block">
                        <span className="block text-[11px] font-medium text-[#57534E]">
                          {term}Y (%)
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="25"
                          value={draftRates[term]}
                          onChange={(e) =>
                            setDraftRates((prev) => ({
                              ...prev,
                              [term]: e.target.value,
                            }))
                          }
                          className="mt-1 w-full px-2.5 py-2 text-sm font-mono tabular-nums rounded border border-[#D6CEBE] bg-white"
                        />
                      </label>
                    ))}
                  </div>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#57534E]">
                      Date checked
                    </span>
                    <input
                      type="date"
                      value={draftDate}
                      onChange={(e) => setDraftDate(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm font-mono rounded border border-[#D6CEBE] bg-white"
                    />
                  </label>
                  {editError && (
                    <p className="text-xs font-medium text-[#B91C1C]">
                      {editError}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelEditing}
                      className="flex-1 min-h-[44px] text-xs font-medium text-[#57534E] bg-[#F3EFE6] rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => commitEdit(bank.id)}
                      className="flex-1 min-h-[44px] text-xs font-semibold text-white bg-[#14532D] rounded-lg cursor-pointer"
                    >
                      Save Rates
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
