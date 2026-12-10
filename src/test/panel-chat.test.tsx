import { fireEvent, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatWorkspaceProps } from "@/components/gateway/ChatWorkspace";
import { PanelChat } from "@/components/gateway/PanelChat";

const mocks = vi.hoisted(() => ({ loadMessages: vi.fn(), workspace: vi.fn() }));
vi.mock("@/lib/chat-queries", () => ({
  threadMessagesQuery: (id: string) => ({ queryKey: ["chat-messages", id], queryFn: () => mocks.loadMessages(id) }),
}));
vi.mock("@/components/gateway/ChatWorkspace", () => ({
  ChatWorkspace: (props: ChatWorkspaceProps) => {
    mocks.workspace(props);
    return <><button onClick={() => props.onThreadChange?.("thread-one")}>Select</button><button onClick={() => props.onThreadChange?.(undefined)}>Clear</button></>;
  },
}));

describe("Panel chat selection", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("loads selected saved messages into the embedded workspace", async () => {
    const messages = [{ id: "saved-message", role: "assistant", parts: [{ type: "text", text: "Saved response" }] }];
    mocks.loadMessages.mockResolvedValue(messages);
    const view = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PanelChat /></QueryClientProvider>);
    expect(mocks.loadMessages).not.toHaveBeenCalled();
    fireEvent.click(view.getByRole("button", { name: "Select" }));
    await waitFor(() => expect(mocks.workspace).toHaveBeenLastCalledWith(expect.objectContaining({ embedded: true, threadId: "thread-one", initialMessages: messages })));
    expect(mocks.loadMessages).toHaveBeenCalledWith("thread-one");
    view.unmount();
  });
  it("clears the active conversation without reusing its saved messages", async () => {
    mocks.loadMessages.mockResolvedValue([{ id: "saved-message", role: "user", parts: [] }]);
    const view = render(<QueryClientProvider client={new QueryClient()}><PanelChat /></QueryClientProvider>);
    fireEvent.click(view.getByRole("button", { name: "Select" }));
    await waitFor(() => expect(mocks.workspace).toHaveBeenLastCalledWith(expect.objectContaining({ threadId: "thread-one" })));
    fireEvent.click(view.getByRole("button", { name: "Clear" }));
    expect(mocks.workspace).toHaveBeenLastCalledWith(expect.objectContaining({ embedded: true, initialMessages: [] }));
    expect(mocks.workspace.mock.lastCall?.[0]).not.toHaveProperty("threadId");
    view.unmount();
  });
});