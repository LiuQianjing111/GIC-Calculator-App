import { useState, type RefObject } from "react";
import {
  AlertTriangle,
  Check,
  FileText,
  Loader2,
  MessageSquare,
  Send,
} from "lucide-react";
import { GIC_TERMS } from "../data/gicRates";
import type {
  BankRateEntry,
  ExtractedRatesResponse,
  GicTerm,
  TermRates,
} from "../types/gic";

interface AiAssistantSectionProps {
  banks: BankRateEntry[];
  onSaveExtractedRates: (
    bankId: string,
    rates: TermRates,
    checkedDate: string
  ) => void;
  onSaveAllExtractedRates: (
    items: Array<{ bankId: string; rates: TermRates; checkedDate: string }>
  ) => void;
  pasteInputRef?: RefObject<HTMLTextAreaElement | null>;
}

interface EditableDraftUpdate {
  key: string;
  detectedBankName: string;
  bankId: string;
  checkedDate: string;
  rates: Record<GicTerm, string>;
  extractedTerms: Set<GicTerm>;
  saved: boolean;
}

interface QaItem {
  id: string;
  question: string;
  answer: string;
}

const SAMPLE_PARAGRAPH =
  "As of December 9, 2026, BMO posted non-cashable GIC rates of 3.10% for 1 year, 3.30% for 2 years, and 3.65% for 5 years (their 1-year cashable GIC is 2.10%). Meanwhile, RBC updated its 1-year non-cashable rate to 2.65% and 5-year rate to 2.95%.";

const STARTER_QUESTIONS = [
  "Which Big 6 bank has the highest 5-year rate right now?",
  "What is the difference between a cashable and non-cashable GIC?",
  "If I put $10,000 in the top 1-year GIC vs the lowest, how much more do I earn?",
];

export function AiAssistantSection({
  banks,
  onSaveExtractedRates,
  onSaveAllExtractedRates,
  pasteInputRef,
}: AiAssistantSectionProps) {
  const [activeTab, setActiveTab] = useState<"extract" | "ask">("extract");

  // Extract state
  const [pastedText, setPastedText] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractSummary, setExtractSummary] = useState<string | null>(null);
  const [noRatesMessage, setNoRatesMessage] = useState<{
    title: string;
    body: string;
  } | null>(null);
  const [draftUpdates, setDraftUpdates] = useState<EditableDraftUpdate[]>([]);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Q&A state
  const [questionInput, setQuestionInput] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [qaHistory, setQaHistory] = useState<QaItem[]>([]);

  function buildDraftRatesForBank(
    bankId: string,
    extractedRates: Record<GicTerm, number | null>
  ): { rates: Record<GicTerm, string>; extractedTerms: Set<GicTerm> } {
    const existing = banks.find((b) => b.id === bankId) ?? banks[0];
    const rates = {} as Record<GicTerm, string>;
    const extractedTerms = new Set<GicTerm>();

    for (const term of GIC_TERMS) {
      const val = extractedRates[term];
      if (val !== null && val !== undefined) {
        rates[term] = val.toFixed(2);
        extractedTerms.add(term);
      } else {
        rates[term] = existing ? existing.rates[term].toFixed(2) : "0.00";
      }
    }
    return { rates, extractedTerms };
  }

  async function handleExtractRates() {
    if (!pastedText.trim()) {
      setExtractError(
        "Please paste a paragraph or bank rate page first."
      );
      return;
    }

    setIsExtracting(true);
    setExtractError(null);
    setExtractSummary(null);
    setNoRatesMessage(null);
    setDraftUpdates([]);
    setPreviewError(null);

    try {
      const response = await fetch("/api/extract-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pastedText }),
      });

      const data = await response.json();
      if (!response.ok) {
        setExtractError(
          data?.error ||
            "Could not reach the AI reader right now. You can still edit rates by hand in the table above."
        );
        return;
      }

      const extracted = data as ExtractedRatesResponse;
      if (extracted.disabled) {
        setNoRatesMessage({
          title: "Activation required",
          body:
            extracted.summaryNote ||
            "Sorry, this function is limited by the builder's token limit. Please ask the builder for activation.",
        });
        return;
      }

      if (!extracted.foundGicRates || extracted.updates.length === 0) {
        setNoRatesMessage({
          title: "No GIC rates found",
          body:
            extracted.summaryNote ||
            "No GIC rates were found in that text. Check that you included GIC percentages.",
        });
        return;
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const drafts: EditableDraftUpdate[] = extracted.updates.map((u, idx) => {
        const resolvedId =
          u.bankId !== "unknown" ? u.bankId : banks[0]?.id ?? "bmo";
        const { rates, extractedTerms } = buildDraftRatesForBank(
          resolvedId,
          u.rates
        );
        return {
          key: `${resolvedId}-${idx}`,
          detectedBankName: u.detectedBankName,
          bankId: resolvedId,
          checkedDate: u.checkedDate || todayIso,
          rates,
          extractedTerms,
          saved: false,
        };
      });

      setExtractSummary(extracted.summaryNote);
      setDraftUpdates(drafts);
    } catch {
      setExtractError(
        "Network error while reading rates. Check your connection and try again."
      );
    } finally {
      setIsExtracting(false);
    }
  }

  function updateDraftField(
    key: string,
    updater: (draft: EditableDraftUpdate) => EditableDraftUpdate
  ) {
    setPreviewError(null);
    setDraftUpdates((prev) =>
      prev.map((d) => (d.key === key ? updater(d) : d))
    );
  }

  function parseDraftToTermRates(draft: EditableDraftUpdate): TermRates | null {
    const finalRates = {} as TermRates;
    for (const term of GIC_TERMS) {
      const num = Number(draft.rates[term].trim());
      if (!Number.isFinite(num) || num < 0 || num > 25) {
        setPreviewError(
          `Please enter a valid rate (0% to 25%) for ${draft.detectedBankName}'s ${term}-year term.`
        );
        return null;
      }
      finalRates[term] = Math.round(num * 100) / 100;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.checkedDate)) {
      setPreviewError(
        `Please enter a valid date for ${draft.detectedBankName}.`
      );
      return null;
    }
    return finalRates;
  }

  function handleSaveSingleDraft(draft: EditableDraftUpdate) {
    const parsed = parseDraftToTermRates(draft);
    if (!parsed) return;
    onSaveExtractedRates(draft.bankId, parsed, draft.checkedDate);
    updateDraftField(draft.key, (d) => ({ ...d, saved: true }));
  }

  function handleSaveAllDrafts() {
    const items: Array<{ bankId: string; rates: TermRates; checkedDate: string }> =
      [];
    for (const draft of draftUpdates) {
      if (draft.saved) continue;
      const parsed = parseDraftToTermRates(draft);
      if (!parsed) return;
      items.push({
        bankId: draft.bankId,
        rates: parsed,
        checkedDate: draft.checkedDate,
      });
    }
    if (items.length === 0) return;
    onSaveAllExtractedRates(items);
    setDraftUpdates((prev) => prev.map((d) => ({ ...d, saved: true })));
  }

  async function submitQuestion(textToAsk: string) {
    const trimmed = textToAsk.trim();
    if (!trimmed) {
      setAskError("Please type a question first.");
      return;
    }

    setIsAsking(true);
    setAskError(null);

    try {
      const response = await fetch("/api/ask-gic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          pastedContext: pastedText.trim(),
          currentBanks: banks.map((b) => ({
            name: b.name,
            checkedDate: b.checkedDate,
            rates: b.rates,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setAskError(
          data?.error || "Could not answer that question right now."
        );
        return;
      }

      setQaHistory((prev) => [
        {
          id: `qa-${Date.now()}`,
          question: trimmed,
          answer: data.answer,
        },
        ...prev,
      ]);
      setQuestionInput("");
    } catch {
      setAskError("Network error while asking the assistant. Please try again.");
    } finally {
      setIsAsking(false);
    }
  }

  const unsavedCount = draftUpdates.filter((d) => !d.saved).length;

  return (
    <section
      id="ai-assistant"
      aria-labelledby="ai-assistant-heading"
      className="bg-white border border-[#E4DFD5] rounded-xl p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E4DFD5]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#57534E]">
            <FileText className="w-4 h-4 text-[#14532D]" aria-hidden="true" />
            <span>AI GIC Reader &amp; Q&amp;A</span>
          </div>
          <h2
            id="ai-assistant-heading"
            className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Paste GIC info or ask a question
          </h2>
        </div>

        <div
          className="inline-flex items-center p-1 bg-[#F3EFE6] rounded-lg self-start"
          role="tablist"
          aria-label="AI assistant mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "extract"}
            onClick={() => setActiveTab("extract")}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "extract"
                ? "bg-white text-[#18181B] shadow-xs"
                : "text-[#57534E] hover:text-[#18181B]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Extract Rates</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ask"}
            onClick={() => setActiveTab("ask")}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "ask"
                ? "bg-white text-[#18181B] shadow-xs"
                : "text-[#57534E] hover:text-[#18181B]"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask a Question</span>
          </button>
        </div>
      </div>

      {/* Shared plain-language disclosure */}
      <div className="p-4 rounded-lg bg-[#FEF3C7]/55 border border-[#F59E0B]/40 flex items-start gap-3 text-xs text-[#78350F]">
        <AlertTriangle
          className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          What you paste or ask is sent to Google AI, and answers can be wrong.
          Extracted rates are never added to your table until you check them and
          press <strong className="font-semibold">Save these rates</strong>.
        </p>
      </div>

      {activeTab === "extract" ? (
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="ai-paragraph-input"
                className="text-sm font-medium text-[#18181B]"
              >
                Paste a paragraph or bank rate page
              </label>
              <button
                type="button"
                onClick={() => {
                  setPastedText(SAMPLE_PARAGRAPH);
                  setExtractError(null);
                  setNoRatesMessage(null);
                }}
                className="text-xs font-medium text-[#14532D] hover:underline cursor-pointer"
              >
                Try sample GIC paragraph
              </button>
            </div>

            <textarea
              ref={pasteInputRef}
              id="ai-paragraph-input"
              rows={5}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Example: Paste any paragraph or webpage text with GIC rates—for one bank or several banks—and the AI will pull out the 1-to-5 year rates for you to review..."
              className="w-full p-3.5 text-sm rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] text-[#18181B] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#57534E]">
              Works with full bank webpages or plain sentences mentioning one or more Big 6 banks.
            </p>
            <button
              type="button"
              onClick={handleExtractRates}
              disabled={isExtracting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#114224] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isExtracting && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {isExtracting ? "Reading text..." : "Extract rates into preview"}
              </span>
            </button>
          </div>

          {extractError && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
            >
              {extractError}
            </div>
          )}

          {noRatesMessage && (
            <div
              role="status"
              className="p-4 rounded-lg bg-[#F3EFE6] border border-[#D6CEBE] text-sm text-[#18181B]"
            >
              <p className="font-semibold">{noRatesMessage.title}</p>
              <p className="mt-1 text-xs text-[#57534E]">
                {noRatesMessage.body}
              </p>
            </div>
          )}

          {draftUpdates.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#14532D]">
                    Preview — verify before saving to your table
                  </p>
                  {extractSummary && (
                    <p className="mt-0.5 text-xs text-[#57534E]">
                      {extractSummary}
                    </p>
                  )}
                </div>

                {draftUpdates.length > 1 && unsavedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleSaveAllDrafts}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#114224] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save all {unsavedCount} updates</span>
                  </button>
                )}
              </div>

              {previewError && (
                <p className="text-xs font-medium text-[#B91C1C]">
                  {previewError}
                </p>
              )}

              <div className="space-y-4">
                {draftUpdates.map((draft) => (
                  <div
                    key={draft.key}
                    className={`p-5 rounded-xl border space-y-4 ${
                      draft.saved
                        ? "bg-[#FBF9F5] border-[#E4DFD5]"
                        : "bg-[#F0F7F2] border-[#14532D]/30"
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block">
                        <span className="block text-xs font-medium text-[#18181B]">
                          Target bank (detected: {draft.detectedBankName})
                        </span>
                        <select
                          value={draft.bankId}
                          disabled={draft.saved}
                          onChange={(e) => {
                            const newBankId = e.target.value;
                            const existing = banks.find(
                              (b) => b.id === newBankId
                            );
                            updateDraftField(draft.key, (d) => {
                              const nextRates = { ...d.rates };
                              if (existing) {
                                for (const term of GIC_TERMS) {
                                  if (!d.extractedTerms.has(term)) {
                                    nextRates[term] =
                                      existing.rates[term].toFixed(2);
                                  }
                                }
                              }
                              return {
                                ...d,
                                bankId: newBankId,
                                rates: nextRates,
                              };
                            });
                          }}
                          className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#D6CEBE] bg-white text-[#18181B]"
                        >
                          {banks.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="block text-xs font-medium text-[#18181B]">
                          Date checked
                        </span>
                        <input
                          type="date"
                          value={draft.checkedDate}
                          disabled={draft.saved}
                          onChange={(e) =>
                            updateDraftField(draft.key, (d) => ({
                              ...d,
                              checkedDate: e.target.value,
                            }))
                          }
                          className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#D6CEBE] bg-white text-[#18181B]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {GIC_TERMS.map((term) => {
                        const wasExtracted = draft.extractedTerms.has(term);
                        return (
                          <label key={term} className="block">
                            <span className="block text-xs font-medium text-[#57534E]">
                              {term} {term === 1 ? "Yr" : "Yrs"}{" "}
                              {wasExtracted ? "· Found" : "· Existing"}
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max="25"
                              disabled={draft.saved}
                              value={draft.rates[term]}
                              onChange={(e) =>
                                updateDraftField(draft.key, (d) => ({
                                  ...d,
                                  rates: {
                                    ...d.rates,
                                    [term]: e.target.value,
                                  },
                                }))
                              }
                              className="mt-1 w-full px-2.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#D6CEBE] bg-white text-[#18181B]"
                            />
                          </label>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-end gap-3">
                      {draft.saved ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D]">
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Saved to table</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSaveSingleDraft(draft)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#114224] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Save these rates</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuestion(questionInput);
            }}
            className="space-y-3"
          >
            <label
              htmlFor="ai-question-input"
              className="block text-sm font-medium text-[#18181B]"
            >
              Ask a question about GICs, your current table, or the text you pasted
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="ai-question-input"
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Ask anything in plain words (e.g., Which bank is best for 3 years?)"
                className="flex-1 px-4 py-3 text-sm rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] text-[#18181B] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
              />
              <button
                type="submit"
                disabled={isAsking}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#114224] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isAsking ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{isAsking ? "Thinking..." : "Ask AI"}</span>
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => submitQuestion(q)}
                disabled={isAsking}
                className="px-3 py-1.5 text-xs text-[#18181B] bg-[#FBF9F5] border border-[#E4DFD5] rounded-md hover:border-[#14532D]/40 transition-colors text-left cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {pastedText.trim().length > 0 && (
            <p className="text-xs text-[#14532D]">
              Your pasted GIC text from the Extract tab is also included as context for your question.
            </p>
          )}

          {askError && (
            <div
              role="alert"
              className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
            >
              {askError}
            </div>
          )}

          {qaHistory.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#E4DFD5]">
              {qaHistory.map((item) => (
                <article
                  key={item.id}
                  className="p-5 rounded-xl bg-[#FBF9F5] border border-[#E4DFD5] space-y-2"
                >
                  <p className="text-sm font-semibold text-[#18181B]">
                    {item.question}
                  </p>
                  <p className="text-sm text-[#57534E] leading-relaxed whitespace-pre-line">
                    {item.answer}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
