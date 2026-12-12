import { createServerFn } from "@tanstack/react-start";
import { requirePanelAccess } from "./panel-access.functions";
import { validateDiagnosticInput } from "./gateway-diagnostic";

export const analyzeGatewayError = createServerFn({ method: "POST" })
  .middleware([requirePanelAccess])
  .inputValidator(validateDiagnosticInput)
  .handler(async ({ data }) => {
    const { runGatewayDiagnostic } = await import("./gateway-diagnostic.server");
    return runGatewayDiagnostic(data);
  });