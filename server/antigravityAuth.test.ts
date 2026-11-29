import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  app: { name: "test-app" },
  getApps: vi.fn(),
  getAuth: vi.fn(),
  verifyIdToken: vi.fn(),
  getAdminFirestore: vi.fn(),
}));

vi.mock("firebase-admin/app", () => ({ getApps: mocks.getApps }));
vi.mock("firebase-admin/auth", () => ({ getAuth: mocks.getAuth }));
vi.mock("./firestore", () => ({ getAdminFirestore: mocks.getAdminFirestore }));

import { assertVerifiedAntigravityUser } from "./antigravityAuth";

function request(token?: string) {
  return { headers: { authorization: token ? `Bearer ${token}` : undefined } } as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getApps.mockReturnValue([mocks.app]);
  mocks.getAuth.mockReturnValue({ verifyIdToken: mocks.verifyIdToken });
  mocks.verifyIdToken.mockResolvedValue({ uid: "firebase-user-a" });
});

describe("Antigravity Firebase authorization", () => {
  it("requires a Firebase bearer token", async () => {
    await expect(assertVerifiedAntigravityUser(request(), "firebase-user-a")).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.verifyIdToken).not.toHaveBeenCalled();
  });

  it("verifies token signature and revocation status through Firebase Admin", async () => {
    await assertVerifiedAntigravityUser(request("signed-id-token"), "firebase-user-a");
    expect(mocks.verifyIdToken).toHaveBeenCalledWith("signed-id-token", true);
  });

  it("rejects a valid token that belongs to a different Hanna identity", async () => {
    mocks.verifyIdToken.mockResolvedValue({ uid: "firebase-user-b" });
    await expect(assertVerifiedAntigravityUser(request("signed-id-token"), "firebase-user-a")).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("fails closed when Firebase Admin is not configured", async () => {
    mocks.getApps.mockReturnValue([]);
    mocks.getAdminFirestore.mockReturnValue(null);
    await expect(assertVerifiedAntigravityUser(request("unverified"), "firebase-user-a")).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });

  it("rejects invalid or revoked credentials without leaking provider errors", async () => {
    mocks.verifyIdToken.mockRejectedValue(new Error("private upstream verification details"));
    await expect(assertVerifiedAntigravityUser(request("invalid-token"), "firebase-user-a")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      message: "Firebase session could not be verified. Sign in again.",
    });
  });
});
