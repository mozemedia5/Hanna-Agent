export type HannaTier = "free" | "lite" | "pro" | "max" | "enterprise";
export const DAILY_TOKEN_LIMITS: Record<HannaTier, number> = {
  free: 2500,
  lite: 2500,
  pro: 2500,
  max: 5000,
  enterprise: 20000,
};
type Usage = { day: string; tokens: number };
const usage = new Map<string, Usage>();
const settledReservations = new Set<string>();
const today = () => new Date().toISOString().slice(0, 10);
export function getTierLimit(tier: HannaTier) {
  return DAILY_TOKEN_LIMITS[tier];
}
export function getDailyQuota(uid: string, tier: HannaTier) {
  const key = `${uid}:${tier}`;
  const day = today();
  const current =
    usage.get(key)?.day === day ? usage.get(key)! : { day, tokens: 0 };
  const limit = getTierLimit(tier);
  return {
    used: current.tokens,
    limit,
    remaining: Math.max(0, limit - current.tokens),
    resetAt: `${day}T23:59:59.999Z`,
  };
}

export function consumeDailyTokens(
  uid: string,
  requestedTokens: number,
  tier: HannaTier
) {
  const key = `${uid}:${tier}`;
  const day = today();
  const current =
    usage.get(key)?.day === day ? usage.get(key)! : { day, tokens: 0 };
  const limit = getTierLimit(tier);
  const next = current.tokens + Math.max(1, requestedTokens);
  if (next > limit)
    return {
      allowed: false as const,
      used: current.tokens,
      limit,
      remaining: Math.max(0, limit - current.tokens),
      resetAt: `${day}T23:59:59.999Z`,
    };
  usage.set(key, { day, tokens: next });
  return {
    allowed: true as const,
    used: next,
    limit,
    remaining: limit - next,
    resetAt: `${day}T23:59:59.999Z`,
  };
}

/** Reconcile a prior reservation without allowing this task to exceed its budget. */
export function settleDailyTokenReservation(
  uid: string,
  reservationId: string,
  reservedTokens: number,
  actualTokens: number | undefined,
  tier: HannaTier
) {
  const key = `${uid}:${tier}`;
  const day = today();
  const current = usage.get(key)?.day === day ? usage.get(key)! : { day, tokens: 0 };
  const settlementKey = `${key}:${day}:${reservationId}`;
  if (settledReservations.has(settlementKey)) {
    return { used: current.tokens, limit: getTierLimit(tier), remaining: Math.max(0, getTierLimit(tier) - current.tokens) };
  }
  const reserved = Math.max(0, Math.floor(reservedTokens));
  const actual = actualTokens === undefined
    ? reserved
    : Math.min(reserved, Math.max(0, Math.floor(actualTokens)));
  const settled = Math.max(0, current.tokens - reserved) + actual;
  usage.set(key, { day, tokens: settled });
  settledReservations.add(settlementKey);
  return {
    used: settled,
    limit: getTierLimit(tier),
    remaining: Math.max(0, getTierLimit(tier) - settled),
  };
}

export function resetUsageForTests() {
  usage.clear();
  settledReservations.clear();
}
