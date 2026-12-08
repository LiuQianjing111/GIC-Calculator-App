import { useState } from "react";
import { History, TrendingUp } from "lucide-react";
import { GIC_TERMS } from "../data/gicRates";
import type {
  BankRateEntry,
  GicTerm,
  RateHistorySnapshot,
} from "../types/gic";
import { formatCheckedDate, formatRate } from "../utils/gicMath";

interface RateHistoryChartsProps {
  banks: BankRateEntry[];
  history: RateHistorySnapshot[];
  selectedTerm: GicTerm;
}

export function RateHistoryCharts({
  banks,
  history,
  selectedTerm,
}: RateHistoryChartsProps) {
  const [chartView, setChartView] = useState<"curve" | "history">("curve");
  const [hoveredTerm, setHoveredTerm] = useState<GicTerm>(selectedTerm);
  const [historyBankFilter, setHistoryBankFilter] = useState<string>("all");

  // Compute SVG bounds for Yield Curve (1Y-5Y)
  const allRates = banks.flatMap((b) => GIC_TERMS.map((t) => b.rates[t]));
  const rawMin = Math.min(...allRates, 2.0);
  const rawMax = Math.max(...allRates, 4.25);
  const yMin = Math.floor((rawMin - 0.25) * 4) / 4;
  const yMax = Math.ceil((rawMax + 0.25) * 4) / 4;

  const svgWidth = 680;
  const svgHeight = 280;
  const padLeft = 52;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  function xForTerm(term: GicTerm): number {
    return padLeft + ((term - 1) / 4) * plotW;
  }

  function yForRate(rate: number): number {
    const ratio = (rate - yMin) / Math.max(0.25, yMax - yMin);
    return padTop + plotH - ratio * plotH;
  }

  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax + 0.001; v += 0.5) {
    yTicks.push(Math.round(v * 100) / 100);
  }

  // History timeline preparation
  const filteredHistory =
    historyBankFilter === "all"
      ? history
      : history.filter((h) => h.bankId === historyBankFilter);

  const sortedHistory = [...filteredHistory].sort((a, b) =>
    a.checkedDate === b.checkedDate
      ? a.recordedAt.localeCompare(b.recordedAt)
      : a.checkedDate.localeCompare(b.checkedDate)
  );

  const uniqueDates = Array.from(
    new Set(sortedHistory.map((h) => h.checkedDate))
  ).sort();

  const historyRates = sortedHistory.map((h) => h.rates[selectedTerm]);
  const hMin =
    historyRates.length > 0
      ? Math.floor((Math.min(...historyRates) - 0.25) * 4) / 4
      : 2.0;
  const hMax =
    historyRates.length > 0
      ? Math.ceil((Math.max(...historyRates) + 0.25) * 4) / 4
      : 4.5;

  function xForDateIndex(idx: number, total: number): number {
    if (total <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (total - 1)) * plotW;
  }

  function yForHistoryRate(rate: number): number {
    const ratio = (rate - hMin) / Math.max(0.25, hMax - hMin);
    return padTop + plotH - ratio * plotH;
  }

  const hasUserUpdates = history.some((h) => h.source !== "baseline");

  return (
    <section
      id="charts"
      aria-labelledby="charts-heading"
      className="bg-white border border-[#E4DFD5] rounded-xl p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E4DFD5]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#57534E]">
            {chartView === "curve" ? (
              <TrendingUp className="w-4 h-4 text-[#14532D]" aria-hidden="true" />
            ) : (
              <History className="w-4 h-4 text-[#14532D]" aria-hidden="true" />
            )}
            <span>Rate Visualizations</span>
          </div>
          <h2
            id="charts-heading"
            className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {chartView === "curve"
              ? "1-to-5 Year Yield Curve"
              : `Saved ${selectedTerm}-Year Rate History`}
          </h2>
        </div>

        <div
          className="inline-flex items-center p-1 bg-[#F3EFE6] rounded-lg self-start"
          role="tablist"
          aria-label="Chart view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={chartView === "curve"}
            onClick={() => setChartView("curve")}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              chartView === "curve"
                ? "bg-white text-[#18181B] shadow-xs"
                : "text-[#57534E] hover:text-[#18181B]"
            }`}
          >
            Term Yield Curve
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={chartView === "history"}
            onClick={() => setChartView("history")}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              chartView === "history"
                ? "bg-white text-[#18181B] shadow-xs"
                : "text-[#57534E] hover:text-[#18181B]"
            }`}
          >
            Rate History Log
          </button>
        </div>
      </div>

      {chartView === "curve" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-auto min-w-[460px]"
                role="img"
                aria-label="Multi-bank GIC yield curve across 1 to 5 year terms"
              >
                {/* Horizontal gridlines */}
                {yTicks.map((tick) => {
                  const y = yForRate(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke="#E4DFD5"
                        strokeWidth="1"
                      />
                      <text
                        x={padLeft - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-[#57534E] text-[11px]"
                        style={{ fontFamily: "var(--font-mono)" }}
                      >
                        {tick.toFixed(1)}%
                      </text>
                    </g>
                  );
                })}

                {/* Highlight active hovered term guide */}
                <line
                  x1={xForTerm(hoveredTerm)}
                  y1={padTop}
                  x2={xForTerm(hoveredTerm)}
                  y2={svgHeight - padBottom}
                  stroke="#14532D"
                  strokeOpacity="0.25"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />

                {/* Term labels */}
                {GIC_TERMS.map((term) => (
                  <g
                    key={term}
                    className="cursor-pointer"
                    onClick={() => setHoveredTerm(term)}
                    onMouseEnter={() => setHoveredTerm(term)}
                  >
                    <rect
                      x={xForTerm(term) - 36}
                      y={padTop}
                      width={72}
                      height={plotH + 30}
                      fill="transparent"
                    />
                    <text
                      x={xForTerm(term)}
                      y={svgHeight - 12}
                      textAnchor="middle"
                      className={`text-[12px] ${
                        hoveredTerm === term
                          ? "fill-[#14532D] font-semibold"
                          : "fill-[#57534E]"
                      }`}
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      {term} {term === 1 ? "Yr" : "Yrs"}
                    </text>
                  </g>
                ))}

                {/* Bank curves */}
                {banks.map((bank) => {
                  const pathD = GIC_TERMS.map((term, idx) => {
                    const x = xForTerm(term);
                    const y = yForRate(bank.rates[term]);
                    return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  }).join(" ");

                  return (
                    <g key={bank.id}>
                      <path
                        d={pathD}
                        fill="none"
                        stroke={bank.accentColor}
                        strokeWidth="2.25"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {GIC_TERMS.map((term) => (
                        <circle
                          key={term}
                          cx={xForTerm(term)}
                          cy={yForRate(bank.rates[term])}
                          r={hoveredTerm === term ? 4.5 : 3}
                          fill={bank.accentColor}
                          stroke="#FFFFFF"
                          strokeWidth="1.5"
                          className="cursor-pointer"
                          onClick={() => setHoveredTerm(term)}
                          onMouseEnter={() => setHoveredTerm(term)}
                        />
                      ))}
                    </g>
                  );
                })}
              </svg>
            </div>
            <p className="mt-2 text-xs text-[#57534E]">
              Tap or hover over any year column to inspect all six bank rates at that term.
            </p>
          </div>

          {/* Interactive Term Snapshot Legend */}
          <div className="lg:col-span-4 p-4 rounded-xl bg-[#FBF9F5] border border-[#E4DFD5] space-y-3">
            <div className="flex items-center justify-between border-b border-[#E4DFD5] pb-2">
              <span className="text-sm font-semibold text-[#18181B]">
                {hoveredTerm}-Year Snapshot
              </span>
              <span className="text-xs font-mono text-[#57534E]">
                Sorted High–Low
              </span>
            </div>
            <ul className="space-y-2">
              {[...banks]
                .sort((a, b) => b.rates[hoveredTerm] - a.rates[hoveredTerm])
                .map((bank) => (
                  <li
                    key={bank.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 text-[#18181B] font-medium">
                      <span
                        className="w-3 h-0.5 inline-block shrink-0"
                        style={{ backgroundColor: bank.accentColor }}
                        aria-hidden="true"
                      />
                      <span>{bank.shortName}</span>
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#18181B]">
                      {formatRate(bank.rates[hoveredTerm])}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#57534E]">
              {hasUserUpdates
                ? `Showing ${sortedHistory.length} saved rate snapshots for ${selectedTerm}-year GICs.`
                : "Showing the Dec 7, 2026 baseline. Whenever you edit a bank or save AI-read rates, new points appear here automatically."}
            </p>

            <label className="inline-flex items-center gap-2 text-xs text-[#57534E]">
              <span>Bank:</span>
              <select
                value={historyBankFilter}
                onChange={(e) => setHistoryBankFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-md border border-[#D6CEBE] bg-[#FBF9F5] text-xs font-medium text-[#18181B] focus:outline-none focus:border-[#14532D]"
              >
                <option value="all">All Big 6 Banks</option>
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.shortName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-auto min-w-[460px]"
              role="img"
              aria-label={`Saved ${selectedTerm}-year GIC rate history chart`}
            >
              {[hMin, (hMin + hMax) / 2, hMax].map((tick) => {
                const rounded = Math.round(tick * 100) / 100;
                const y = yForHistoryRate(rounded);
                return (
                  <g key={rounded}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke="#E4DFD5"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[#57534E] text-[11px]"
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {rounded.toFixed(2)}%
                    </text>
                  </g>
                );
              })}

              {uniqueDates.map((d, idx) => (
                <text
                  key={d}
                  x={xForDateIndex(idx, uniqueDates.length)}
                  y={svgHeight - 12}
                  textAnchor="middle"
                  className="fill-[#57534E] text-[11px]"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  {formatCheckedDate(d)}
                </text>
              ))}

              {banks
                .filter(
                  (b) =>
                    historyBankFilter === "all" || b.id === historyBankFilter
                )
                .map((bank) => {
                  const bankPoints = sortedHistory.filter(
                    (h) => h.bankId === bank.id
                  );
                  if (bankPoints.length === 0) return null;

                  const pathD = bankPoints
                    .map((pt, idx) => {
                      const dIdx = uniqueDates.indexOf(pt.checkedDate);
                      const x = xForDateIndex(dIdx, uniqueDates.length);
                      const y = yForHistoryRate(pt.rates[selectedTerm]);
                      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(" ");

                  return (
                    <g key={bank.id}>
                      {bankPoints.length > 1 && (
                        <path
                          d={pathD}
                          fill="none"
                          stroke={bank.accentColor}
                          strokeWidth="2.25"
                          strokeLinecap="round"
                        />
                      )}
                      {bankPoints.map((pt) => {
                        const dIdx = uniqueDates.indexOf(pt.checkedDate);
                        const x = xForDateIndex(dIdx, uniqueDates.length);
                        const y = yForHistoryRate(pt.rates[selectedTerm]);
                        return (
                          <circle
                            key={pt.id}
                            cx={x}
                            cy={y}
                            r="4"
                            fill={bank.accentColor}
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                          >
                            <title>{`${bank.shortName} · ${formatCheckedDate(pt.checkedDate)}: ${formatRate(pt.rates[selectedTerm])}`}</title>
                          </circle>
                        );
                      })}
                    </g>
                  );
                })}
            </svg>
          </div>

          {/* Chronological Audit Log */}
          <div className="border-t border-[#E4DFD5] pt-4">
            <h3 className="text-xs font-semibold text-[#57534E] mb-3">
              Saved Snapshots ({sortedHistory.length})
            </h3>
            <div className="max-h-48 overflow-y-auto divide-y divide-[#E4DFD5] border border-[#E4DFD5] rounded-lg">
              {[...sortedHistory].reverse().map((item) => (
                <div
                  key={item.id}
                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-[#FBF9F5]"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#18181B]">
                      {item.bankName}
                    </span>
                    <span aria-hidden="true" className="text-[#57534E]">
                      ·
                    </span>
                    <span className="font-mono text-[#57534E]">
                      {formatCheckedDate(item.checkedDate)}
                    </span>
                    <span aria-hidden="true" className="text-[#57534E]">
                      ·
                    </span>
                    <span className="text-[#57534E]">
                      {item.source === "baseline"
                        ? "Initial Dec 7 baseline"
                        : item.source === "ai"
                          ? "Saved via AI reader"
                          : "Edited manually"}
                    </span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-[#18181B]">
                    {selectedTerm}Y: {formatRate(item.rates[selectedTerm])}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
