import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { useClientUser } from "@/nexa-cloud/client/useClientUser";

const auth = vi.hoisted(() => ({ getSession: vi.fn(), onAuthStateChange: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));

describe("customer session presentation", () => {
  it("restores a signed-in customer and reacts immediately to sign-out", async () => {
    const user = { id: "customer-session-test", email: "customer@example.com" };
    let notify: ((event: string, session: { user: typeof user } | null) => void) | undefined;
    const unsubscribe = vi.fn();
    auth.getSession.mockResolvedValue({ data: { session: { user } } });
    auth.onAuthStateChange.mockImplementation((callback) => {
      notify = callback;
      return { data: { subscription: { unsubscribe } } };
    });
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result, unmount } = renderHook(useClientUser, { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.user?.id).toBe("customer-session-test");
    act(() => notify?.("SIGNED_OUT", null));
    expect(result.current.user).toBeNull();
    act(() => notify?.("SIGNED_IN", { user }));
    expect(result.current.user?.id).toBe("customer-session-test");
    unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});