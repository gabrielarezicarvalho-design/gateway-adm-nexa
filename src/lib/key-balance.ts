import { z } from "zod";

export const tokenLimitSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable();
export const keyBalanceSchema = z.object({
  token_limit: tokenLimitSchema,
  total_tokens: z.number().nonnegative(),
  input_tokens: z.number().nonnegative(),
  output_tokens: z.number().nonnegative(),
  remaining_tokens: z.number().nonnegative().nullable(),
  messages_count: z.number().nonnegative(),
  expires_at: z.string().nullable(),
  last_used_at: z.string().nullable(),
  started_at: z.string().nullable(),
  checked_at: z.string(),
});
export type KeyBalance = z.infer<typeof keyBalanceSchema>;