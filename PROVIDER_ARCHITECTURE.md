# Provider architecture

Hanna keeps provider credentials out of browser code and client-side configuration. The Settings workspace submits a user-provided key to a protected tRPC procedure. The server encrypts the value with AES-256-GCM using the server-side `HANNA_ENCRYPTION_KEY`, stores only the encrypted payload and a safe key hint, and returns masked metadata. Raw keys are never returned by list procedures.

The routing layer is isolated in `server/hannaRouting.ts`, and provider adapters can be introduced without rewriting the UI. The initial provider catalog includes Gemini, OpenAI, Anthropic, Llama/Groq, Cloudinary, and extensible future-provider slots.

When Firebase is connected, replace the persistence functions in `server/providerDb.ts` with Firebase Admin SDK calls. Keep the same server-only contract: authenticate the user with Firebase Auth, encrypt or use a managed server-side secret store, authorize access by user ID, and return only masked metadata. Cloudinary and other media services should be called from backend adapters, never from client-side components. Provider-specific API calls should remain behind a common adapter interface so Hanna can select a capability and provider without exposing credentials to browser bundles.

The current UI supports connection state, key entry, save, disconnect, provider categories, secure notices, and future-provider extensibility. Authentication is represented by the Firebase auth seam in `client/src/_core/hooks/useAuth.ts` and `server/_core/context.ts`.

## Antigravity coding engine

Hanna's coding engine is a separate protected capability rather than a replacement for normal Gemini chat. `server/antigravity.ts` calls Google's managed Antigravity agent through `@google/genai` and the Gemini Interactions API (`v1beta`). It starts background interactions, polls or cancels them, and resumes a prior interaction using its saved remote environment ID. The selected repository is limited to public HTTPS `github.com/<owner>/<repository>` URLs. Hanna does not pass its GitHub OAuth token to Google, and this release does not create branches, commit, push, open pull requests, or deploy.

The authenticated browser receives only task state and redacted agent output. Before any coding-engine procedure runs, `server/antigravityAuth.ts` verifies the Firebase ID token and revocation state with Firebase Admin Auth and checks that its UID matches Hanna's request context. In production, Firebase Admin credentials and Firestore must be configured; task history fails closed rather than silently using process-local memory. User-supplied Gemini keys continue through Hanna's existing protected credential lookup, while `GEMINI_API_KEY` remains server-only.

Each run is bounded by a maximum 2,000-token Hanna Lite reservation (up to the existing remaining allowance). When Google reports interaction token usage, Hanna settles the reservation against that amount; absent usage metadata, the reservation remains charged, and a failed start/resume refunds it. This uses the repository's existing in-memory daily allowance and therefore is not a durable, cross-instance quota ledger on Vercel. A durable atomic usage store is still needed before Hanna can guarantee aggregate per-user daily limits across serverless instances.

Having a Gemini API key does not verify Antigravity entitlement, account billing, model access, or quota. The status screen deliberately marks entitlement unverified until a real interaction succeeds. Do not enable public production use until Google access is confirmed and Firebase Admin credentials, durable Firestore task storage, and the deployment-plan cron blocker are resolved.
