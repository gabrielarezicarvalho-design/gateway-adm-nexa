import { describe, expect, it } from "vitest";
import { canOpenHomePanel, isApprovedPanelRole } from "@/lib/panel-access";
import { passwordChangeSchema } from "@/lib/password-validation";

describe("acesso restrito ao painel", () => {
  it("libera o botão inicial apenas para suporte@nexapro.site com papel admin", () => {
    expect(canOpenHomePanel("suporte@nexapro.site", ["admin"])).toBe(true);
    expect(canOpenHomePanel("suporte@nexapro.site", ["user"])).toBe(false);
    expect(canOpenHomePanel("suporte@nexapro.site", [])).toBe(false);
  });
  it("não libera o botão inicial para outras contas ou visitantes", () => {
    expect(canOpenHomePanel("suportezirionai@gmail.com", ["admin"])).toBe(false);
    expect(canOpenHomePanel("cliente@example.com", ["user"])).toBe(false);
    expect(canOpenHomePanel(undefined, [])).toBe(false);
  });
  it("permite administradores no painel", () => {
    expect(isApprovedPanelRole("admin")).toBe(true);
    expect(isApprovedPanelRole(undefined)).toBe(false);
    expect(isApprovedPanelRole("visitor")).toBe(false);
  });
  it("clientes não têm acesso ao painel administrativo", () => {
    expect(isApprovedPanelRole("user")).toBe(false);
  });
  it("exige a senha atual para trocar a senha", () => {
    expect(passwordChangeSchema.safeParse({ currentPassword: "", password: "example-new-password", confirmation: "example-new-password" }).success).toBe(false);
  });
  it("exige confirmação igual à nova senha", () => {
    expect(passwordChangeSchema.safeParse({ currentPassword: "example-old-password", password: "example-new-password", confirmation: "different-password" }).success).toBe(false);
  });
  it("aceita uma troca válida com confirmação", () => {
    expect(passwordChangeSchema.safeParse({ currentPassword: "example-old-password", password: "example-new-password", confirmation: "example-new-password" }).success).toBe(true);
  });
});