import { z } from "zod";

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Informe sua senha atual."),
  password: z.string().min(8, "A nova senha deve ter pelo menos 8 caracteres."),
  confirmation: z.string(),
}).refine((data) => data.password === data.confirmation, {
  message: "As novas senhas não coincidem.", path: ["confirmation"],
}).refine((data) => data.password !== data.currentPassword, {
  message: "Escolha uma senha diferente da atual.", path: ["password"],
});