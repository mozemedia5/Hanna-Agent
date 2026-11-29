import crypto from "node:crypto";

/**
 * Authorizes only the server-side scheduler contract. Query-string secrets and
 * spoofable scheduler headers are intentionally not accepted.
 */
export function isAuthorizedCronRequest(
  authorizationHeader: string | undefined,
  configuredSecret: string | undefined
): boolean {
  const secret = configuredSecret?.trim() || "";
  const authorization = authorizationHeader?.trim() || "";
  const prefix = "Bearer ";
  if (!secret || !authorization.startsWith(prefix)) return false;

  const supplied = authorization.slice(prefix.length).trim();
  const expected = Buffer.from(secret, "utf8");
  const actual = Buffer.from(supplied, "utf8");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
