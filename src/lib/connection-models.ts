type ProviderModel = { id?: string; name?: string; owned_by?: string };

export function usesComboCatalog(connection: { name: string; base_url: string }) {
  return /(?:9router|novrouter)/i.test(connection.name) || /(?:9router|novrouter)/i.test(new URL(connection.base_url).hostname);
}

export function extractConnectionModels(payload: { data?: ProviderModel[]; models?: ProviderModel[] }, combosOnly: boolean) {
  const entries = payload.data ?? payload.models ?? [];
  return [...new Set(entries
    .filter((entry) => !combosOnly || entry.owned_by === "combo")
    .map((entry) => entry.id || entry.name || "")
    .filter(Boolean))].sort();
}