import { z } from "zod";

export const REDACTED = "[MASCARADO]";
const publicTokenFields = new Set(["maxtokens", "maxoutputtokens", "maxcompletiontokens", "inputtokens", "outputtokens", "prompttokens", "completiontokens", "totaltokens", "tokenlimit", "budgettokens", "counttokens", "tokenizer"]);
const sensitiveField = (key: string) => {
  const name = key.toLowerCase().replace(/[^a-z0-9]/g, "");
  return !publicTokenFields.has(name) && (/(password|passwd|passphrase|secret|authorization|cookie|credential|signature)/.test(name) || /(?:token|key)$/.test(name) || name === "apikey" || name === "xapikey");
};

/** Safe for incomplete pasted JSON too; no credentials are saved in component state. */
export function maskDiagnosticText(text: string): string {
  return text
    .replace(/^(\s*(?:authorization|cookie|set-cookie|x-api-key)\s*:\s*).*$/gim, `$1${REDACTED}`)
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/g, REDACTED)
    .replace(/\b(?:sk-[a-zA-Z0-9_-]+|gw_live_[a-zA-Z0-9_-]+|sb_(?:secret|publishable)_[a-zA-Z0-9_-]+)\b/g, REDACTED)
    .replace(/\beyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/g, REDACTED)
    .replace(/\b(Bearer|Basic)\s+[^\s"'`,;\\]+/gi, `$1 ${REDACTED}`)
    .replace(/(https?:\/\/)[^\s/@:]+:[^\s/@]+@/gi, `$1${REDACTED}@`)
    .replace(/(["']?(?:api[_-]?key|x-api-key|access[_-]?token|refresh[_-]?token|password|passwd|secret|client[_-]?secret|authorization|cookie|set-cookie)["']?\s*[:=]\s*)("(?:\\.|[^"\\])*"|'[^']*'|[^\s,;}]+)/gi, (_all, prefix: string, value: string) => `${prefix}${value.startsWith('"') ? JSON.stringify(REDACTED) : value.startsWith("'") ? `'${REDACTED}'` : REDACTED}`)
    .replace(/data:[^;\s]+;base64,[a-zA-Z0-9+/=]+/g, "[MIDIA_REMOVIDA]");
}

export function maskDiagnosticValue(value: unknown, depth = 0): unknown {
  if (depth > 40) throw new Error("O payload tem níveis demais de conteúdo.");
  if (Array.isArray(value)) return value.map((item) => maskDiagnosticValue(item, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [maskDiagnosticText(key), sensitiveField(key) ? REDACTED : key === "data" && typeof item === "string" && item.length > 200 ? "[MIDIA_REMOVIDA]" : maskDiagnosticValue(item, depth + 1)]));
  if (typeof value === "string") {
    // Payloads sometimes contain another serialized request inside a string.
    if (/^\s*[\[{]/.test(value)) {
      try { return JSON.stringify(maskDiagnosticValue(JSON.parse(value), depth + 1)); } catch { /* Ordinary text remains text. */ }
    }
    return maskDiagnosticText(value);
  }
  return value;
}

export function maskPayloadDraft(text: string): string {
  try { return JSON.stringify(maskDiagnosticValue(JSON.parse(text)), null, 2); }
  catch { return maskDiagnosticText(text); }
}

export const diagnosticInputSchema = z.object({
  status: z.literal(400),
  provider: z.string().trim().min(1, "Informe o fornecedor.").max(120),
  endpoint: z.enum(["/v1/messages", "/v1/chat/completions", "/v1/responses"]),
  error: z.string().trim().min(1, "Informe o erro recebido.").max(8000),
  payload: z.string().trim().min(1, "Informe o payload JSON.").max(60000),
});
export type DiagnosticInput = z.infer<typeof diagnosticInputSchema>;

export function validateDiagnosticInput(input: unknown): DiagnosticInput {
  const parsed = diagnosticInputSchema.safeParse(input);
  if (!parsed.success) throw new Error("Dados do diagnóstico inválidos. Informe um erro 400 e um payload JSON dentro dos limites.");
  return prepareDiagnostic(parsed.data);
}

export function prepareDiagnostic(input: DiagnosticInput): DiagnosticInput {
  const valid = diagnosticInputSchema.parse(input);
  let payload: unknown;
  try { payload = JSON.parse(valid.payload); } catch { throw new Error("O payload precisa ser um JSON válido."); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("O payload precisa ser um objeto JSON.");
  return { ...valid, provider: maskDiagnosticText(valid.provider), error: maskDiagnosticText(valid.error), payload: JSON.stringify(maskDiagnosticValue(payload), null, 2) };
}

export const diagnosticResultSchema = z.object({
  summary: z.string().min(1).max(4000),
  findings: z.array(z.object({ field: z.string().max(300), reason: z.string().max(2000), correction: z.string().max(2000), certainty: z.enum(["confirmed", "probable"]) })).max(15),
  correctedPayload: z.string().max(60000),
  missingEvidence: z.array(z.string().max(1000)).max(10),
});
export type DiagnosticResult = z.infer<typeof diagnosticResultSchema>;
export type DiagnosticResponse = { ok: true; result: DiagnosticResult; reference: string | null } | { ok: false; error: string; reference: string | null };