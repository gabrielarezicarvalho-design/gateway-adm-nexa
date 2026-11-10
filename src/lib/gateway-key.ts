/** Called only by authenticated server handlers when issuing credentials. */
export function generateGatewayKey() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const body = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `sk-nx-${body}`;
}

/** Legacy credentials still go through the same hash and policy checks. */
export function isGatewayKey(value: string) {
  return /^(?:sk-nx-|gw_live_)[a-f0-9]{48}$/.test(value);
}