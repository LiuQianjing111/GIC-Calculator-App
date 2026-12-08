import { Scale, X } from "lucide-react";
import { GIC_TERMS } from "../data/gicRates";
import type {
  BankRateEntry,
  CompoundingMode,
  GicTerm,
} from "../types/gic";
import {
  calculateGicEarnings,
  formatCheckedDate,
  formatCurrency,
  formatRate,
  parseDepositAmount,
} from "../utils/gicMath";

interface BankComparisonPanelProps {
  allBanks: BankRateEntry[];
  comparedBankIds: string[];
  onToggleCompare: (bankId: string) => void;
  amountInput: string;
  compoundingMode: CompoundingMode;
  selectedTerm: GicTerm;
}

export function BankComparisonPanel({
  allBanks,
  comparedBankIds,
  onToggleCompare,
  amountInput,
  compoundingMode,
  selectedTerm,
}: BankComparisonPanelProps) {
  const selectedBanks = comparedBankIds
    .map((id) => allBanks.find((b) => b.id === id))
    .filter((b): b is BankRateEntry => Boolean(b));

  const parsedAmount = parseDepositAmount(amountInput);

  return (
    <section
      id="comparison"
      aria-labelledby="comparison-heading"
      className="bg-white border border-[#E4DFD5] rounded-xl p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E4DFD5]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#57534E]">
            <Scale className="w-4 h-4 text-[#14532D]" aria-hidden="true" />
            <span>Side-by-Side Comparison · Pick up to 3 banks</span>
          </div>
          <h2
            id="comparison-heading"
            className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Compare terms &amp; total payout
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {allBanks.map((bank) => {
            const active = comparedBankIds.includes(bank.id);
            return (
              <button
                key={bank.id}
                type="button"
                onClick={() => onToggleCompare(bank.id)}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#18181B] text-white border-[#18181B]"
                    : "bg-[#FBF9F5] text-[#57534E] border-[#E4DFD5] hover:text-[#18181B]"
                }`}
              >
                {bank.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {selectedBanks.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#18181B]">
            No banks selected for comparison yet.
          </p>
          <p className="text-xs text-[#57534E]">
            Choose up to three banks above or click Compare on any row in the rate table.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full min-w-[540px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4DFD5] text-xs text-[#57534E]">
                <th className="py-3 pr-4 font-semibold">Term</th>
                {selectedBanks.map((bank) => (
                  <th key={bank.id} className="py-3 px-4 font-semibold">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="block text-sm font-semibold text-[#18181B]">
                          {bank.shortName}
                        </span>
                        <span className="block text-[11px] font-mono font-normal text-[#57534E]">
                          {formatCheckedDate(bank.checkedDate)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleCompare(bank.id)}
                        aria-label={`Remove ${bank.name} from comparison`}
                        className="p-1 text-[#57534E] hover:text-[#18181B] rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DFD5]">
              {GIC_TERMS.map((term) => {
                const rowMax = Math.max(
                  ...selectedBanks.map((b) => b.rates[term])
                );
                const isSelectedTerm = term === selectedTerm;

                return (
                  <tr
                    key={term}
                    className={isSelectedTerm ? "bg-[#FBF9F5]" : ""}
                  >
                    <td className="py-3.5 pr-4 align-top">
                      <span
                        className={`text-sm font-semibold ${
                          isSelectedTerm ? "text-[#14532D]" : "text-[#18181B]"
                        }`}
                      >
                        {term} {term === 1 ? "Year" : "Years"}
                      </span>
                      {isSelectedTerm && (
                        <span className="block text-[11px] text-[#14532D]">
                          Selected term
                        </span>
                      )}
                    </td>
                    {selectedBanks.map((bank) => {
                      const rate = bank.rates[term];
                      const isRowLeader = Math.abs(rate - rowMax) < 0.0001;
                      const earnings =
                        parsedAmount.valid && parsedAmount.amount !== null
                          ? calculateGicEarnings(
                              parsedAmount.amount,
                              rate,
                              term,
                              compoundingMode
                            )
                          : null;

                      return (
                        <td key={bank.id} className="py-3.5 px-4 align-top">
                          <div className="flex items-baseline gap-2">
                            <span
                              className={`font-mono text-base font-semibold tabular-nums ${
                                isRowLeader
                                  ? "text-[#14532D]"
                                  : "text-[#18181B]"
                              }`}
                            >
                              {formatRate(rate)}
                            </span>
                            {isRowLeader && selectedBanks.length > 1 && (
                              <span className="text-[11px] font-medium text-[#14532D]">
                                Best
                              </span>
                            )}
                          </div>
                          {earnings && (
                            <span className="mt-0.5 block text-xs font-mono tabular-nums text-[#57534E]">
                              +{formatCurrency(earnings.interest)}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
