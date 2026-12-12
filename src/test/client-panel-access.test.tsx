import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClientPanelButton } from "@/nexa-cloud/client/ClientPanelButton";

const check = vi.hoisted(() => vi.fn());
vi.mock("@/lib/panel-access.functions", () => ({ checkPanelAccess: check }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => check }));
vi.mock("@/nexa-cloud/lib/i18n", () => ({ useLang: () => ({ t: (text: string) => text }) }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => <a href={to} {...props}>{children}</a> }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

function mount(userId: string, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return { client, ...render(<QueryClientProvider client={client}><ClientPanelButton userId={userId} /></QueryClientProvider>) };
}

describe("client administrative shortcut permissions", () => {
  it("allows Gabriel's sales account only after server authorization", async () => {
    check.mockResolvedValue({ allowed: true });
    mount("02aefc9b-638f-401a-99e7-276b9052216b");
    expect(screen.queryByRole("link")).toBeNull();
    await waitFor(() => expect(screen.getByRole("link").getAttribute("href")).toBe("/painel"));
  });
  it("does not give ordinary customers the administrative shortcut", async () => {
    check.mockResolvedValue({ allowed: false });
    const { client } = mount("customer");
    await waitFor(() => expect(client.getQueryData(["client-panel-access", "customer"])).toEqual({ allowed: false }));
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("fails closed if authorization cannot be verified", async () => {
    check.mockRejectedValue(new Error("Unavailable"));
    const { client } = mount("customer");
    await waitFor(() => expect(client.getQueryState(["client-panel-access", "customer"])?.status).toBe("error"));
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("never reuses an administrator's cached permission for another account", async () => {
    check.mockResolvedValue({ allowed: false });
    const client = new QueryClient();
    client.setQueryData(["client-panel-access", "admin"], { allowed: true });
    mount("customer", client);
    await waitFor(() => expect(client.getQueryData(["client-panel-access", "customer"])).toEqual({ allowed: false }));
    expect(screen.queryByRole("link")).toBeNull();
  });
});