import { supabase } from "@/integrations/supabase/client";
import type { UIMessage } from "ai";

export const threadsQuery = {
  queryKey: ["chat-threads"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("chat_threads")
      .select("id, title, updated_at")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return data;
  },
};

export const threadMessagesQuery = (threadId: string) => ({
  queryKey: ["chat-messages", threadId],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("message_id, role, parts, model")
      .eq("thread_id", threadId)
      .order("created_at");
    if (error) throw error;
    return data.map(
      (row) => ({ id: row.message_id, role: row.role, parts: row.parts }) as UIMessage,
    );
  },
});
