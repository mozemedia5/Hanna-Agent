import { describe, expect, it } from "vitest";
import { isAuthorizedCronRequest } from "./cronAuth";

describe("cron authorization", () => {
  it("accepts only the configured bearer secret", () => {
    expect(isAuthorizedCronRequest("Bearer scheduler-secret", "scheduler-secret")).toBe(true);
    expect(isAuthorizedCronRequest("bearer scheduler-secret", "scheduler-secret")).toBe(false);
    expect(isAuthorizedCronRequest("Bearer wrong-secret", "scheduler-secret")).toBe(false);
  });

  it("rejects missing secrets, query-style values, and spoofable scheduler headers", () => {
    expect(isAuthorizedCronRequest(undefined, "scheduler-secret")).toBe(false);
    expect(isAuthorizedCronRequest("Bearer scheduler-secret", undefined)).toBe(false);
    expect(isAuthorizedCronRequest("scheduler-secret", "scheduler-secret")).toBe(false);
  });
});
