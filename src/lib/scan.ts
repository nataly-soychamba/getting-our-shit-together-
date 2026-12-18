import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { CATEGORIES } from "./constants";

export const ScannedExpense = z.object({
  date: z.string().describe("YYYY-MM-DD, or empty string if not visible"),
  description: z.string().describe("Merchant or short description, e.g. 'Pão de Açúcar'"),
  amount: z.number().describe("Total paid, positive number, in the receipt's currency"),
  currency: z.string().describe("ISO code: BRL, USD, PEN, EUR..."),
  category: z.enum(CATEGORIES),
  kind: z.enum(["variable", "fixed", "other"]),
});

const ScanResult = z.object({
  expenses: z.array(ScannedExpense),
  note: z.string().describe("Anything unclear the person should double-check; empty string if none"),
});
export type ScanResult = z.infer<typeof ScanResult>;

const SYSTEM = `You read photos of receipts, invoices, bank/card app screenshots (Nubank, Itaú, Chase...) and \
delivery app orders for a couple who split household expenses. Extract every separate purchase shown.

Rules:
- One entry per purchase. A single receipt is one entry with its final total (after discounts, including tips/fees), not one per item.
- A screenshot listing several transactions gives one entry per transaction. Skip refunds, transfers between the two of them, bill payments of the card itself, and declined transactions.
- Brazilian formats use comma decimals (R$ 1.234,56 = 1234.56). Brazilian receipts are BRL unless stated otherwise.
- Dates: use the purchase date. If the year is missing, use the year that makes the date closest to, and not after, today's date.
- Category: pick the closest option. iFood/Rappi orders are "Ifood". Supermarkets, bakeries for groceries, pharmacies for household items are "Groceries". Vet, pet shop, grooming are "Pets". Uber/99/taxi are "Transportation".
- kind: "fixed" only for recurring bills (rent, internet, phone, subscriptions, cleaning lady); otherwise "variable".
- Never invent numbers. If the total is unreadable, leave that purchase out and say so in note.`;

export async function scanReceipts(
  images: { data: string; mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" }[],
  today: string,
  hint?: string,
): Promise<ScanResult> {
  const client = new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    output_config: { format: betaZodOutputFormat(ScanResult) },
    messages: [
      {
        role: "user",
        content: [
          ...images.map((img) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: img.mediaType, data: img.data },
          })),
          {
            type: "text",
            text: `Today is ${today}.${hint ? ` Extra context from us: ${hint}` : ""} Extract the expenses.`,
          },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude couldn't read this image. Please enter the expense by hand.");
  }
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new Error("Couldn't read the receipt. Try a clearer photo or fewer receipts at once.");
  }
  return response.parsed_output;
}
