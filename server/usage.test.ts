import { afterEach, describe, expect, it } from "vitest";
import { consumeDailyTokens, getDailyQuota, resetUsageForTests, settleDailyTokenReservation } from "./usage";

afterEach(() => resetUsageForTests());

describe("daily token reservation settlement", () => {
  it("reconciles a successful bounded task against reported usage", () => {
    expect(consumeDailyTokens("user-a", 2_000, "lite").allowed).toBe(true);
    const settled = settleDailyTokenReservation("user-a", "task-a", 2_000, 735, "lite");
    expect(settled.used).toBe(735);
    expect(getDailyQuota("user-a", "lite").remaining).toBe(1_765);
  });

  it("keeps the full reservation when the provider does not report usage", () => {
    expect(consumeDailyTokens("user-a", 2_000, "lite").allowed).toBe(true);
    const settled = settleDailyTokenReservation("user-a", "task-a", 2_000, undefined, "lite");
    expect(settled.used).toBe(2_000);
  });

  it("refunds an unsuccessful provider submission", () => {
    expect(consumeDailyTokens("user-a", 2_000, "lite").allowed).toBe(true);
    const settled = settleDailyTokenReservation("user-a", "task-a", 2_000, 0, "lite");
    expect(settled.used).toBe(0);
    expect(getDailyQuota("user-a", "lite").remaining).toBe(2_500);
  });

  it("does not permit a task to settle beyond its reservation", () => {
    expect(consumeDailyTokens("user-a", 256, "lite").allowed).toBe(true);
    expect(settleDailyTokenReservation("user-a", "task-a", 256, 500, "lite").used).toBe(256);
  });

  it("settles a reservation only once across repeated status polls", () => {
    expect(consumeDailyTokens("user-a", 2_000, "lite").allowed).toBe(true);
    expect(settleDailyTokenReservation("user-a", "task-a", 2_000, 700, "lite").used).toBe(700);
    expect(settleDailyTokenReservation("user-a", "task-a", 2_000, 0, "lite").used).toBe(700);
  });
});
