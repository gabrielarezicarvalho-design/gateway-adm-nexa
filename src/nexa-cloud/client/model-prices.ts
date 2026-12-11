// Official list prices (USD per 1M tokens), checked 2026-12-11 on Anthropic and OpenAI pricing pages.
export const USD_BRL = 5.75; // dólar comercial em 11/12/2026

export interface ModelPrice { input: number; output: number }

export const MODEL_PRICES: Record<string, ModelPrice> = {
  "claude-fable-5-2": { input: 8, output: 40 },
  "claude-fable-5-1": { input: 10, output: 50 },
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "gpt-6-astra": { input: 10, output: 50 },
  "gpt-6-sol": { input: 2, output: 10 },
  "gpt-6-terra": { input: 1, output: 5 },
  "gpt-6-luna": { input: 0.1, output: 0.5 },
};

export function modelPrice(id: string): ModelPrice | null {
  return MODEL_PRICES[id.toLowerCase()] ?? null;
}

export const brl = (usd: number) => (usd * USD_BRL).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const usd = (v: number) => `$${v.toFixed(2)} USD`;
