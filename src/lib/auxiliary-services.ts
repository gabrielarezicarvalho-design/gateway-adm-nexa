import { z } from "zod";

/** Separate paid services: never reinterpret provider dollars, characters or seconds as tokens. */
export const AUXILIARY_BILLING = "separate-packages";
export const AUXILIARY_UNAVAILABLE = "Este serviço ainda não foi liberado. Ele exige um modelo compatível e um pacote separado da franquia de tokens.";

export const auxiliaryOperations = {
  "v1/search": { scope: "web", upstream: "/search", needsMessages: false },
  "v1/web/fetch": { scope: "web", upstream: "/web/fetch", needsMessages: false },
  "v1/images/generations": { scope: "images", upstream: "/images/generations", needsMessages: false },
  "v1/audio/speech": { scope: "audio", upstream: "/audio/speech", needsMessages: false },
  "v1/audio/transcriptions": { scope: "audio", upstream: "/audio/transcriptions", needsMessages: false },
} as const;
export type AuxiliaryPath = keyof typeof auxiliaryOperations;
export function isAuxiliaryPath(path: string): path is AuxiliaryPath {
  return Object.prototype.hasOwnProperty.call(auxiliaryOperations, path);
}

const model = z.string().trim().min(1).max(200);
/** Literal private hosts and credentials are rejected; URLs are never fetched by this gateway. */
export function isPublicWebUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return false;
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    // Domain-only input prevents IPv4/IPv6 encodings, loopback and metadata-address requests.
    if (host.includes(":") || /^\[/.test(host) || /^[\d.]+$/.test(host)) return false;
    if (!host.includes(".") || /(?:^|\.)(localhost|local|internal|lan|test|invalid)$/.test(host)) return false;
    return host !== "metadata.google.internal";
  } catch { return false; }
}
const publicUrl = z.string().max(4096).refine(isPublicWebUrl, "Envie uma URL HTTPS pública, sem credenciais.");
export const searchBodySchema = z.object({
  model, query: z.string().trim().min(1).max(10_000),
  max_results: z.number().int().min(1).max(50).optional(),
  search_type: z.enum(["web", "news", "x"]).optional(),
  country: z.string().regex(/^[a-zA-Z]{2}$/).optional(),
  language: z.string().min(2).max(20).optional(),
  time_range: z.string().min(1).max(100).optional(),
  domain_filter: z.array(z.string().min(1).max(253)).max(50).optional(),
}).strict();
export const webFetchBodySchema = z.object({
  model, url: publicUrl, format: z.enum(["markdown", "text", "html"]).optional(),
  max_characters: z.number().int().min(1).max(1_000_000).optional(),
}).strict();
export const imagesBodySchema = z.object({
  model, prompt: z.string().trim().min(1).max(32_000),
  n: z.number().int().min(1).max(4).optional(),
  size: z.string().regex(/^\d{2,4}x\d{2,4}$/).optional(),
  quality: z.enum(["standard", "hd", "low", "medium", "high", "auto"]).optional(),
  style: z.enum(["vivid", "natural"]).optional(),
  response_format: z.enum(["url", "b64_json"]).optional(),
}).strict();
export const speechBodySchema = z.object({
  model, input: z.string().trim().min(1).max(32_000),
  voice: z.string().min(1).max(200).optional(),
  response_format: z.enum(["mp3", "opus", "aac", "flac", "wav", "pcm"]).optional(),
  speed: z.number().min(0.25).max(4).optional(),
}).strict();
const transcriptionFieldsSchema = z.object({
  model, language: z.string().regex(/^[a-z]{2}$/i).optional(),
  prompt: z.string().max(4000).optional(),
  response_format: z.enum(["json", "verbose_json", "text", "srt", "vtt"]).optional(),
  temperature: z.coerce.number().min(0).max(1).optional(),
}).strict();

export class AuxiliaryInputError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

async function boundedBytes(request: Request, limit: number) {
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > limit) throw new AuxiliaryInputError("Requisição muito grande.", 413);
  if (!request.body) throw new AuxiliaryInputError("Envie o conteúdo do pedido.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > limit) { await reader.cancel(); throw new AuxiliaryInputError("Requisição muito grande.", 413); }
      chunks.push(next.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

/** Keep the upload separate from the JSON payload; neither is persisted in request logs. */
export async function readAuxiliaryRequest(request: Request, path: AuxiliaryPath): Promise<{ body: { model: string } & Record<string, unknown>; file?: File }> {
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (path === "v1/audio/transcriptions") {
      if (!contentType.startsWith("multipart/form-data;")) throw new AuxiliaryInputError("Envie o áudio como multipart/form-data.");
      const bytes = await boundedBytes(request, 26_000_000);
      const form = await new Response(bytes, { headers: { "Content-Type": contentType } }).formData();
      const fields: Record<string, string> = {};
      let file: File | undefined;
      const seen = new Set<string>();
      for (const [name, value] of form.entries()) {
        if (seen.has(name)) throw new AuxiliaryInputError("Não repita campos do pedido.");
        seen.add(name);
        if (name === "file" && typeof value !== "string") file = value;
        else if (typeof value === "string" && name !== "file") fields[name] = value;
        else throw new AuxiliaryInputError("Campo de áudio inválido.");
      }
      if (!file || file.size < 1024) throw new AuxiliaryInputError("Envie uma gravação de áudio válida.");
      if (file.size > 25_000_000) throw new AuxiliaryInputError("O áudio excedeu 25 MB.", 413);
      if (!/\.(mp3|mp4|mpeg|mpga|m4a|wav|webm|ogg|flac)$/i.test(file.name)) throw new AuxiliaryInputError("Formato de áudio não aceito.");
      if (file.type && !file.type.startsWith("audio/") && !["video/webm", "video/mp4", "application/octet-stream"].includes(file.type)) throw new AuxiliaryInputError("Tipo de arquivo não aceito.");
      return { body: transcriptionFieldsSchema.parse(fields), file };
    }
    if (!/^application\/json(?:;|$)/i.test(contentType)) throw new AuxiliaryInputError("Envie o pedido como JSON.");
    const bytes = await boundedBytes(request, 4_000_000);
    const raw: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const schema = path === "v1/search" ? searchBodySchema : path === "v1/web/fetch" ? webFetchBodySchema : path === "v1/images/generations" ? imagesBodySchema : speechBodySchema;
    return { body: schema.parse(raw) };
  } catch (error) {
    if (error instanceof AuxiliaryInputError) throw error;
    throw new AuxiliaryInputError("Requisição inválida.");
  }
}