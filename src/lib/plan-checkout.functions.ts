import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { checkPlanPayment, createPlanPix } from "./plan-checkout.server";

export const startPlanPix = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    plan: z.string().regex(/^[a-z0-9_]+$/).max(40),
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(255),
    cpf: z.string().regex(/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/),
    phone: z.string().max(20),
  }).parse(d))
  .handler(async ({ data }) => createPlanPix({ ...data, requestHost: getRequestHeader("host") ?? "" }));

export const checkPlanPix = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => ({ status: await checkPlanPayment(data.id) }));
