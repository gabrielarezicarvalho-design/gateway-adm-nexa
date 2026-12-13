// @vitest-environment node
import { describe, expect, it } from "vitest";
import { AUXILIARY_BILLING, AuxiliaryInputError, auxiliaryOperations, imagesBodySchema, isPublicWebUrl, readAuxiliaryRequest, searchBodySchema, speechBodySchema, webFetchBodySchema } from "@/lib/auxiliary-services";
import { gatewayOperation } from "@/lib/gateway-validation";

const json = (body: unknown) => new Request("https://gateway.invalid", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
describe("preparation of separately billed services", () => {
  it("keeps services separate from token allowances", () => { expect(AUXILIARY_BILLING).toBe("separate-packages"); });
  it.each(Object.entries(auxiliaryOperations))("reserves only POST for %s", (path, operation) => {
    expect(gatewayOperation(path, "POST")).toEqual(operation);
    expect(gatewayOperation(path, "GET")).toBeNull();
  });
  it("does not allow arbitrary provider routes", () => {
    expect(gatewayOperation("v1/audio/voices", "POST")).toBeNull();
    expect(gatewayOperation("v1/web/admin", "POST")).toBeNull();
  });
  it("validates a search without accepting provider override or secrets", () => {
    expect(searchBodySchema.parse({ model: "search-combo", query: "novidades", max_results: 5 }).query).toBe("novidades");
    expect(searchBodySchema.safeParse({ model: "search-combo", query: " " }).success).toBe(false);
    expect(searchBodySchema.safeParse({ model: "search-combo", query: "q", provider: "other", api_key: "secret" }).success).toBe(false);
  });
  it.each(["http://example.com", "https://127.0.0.1", "https://2130706433", "https://0x7f000001", "https://[::1]", "https://169.254.169.254", "https://localhost", "https://api.internal", "https://user:password@example.com", "https://example.com:8080"])("rejects unsafe fetch URL %s", (url) => {
    expect(isPublicWebUrl(url)).toBe(false);
    expect(webFetchBodySchema.safeParse({ model: "fetch-combo", url }).success).toBe(false);
  });
  it("accepts a public HTTPS page without fetching it locally", () => {
    expect(webFetchBodySchema.parse({ model: "fetch-combo", url: "https://example.com/article", format: "markdown" }).url).toBe("https://example.com/article");
  });
  it("validates image and speech inputs without permitting streaming or missing content", () => {
    expect(imagesBodySchema.parse({ model: "image-combo", prompt: "cidade", n: 1 }).prompt).toBe("cidade");
    expect(imagesBodySchema.safeParse({ model: "image-combo" }).success).toBe(false);
    expect(imagesBodySchema.safeParse({ model: "image-combo", prompt: "cidade", stream: true }).success).toBe(false);
    expect(speechBodySchema.parse({ model: "voice-combo", input: "Olá", voice: "alloy" }).input).toBe("Olá");
    expect(speechBodySchema.safeParse({ model: "voice-combo", input: "" }).success).toBe(false);
  });
  it("reads JSON and rejects unsupported content types", async () => {
    expect((await readAuxiliaryRequest(json({ model: "voice-combo", input: "Olá" }), "v1/audio/speech")).body["input"]).toBe("Olá");
    await expect(readAuxiliaryRequest(new Request("https://gateway.invalid", { method: "POST", body: "{}" }), "v1/search")).rejects.toBeInstanceOf(AuxiliaryInputError);
  });
  it("limits actual bytes even without a declared content length", async () => {
    await expect(readAuxiliaryRequest(json({ model: "image-combo", prompt: "x".repeat(4_000_001) }), "v1/images/generations")).rejects.toMatchObject({ status: 413 });
  });
  it("parses audio uploads and leaves the file separate from fields", async () => {
    const form = new FormData();
    form.set("model", "transcribe-combo"); form.set("file", new Blob([new Uint8Array(2048)], { type: "audio/wav" }), "recording.wav"); form.set("temperature", "0");
    const parsed = await readAuxiliaryRequest(new Request("https://gateway.invalid", { method: "POST", body: form }), "v1/audio/transcriptions");
    expect(parsed.body).toEqual({ model: "transcribe-combo", temperature: 0 }); expect(parsed.file?.size).toBe(2048);
    expect(parsed.body).not.toHaveProperty("file");
  });
  it.each(["empty", "duplicate", "unsupported", "secret"])("rejects %s audio upload", async (kind) => {
    const form = new FormData(); form.set("model", "transcribe-combo");
    form.set("file", new Blob([new Uint8Array(kind === "empty" ? 10 : 2048)]), kind === "unsupported" ? "payload.exe" : "recording.wav");
    if (kind === "duplicate") form.append("model", "other");
    if (kind === "secret") form.set("api_key", "secret");
    await expect(readAuxiliaryRequest(new Request("https://gateway.invalid", { method: "POST", body: form }), "v1/audio/transcriptions")).rejects.toMatchObject({ status: 400 });
  });
});