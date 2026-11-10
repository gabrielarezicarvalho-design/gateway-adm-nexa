import { describe, expect, it } from "vitest";
import { isApprovedPanelRole } from "@/lib/panel-access";
import { passwordChangeSchema } from "@/lib/password-validation";

describe("acesso restrito ao painel", () => {
  it("permite apenas os papéis atribuídos às duas contas aprovadas", () => {
    expect(isApprovedPanelRole("admin")).toBe(true);
    expect(isApprovedPanelRole("user")).toBe(true);
    expect(isApprovedPanelRole(undefined)).toBe(false);
    expect(isApprovedPanelRole("visitor")).toBe(false);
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