import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface RawExtractedBankUpdate {
  bankId: string;
  detectedBankName: string;
  checkedDate: string;
  rates: {
    year1: number;
    year2: number;
    year3: number;
    year4: number;
    year5: number;
  };
}

interface ExtractedRatesPayload {
  foundGicRates: boolean;
  summaryNote: string;
  updates: RawExtractedBankUpdate[];
}

const VALID_BANK_IDS = new Set([
  "bmo",
  "cibc",
  "national-bank",
  "rbc",
  "scotiabank",
  "td",
]);

function normalizeBankId(rawId: unknown, detectedName: unknown): string {
  if (typeof rawId === "string" && VALID_BANK_IDS.has(rawId.toLowerCase())) {
    return rawId.toLowerCase();
  }
  const name = typeof detectedName === "string" ? detectedName.toLowerCase() : "";
  if (name.includes("national")) return "national-bank";
  if (name.includes("bmo") || name.includes("montreal")) return "bmo";
  if (name.includes("cibc") || name.includes("imperial")) return "cibc";
  if (name.includes("rbc") || name.includes("royal")) return "rbc";
  if (name.includes("scotia")) return "scotiabank";
  if (name.includes("td") || name.includes("toronto-dominion")) return "td";
  return "unknown";
}

function sanitizeRate(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < 0 || value > 25) return null;
  return Math.round(value * 100) / 100;
}

function sanitizeDate(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return "";
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function mapGeminiError(err: unknown, fallback: string): { status: number; error: string } {
  const message = err instanceof Error ? err.message : "";
  if (message.includes("PERMISSION_DENIED") || message.includes("API_KEY")) {
    return {
      status: 403,
      error: "Google AI rejected the API key. Check GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (message.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      error: "Too many AI requests right now. Please wait a moment and try again.",
    };
  }
  return { status: 500, error: fallback };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "512kb" }));

  app.post("/api/extract-rates", async (req, res) => {
    const rawText = req.body?.pastedText;
    if (typeof rawText !== "string" || rawText.trim().length < 5) {
      res.status(400).json({
        error: "Please paste a paragraph or rate table from a bank GIC page first.",
      });
      return;
    }

    if (process.env.ENABLE_AI_EXTRACT !== "true") {
      res.json({
        disabled: true,
        foundGicRates: false,
        summaryNote:
          "Sorry, this function is limited by the builder's token limit. Please ask the builder for activation.",
        updates: [],
      });
      return;
    }

    const pastedText = rawText.trim().slice(0, 50000);
    const ai = getGeminiClient();

    if (!ai) {
      res.status(503).json({
        error:
          "The AI feature is not switched on because GEMINI_API_KEY is not configured in Settings > Secrets.",
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Extract Canadian non-cashable GIC interest rates from the pasted text below. The text may be a webpage table or natural sentences mentioning one or more banks.\n\n---\n${pastedText}\n---`,
        config: {
          systemInstruction:
            "You read pasted paragraphs, sentences, or copied webpage tables about Canadian bank GICs and extract standard non-cashable (fixed-term) GIC interest rates for 1, 2, 3, 4, and 5 years. " +
            "Skip cashable, redeemable, market-linked, or promotional bonus savings rates when standard non-cashable GIC rates are listed. " +
            "If the text mentions multiple banks (for example, BMO and RBC in one paragraph), return one item in `updates` per bank. " +
            "Use `bankId` from: 'bmo', 'cibc', 'national-bank', 'rbc', 'scotiabank', 'td', or 'unknown'. " +
            "If a specific term (1 to 5 years) is not mentioned for a bank, set that term to -1. " +
            "If the text has NO GIC rates (for example, a grocery list, recipe, or general question with no rates), set `foundGicRates` to false and `updates` to an empty array. " +
            "Extract the effective or checked date as YYYY-MM-DD if stated, otherwise an empty string. " +
            "Provide a clear one-sentence plain-English `summaryNote` explaining what you found or skipped.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              foundGicRates: {
                type: Type.BOOLEAN,
                description:
                  "True only if at least one real GIC interest rate was found in the pasted text.",
              },
              summaryNote: {
                type: Type.STRING,
                description:
                  "Short plain-language note explaining what rates were picked out or skipped.",
              },
              updates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    bankId: {
                      type: Type.STRING,
                      description:
                        "One of 'bmo', 'cibc', 'national-bank', 'rbc', 'scotiabank', 'td', or 'unknown'.",
                    },
                    detectedBankName: {
                      type: Type.STRING,
                      description: "Display name of the bank detected, or 'Unknown bank'.",
                    },
                    checkedDate: {
                      type: Type.STRING,
                      description: "Date in YYYY-MM-DD format if stated, otherwise empty string.",
                    },
                    rates: {
                      type: Type.OBJECT,
                      properties: {
                        year1: { type: Type.NUMBER, description: "1-year rate %, or -1 if missing." },
                        year2: { type: Type.NUMBER, description: "2-year rate %, or -1 if missing." },
                        year3: { type: Type.NUMBER, description: "3-year rate %, or -1 if missing." },
                        year4: { type: Type.NUMBER, description: "4-year rate %, or -1 if missing." },
                        year5: { type: Type.NUMBER, description: "5-year rate %, or -1 if missing." },
                      },
                      required: ["year1", "year2", "year3", "year4", "year5"],
                    },
                  },
                  required: ["bankId", "detectedBankName", "checkedDate", "rates"],
                },
              },
            },
            required: ["foundGicRates", "summaryNote", "updates"],
          },
        },
      });

      const rawJson = (response.text ?? "").trim();
      if (!rawJson) {
        res.status(502).json({
          error: "The AI returned an empty response. Please try again.",
        });
        return;
      }

      const parsed = JSON.parse(rawJson) as ExtractedRatesPayload;
      const cleanedUpdates = (parsed.updates ?? [])
        .map((item) => {
          const rates = {
            1: sanitizeRate(item.rates?.year1),
            2: sanitizeRate(item.rates?.year2),
            3: sanitizeRate(item.rates?.year3),
            4: sanitizeRate(item.rates?.year4),
            5: sanitizeRate(item.rates?.year5),
          };
          const hasAny = Object.values(rates).some((v) => v !== null);
          if (!hasAny) return null;
          return {
            bankId: normalizeBankId(item.bankId, item.detectedBankName),
            detectedBankName: item.detectedBankName || "Unknown bank",
            checkedDate: sanitizeDate(item.checkedDate),
            rates,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      if (!parsed.foundGicRates || cleanedUpdates.length === 0) {
        res.json({
          foundGicRates: false,
          summaryNote:
            parsed.summaryNote ||
            "No GIC rates were found in that text. Make sure the paragraph or table includes GIC percentages.",
          updates: [],
        });
        return;
      }

      res.json({
        foundGicRates: true,
        summaryNote:
          parsed.summaryNote ||
          "Picked out non-cashable GIC rates. Please check each number before saving.",
        updates: cleanedUpdates,
      });
    } catch (err) {
      const mapped = mapGeminiError(
        err,
        "Could not read those rates right now. Please try again or edit them by hand."
      );
      res.status(mapped.status).json({ error: mapped.error });
    }
  });

  app.post("/api/ask-gic", async (req, res) => {
    const rawQuestion = req.body?.question;
    const rawContext = req.body?.pastedContext;
    const currentBanks = req.body?.currentBanks;

    if (typeof rawQuestion !== "string" || rawQuestion.trim().length < 2) {
      res.status(400).json({
        error: "Please type a question about GICs or the text you pasted.",
      });
      return;
    }

    if (process.env.ENABLE_AI_QA !== "true") {
      res.json({
        disabled: true,
        answer:
          "Sorry, this function is limited by the builder's token limit. Please ask the builder for activation.",
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "The AI assistant is not switched on because GEMINI_API_KEY is not configured in Settings > Secrets.",
      });
      return;
    }

    const question = rawQuestion.trim().slice(0, 2000);
    const pastedContext =
      typeof rawContext === "string" ? rawContext.trim().slice(0, 30000) : "";

    const banksSummary = Array.isArray(currentBanks)
      ? currentBanks
          .slice(0, 6)
          .map(
            (b: {
              name?: string;
              checkedDate?: string;
              rates?: Record<string, number>;
            }) =>
              `${b.name ?? "Bank"} (checked ${b.checkedDate ?? "unknown"}): 1Y ${b.rates?.["1"] ?? "?"}%, 2Y ${b.rates?.["2"] ?? "?"}%, 3Y ${b.rates?.["3"] ?? "?"}%, 4Y ${b.rates?.["4"] ?? "?"}%, 5Y ${b.rates?.["5"] ?? "?"}%`
          )
          .join("\n")
      : "";

    try {
      const promptParts = [
        banksSummary
          ? `Current rates in the Perfect Investment table:\n${banksSummary}`
          : "",
        pastedContext
          ? `Additional GIC paragraph/page pasted by the user:\n---\n${pastedContext}\n---`
          : "",
        `User question: ${question}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: promptParts,
        config: {
          systemInstruction:
            "You are a friendly, plain-English Canadian GIC guide inside the Perfect Investment app. " +
            "Answer the user's question clearly in 2 to 5 short, easy-to-read sentences without financial jargon. " +
            "Base any rate comparisons strictly on the user's current rate table and any pasted paragraph provided; never invent bank rates. " +
            "If the user asks about something not covered in their pasted text, say so plainly and remind them to confirm final terms with their bank.",
        },
      });

      const answer = (response.text ?? "").trim();
      if (!answer) {
        res.status(502).json({
          error: "The AI returned an empty answer. Please try asking again.",
        });
        return;
      }

      res.json({ answer });
    } catch (err) {
      const mapped = mapGeminiError(
        err,
        "Could not answer that question right now. Please try again in a moment."
      );
      res.status(mapped.status).json({ error: mapped.error });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build files not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Perfect Investment running on http://localhost:${PORT}`);
  });
}

startServer();
