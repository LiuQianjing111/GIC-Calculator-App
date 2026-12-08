import { useMemo, useRef, useState } from "react";
import { Award, CheckCircle2, FileText, RotateCcw } from "lucide-react";
import { AiAssistantSection } from "./components/AiAssistantSection";
import { BankComparisonPanel } from "./components/BankComparisonPanel";
import { BankLeaderboard } from "./components/BankLeaderboard";
import { EarningsCalculator } from "./components/EarningsCalculator";
import { RateHistoryCharts } from "./components/RateHistoryCharts";
import { useGicStore } from "./hooks/useGicStore";
import type { CompoundingMode, GicTerm, TermRates } from "./types/gic";
import {
  formatCheckedDate,
  formatRate,
  sortBanksByTerm,
} from "./utils/gicMath";

export default function App() {
  const {
    banks,
    history,
    comparedBankIds,
    hasCustomEdits,
    updateBankRates,
    batchUpdateBankRates,
    toggleCompareBank,
    resetToDefaults,
  } = useGicStore();

  const [selectedTerm, setSelectedTerm] = useState<GicTerm>(1);
  const [amountInput, setAmountInput] = useState<string>("5000");
  const [compoundingMode, setCompoundingMode] =
    useState<CompoundingMode>("compound");
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const pasteInputRef = useRef<HTMLTextAreaElement | null>(null);

  const sortedBanks = useMemo(
    () => sortBanksByTerm(banks, selectedTerm),
    [banks, selectedTerm]
  );

  const topBank = sortedBanks[0];
  const lowestBank = sortedBanks[sortedBanks.length - 1];
  const spreadPercent =
    topBank.rates[selectedTerm] - lowestBank.rates[selectedTerm];

  function showNotice(msg: string) {
    setFeedbackNotice(msg);
    window.setTimeout(() => {
      setFeedbackNotice((current) => (current === msg ? null : current));
    }, 4500);
  }

  function jumpToAiAssistant() {
    const el = document.getElementById("ai-assistant");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => {
        pasteInputRef.current?.focus();
      }, 300);
    }
  }

  function handleSaveManualEdit(
    bankId: string,
    newRates: TermRates,
    checkedDate: string
  ) {
    updateBankRates(bankId, newRates, checkedDate, "manual");
    const bankName = banks.find((b) => b.id === bankId)?.shortName ?? "Bank";
    showNotice(`Saved updated rates for ${bankName} in this browser.`);
  }

  function handleSaveAiRates(
    bankId: string,
    newRates: TermRates,
    checkedDate: string
  ) {
    updateBankRates(bankId, newRates, checkedDate, "ai");
    const bankName = banks.find((b) => b.id === bankId)?.shortName ?? "Bank";
    showNotice(`Saved AI-extracted rates for ${bankName} in this browser.`);
  }

  function handleSaveAllAiRates(
    items: Array<{ bankId: string; rates: TermRates; checkedDate: string }>
  ) {
    batchUpdateBankRates(items, "ai");
    showNotice(
      `Saved AI-extracted rates for ${items.length} banks in this browser.`
    );
  }

  function handleConfirmReset() {
    resetToDefaults();
    setConfirmingReset(false);
    showNotice("Restored the December 7, 2026 Big 6 rates.");
  }

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#18181B]">
      {/* Strict 3-Zone Top Bar */}
      <header className="border-b border-[#E4DFD5] bg-[#FBF9F5]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line wordmark */}
          <a
            href="#top"
            className="text-xl sm:text-2xl font-semibold tracking-tight text-[#18181B] whitespace-nowrap shrink-0"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Perfect Investment
          </a>

          {/* Zone 2: Concise single-line nav links */}
          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
          >
            <a
              href="#rates"
              className="hover:text-[#18181B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Rates
            </a>
            <a
              href="#calculator"
              className="hover:text-[#18181B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Calculator
            </a>
            <a
              href="#ai-assistant"
              className="hover:text-[#18181B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              AI Reader
            </a>
            <a
              href="#comparison"
              className="hover:text-[#18181B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Compare
            </a>
            <a
              href="#charts"
              className="hover:text-[#18181B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Charts
            </a>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={jumpToAiAssistant}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>AI Reader &amp; Q&amp;A</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12"
      >
        {/* Editorial Masthead & Top Rate Spotlight */}
        <section
          aria-labelledby="hero-heading"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-10 border-b border-[#E4DFD5]"
        >
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#57534E]">
              Canadian Big 6 GIC Edition · Non-Cashable Terms (1 to 5 Years)
            </p>
            <h1
              id="hero-heading"
              className="mt-3 text-3xl sm:text-5xl font-semibold tracking-tight text-[#18181B] leading-[1.12]"
              style={{
                fontFamily: "var(--font-display)",
                textWrap: "balance",
              }}
            >
              Find the highest Big 6 GIC rate in seconds.
            </h1>
            <p className="mt-4 text-base text-[#57534E] max-w-2xl leading-relaxed">
              Every major Canadian bank sorted from highest to lowest yield,
              with checked dates, an instant earnings calculator, and an AI
              reader that extracts rates from pasted text or answers your GIC
              questions.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E4DFD5] rounded-xl p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-xs text-[#14532D] font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Leading {selectedTerm}-Year Rate</span>
              </span>
              <span className="font-mono text-[#57534E] font-normal">
                {formatCheckedDate(topBank.checkedDate)}
              </span>
            </div>

            <div className="my-5">
              <p
                className="text-xl sm:text-2xl font-semibold text-[#18181B]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {topBank.name}
              </p>
              <p className="mt-1 text-4xl sm:text-5xl font-mono font-semibold tabular-nums text-[#14532D]">
                {formatRate(topBank.rates[selectedTerm])}
              </p>
            </div>

            <div className="pt-4 border-t border-[#E4DFD5] flex items-center justify-between gap-4 text-xs text-[#57534E]">
              <span>Spread vs. lowest Big 6 bank</span>
              <span className="font-mono font-semibold tabular-nums text-[#18181B]">
                +{spreadPercent.toFixed(2)}%
              </span>
            </div>
          </div>
        </section>

        {/* Save / Reset Feedback Banner */}
        {feedbackNotice && (
          <div
            role="status"
            className="p-4 rounded-lg bg-[#F0F7F2] border border-[#14532D]/30 flex items-center gap-2.5 text-sm text-[#14532D] font-medium"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{feedbackNotice}</span>
          </div>
        )}

        {/* Sorted Big 6 Leaderboard */}
        <BankLeaderboard
          sortedBanks={sortedBanks}
          selectedTerm={selectedTerm}
          onSelectTerm={setSelectedTerm}
          amountInput={amountInput}
          compoundingMode={compoundingMode}
          comparedBankIds={comparedBankIds}
          onToggleCompare={toggleCompareBank}
          onSaveEdit={handleSaveManualEdit}
        />

        {/* GIC Earnings Calculator */}
        <EarningsCalculator
          amountInput={amountInput}
          onAmountChange={setAmountInput}
          selectedTerm={selectedTerm}
          compoundingMode={compoundingMode}
          onCompoundingChange={setCompoundingMode}
          topBank={topBank}
          lowestBank={lowestBank}
        />

        {/* On-Page AI GIC Reader & Q&A */}
        <AiAssistantSection
          banks={banks}
          onSaveExtractedRates={handleSaveAiRates}
          onSaveAllExtractedRates={handleSaveAllAiRates}
          pasteInputRef={pasteInputRef}
        />

        {/* Side-by-Side Bank Comparison */}
        <BankComparisonPanel
          allBanks={banks}
          comparedBankIds={comparedBankIds}
          onToggleCompare={toggleCompareBank}
          amountInput={amountInput}
          compoundingMode={compoundingMode}
          selectedTerm={selectedTerm}
        />

        {/* Yield Curve & Rate History Charts */}
        <RateHistoryCharts
          banks={banks}
          history={history}
          selectedTerm={selectedTerm}
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E4DFD5] bg-[#F3EFE6]/50 mt-8">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#57534E]">
          <div className="space-y-1">
            <p className="font-semibold text-[#18181B]">Perfect Investment</p>
            <p>
              Baseline rates verified Dec 7, 2026. Any edits or AI updates are
              saved in this browser only—always verify final rates with your
              bank before purchasing a GIC.
            </p>
          </div>

          {hasCustomEdits && (
            <div className="shrink-0">
              {!confirmingReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#D6CEBE] rounded-lg hover:border-[#18181B]/50 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset to Dec 7 defaults</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="px-3 py-2 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Confirm reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="px-3 py-2 text-xs font-medium text-[#57534E] bg-white border border-[#D6CEBE] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
