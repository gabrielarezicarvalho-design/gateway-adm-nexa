import { maskDiagnosticText, maskPayloadDraft, REDACTED } from "./gateway-diagnostic";

export interface RequestFailure {
  cause: string;
  raw_response: string | null;
  truncated: boolean;
}
export const FAILURE_CAPTURE_LIMIT = 65_536;
export const FAILURE_DISPLAY_LIMIT = 16_384;

export function failureCause(status: number, upstreamStatus: number | null): string {
  if (status === 499) return "O cliente interrompeu a chamada.";
  if (status === 504) return "O prazo de espera do membro do combo foi esgotado antes de uma resposta utilizável.";
  if (upstreamStatus !== null && upstreamStatus >= 400) return `O fornecedor recusou a chamada com HTTP ${upstreamStatus}. Consulte a resposta para identificar o motivo informado.`;
  if (upstreamStatus !== null && upstreamStatus < 400) return "O fornecedor aceitou a chamada, mas a resposta não foi concluída ou validada. A causa específica não foi registrada.";
  return "A chamada falhou antes de uma resposta utilizável do fornecedor. A causa específica não foi registrada.";
}

/** Mask before clipping. Known credentials also cover opaque provider keys. */
export function sanitizeFailure(failure: RequestFailure, secrets: string[] = []): RequestFailure {
  const mask = (text: string) => {
    for (const secret of secrets) {
      if (secret) text = text.split(secret).join(REDACTED);
    }
    return maskDiagnosticText(maskPayloadDraft(text));
  };
  const raw = failure.raw_response === null ? null : mask(failure.raw_response);
  return {
    cause: mask(failure.cause).slice(0, 2000),
    raw_response: raw === null ? null : raw.slice(0, FAILURE_DISPLAY_LIMIT),
    truncated: failure.truncated || (raw?.length ?? 0) > FAILURE_DISPLAY_LIMIT,
  };
}

/** Read only a bounded error body, with its own deadline; never stall fallback. */
export async function readFailureResponse(response: Response): Promise<{ raw_response: string | null; truncated: boolean }> {
  if (!response.body) return { raw_response: null, truncated: false };
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let raw = "", truncated = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => { timer = setTimeout(() => { truncated = true; void reader.cancel().catch(() => {}); resolve(null); }, 2000); });
  try {
    while (true) {
      const part = await Promise.race([reader.read(), deadline]);
      if (!part || part.done) break;
      raw += decoder.decode(part.value, { stream: true });
      if (raw.length >= FAILURE_CAPTURE_LIMIT) { truncated = true; break; }
    }
    raw += decoder.decode();
  } catch { truncated = true; }
  finally { clearTimeout(timer); void reader.cancel().catch(() => {}); }
  return { raw_response: raw || null, truncated };
}
