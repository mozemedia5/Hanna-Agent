import { getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { TRPCError } from "@trpc/server";
import type { IncomingMessage } from "node:http";
import { getAdminFirestore } from "./firestore";

/** Verify the caller's Firebase ID token cryptographically, independently of the legacy Hanna context parser. */
export async function assertVerifiedAntigravityUser(req: IncomingMessage, expectedUid: string | undefined): Promise<void> {
  const authorization = req.headers.authorization;
  const match = typeof authorization === "string" ? /^Bearer\s+(.+)$/i.exec(authorization) : null;
  if (!expectedUid || !match?.[1]) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in with Firebase before using Antigravity." });
  }

  let app = getApps()[0];
  if (!app) {
    // This also initializes Firebase Admin from the server-side service-account configuration.
    getAdminFirestore();
    app = getApps()[0];
  }
  if (!app) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Firebase Admin credentials are required to verify Antigravity requests." });
  }

  try {
    const decoded = await getAuth(app).verifyIdToken(match[1], true);
    if (decoded.uid !== expectedUid) throw new Error("Firebase user mismatch");
  } catch {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Firebase session could not be verified. Sign in again." });
  }
}
