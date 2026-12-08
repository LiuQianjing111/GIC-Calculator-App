import { AlertCircle, Calculator } from "lucide-react";
import type {
  BankRateEntry,
  CompoundingMode,
  GicTerm,
} from "../types/gic";
import {
  calculateGicEarnings,
  formatCurrency,
  formatRate,
  parseDepositAmount,
} from "../utils/gicMath";

interface EarningsCalculatorProps {
  amountInput: string;
  onAmountChange: (value: string) => void;
  selectedTerm: GicTerm;
  compoundingMode: CompoundingMode;
  onCompoundingChange: (mode: CompoundingMode) => void;
  topBank: BankRateEntry;
  lowestBank: BankRateEntry;
}

const PRESET_AMOUNTS = [
  { label: "$1,000", value: "1000" },
  { label: "$5,000", value: "5000" },
  { label: "$25,000", value: "25000" },
  { label: "$100,000", value: "100000" },
];

export function EarningsCalculator({
  amountInput,
  onAmountChange,
  selectedTerm,
  compoundingMode,
  onCompoundingChange,
  topBank,
  lowestBank,
}: EarningsCalculatorProps) {
  const parsed = parseDepositAmount(amountInput);
  const topRate = topBank.rates[selectedTerm];
  const lowestRate = lowestBank.rates[selectedTerm];

  const topProjection =
    parsed.valid && parsed.amount !== null
      ? calculateGicEarnings(parsed.amount, topRate, selectedTerm, compoundingMode)
      : null;

  const lowestProjection =
    parsed.valid && parsed.amount !== null
      ? calculateGicEarnings(
          parsed.amount,
          lowestRate,
          selectedTerm,
          compoundingMode
        )
      : null;

  const extraEarned =
    topProjection && lowestProjection
      ? topProjection.interest - lowestProjection.interest
      : null;

  return (
    <section
      id="calculator"
      aria-labelledby="calculator-heading"
      className="bg-white border border-[#E4DFD5] rounded-xl p-6 sm:p-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#E4DFD5]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#57534E]">
            <Calculator className="w-4 h-4 text-[#14532D]" aria-hidden="true" />
            <span>Earnings Estimator</span>
          </div>
          <h2
            id="calculator-heading"
            className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            How much will your deposit earn?
          </h2>
        </div>

        <div
          className="inline-flex items-center p-1 bg-[#F3EFE6] rounded-lg self-start sm:self-auto"
          role="group"
          aria-label="Interest calculation method"
        >
          <button
            type="button"
            onClick={() => onCompoundingChange("compound")}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              compoundingMode === "compound"
                ? "bg-white text-[#18181B] shadow-xs"
                : "text-[#57534E] hover:text-[#18181B]"
            }`}
          >
            Compound Annually
          </button>
          <button
            type="button"
            onClick={() => onCompoundingChange("simple")}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              compoundingMode === "simple"
                ? "bg-white text-[#18181B] shadow-xs"
                : "text-[#57534E] hover:text-[#18181B]"
            }`}
          >
            Simple Annual Pay
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Deposit input & quick presets */}
        <div className="lg:col-span-5 space-y-4">
          <div>
            <label
              htmlFor="gic-deposit-input"
              className="block text-sm font-medium text-[#18181B]"
            >
              Deposit amount (CAD)
            </label>
            <div className="mt-2 relative">
              <span
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-mono text-[#57534E]"
                aria-hidden="true"
              >
                $
              </span>
              <input
                id="gic-deposit-input"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => onAmountChange(e.target.value)}
                placeholder="5000"
                aria-invalid={!parsed.valid}
                aria-describedby="gic-amount-help"
                className={`w-full pl-9 pr-4 py-3 text-lg font-mono tabular-nums rounded-lg border bg-[#FBF9F5] text-[#18181B] focus:outline-none focus:ring-2 transition-colors ${
                  parsed.valid
                    ? "border-[#D6CEBE] focus:border-[#14532D] focus:ring-[#14532D]/15"
                    : "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[#B91C1C]/15"
                }`}
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {PRESET_AMOUNTS.map((preset) => {
                const isActive =
                  amountInput.replace(/[,$\s]/g, "") === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onAmountChange(preset.value)}
                    className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? "bg-[#14532D] text-white border-[#14532D]"
                        : "bg-[#FBF9F5] text-[#18181B] border-[#E4DFD5] hover:border-[#14532D]/40"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p id="gic-amount-help" className="text-xs text-[#57534E] leading-relaxed">
            {selectedTerm === 1
              ? "For a 1-year GIC, compound and simple interest give the exact same payout at maturity."
              : compoundingMode === "compound"
                ? `Interest compounds once per year over ${selectedTerm} years until maturity.`
                : `Simple annual interest pays out the same dollar amount each year for ${selectedTerm} years.`}
          </p>
        </div>

        {/* Right: Live readout or plain-language validation message */}
        <div className="lg:col-span-7">
          {!parsed.valid || !topProjection || parsed.amount === null ? (
            <div
              role="status"
              className="p-6 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-3"
            >
              <AlertCircle
                className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#991B1B]">
                  Enter a valid deposit amount
                </p>
                <p className="mt-1 text-sm text-[#7F1D1D] leading-relaxed">
                  {parsed.error}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-[#FBF9F5] border border-[#E4DFD5] space-y-5">
              <p className="text-base sm:text-lg text-[#18181B] leading-relaxed">
                <span className="font-mono font-semibold tabular-nums">
                  {formatCurrency(parsed.amount)}
                </span>{" "}
                at{" "}
                <span className="font-mono font-semibold tabular-nums text-[#14532D]">
                  {formatRate(topRate)}
                </span>{" "}
                ({topBank.shortName}) for{" "}
                <span className="font-semibold">
                  {selectedTerm} {selectedTerm === 1 ? "year" : "years"}
                </span>{" "}
                earns about{" "}
                <span className="font-mono font-semibold tabular-nums text-[#14532D]">
                  {formatCurrency(topProjection.interest)}
                </span>
                .
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E4DFD5]">
                <div className="min-w-0">
                  <p className="text-xs text-[#57534E]">Estimated interest</p>
                  <p className="mt-1 text-xl sm:text-2xl font-mono font-semibold tabular-nums text-[#14532D] break-words">
                    +{formatCurrency(topProjection.interest)}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-[#57534E]">Total at maturity</p>
                  <p className="mt-1 text-xl sm:text-2xl font-mono font-semibold tabular-nums text-[#18181B] break-words">
                    {formatCurrency(topProjection.totalAtMaturity)}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-[#57534E]">
                    Extra vs. lowest Big 6
                  </p>
                  <p className="mt-1 text-xl sm:text-2xl font-mono font-semibold tabular-nums text-[#18181B] break-words">
                    {extraEarned !== null && extraEarned > 0
                      ? `+${formatCurrency(extraEarned)}`
                      : formatCurrency(0)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
