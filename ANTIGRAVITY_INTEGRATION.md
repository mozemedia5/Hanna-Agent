# Google Antigravity integration in Hanna

**Status:** Implemented and pushed on `feat/antigravity-coding-engine` at commit `3549853882881c89381def166626de806ee0e636`. Draft PR [#119](https://github.com/mozemedia5/Hanna-Agent/pull/119) is open. GitHub reports it `MERGEABLE`, and a local merge-tree check against current `main` found no conflicts. GitHub CI and the Vercel Preview Comments check passed; the Vercel deployment check failed on Hanna's existing Hobby-plan cron restriction. The branch therefore does not have all green checks. No Antigravity API call or successful preview has been confirmed.

## Architecture

Hanna uses Google's managed Antigravity agent through the official JavaScript `@google/genai` SDK and Gemini Interactions API (`v1beta`). Google's current API documentation identifies `antigravity-preview-09-2026`, describes the agent as a managed Linux coding environment, and documents background runs, polling, cancellation, persisted environments, and resuming with `previous_interaction_id` and `environment_id`.[1] This fits Hanna's TypeScript/tRPC/Vercel backend better than adding a separate Python worker. Google's Python SDK is a distinct local-agent runtime distributed with platform-specific binaries, rather than a required bridge to the managed cloud API.[2] [3]

The backend exposes protected procedures for connection status, starting tasks, listing task history, polling, continuing, and cancellation. Each operation independently verifies the Firebase ID token and revocation status through Firebase Admin Auth, then confirms the verified UID matches Hanna's request identity. The client never receives a provider key. The server uses a per-user Gemini key already stored in Hanna or the server-only `GEMINI_API_KEY` fallback.

Tasks run against a public HTTPS `github.com/<owner>/<repository>` URL. The agent can inspect or edit files and run commands inside Google's remote environment. Hanna does not pass its GitHub OAuth credential to the agent. This release does **not** support private repositories, branch creation, commits, pushes, pull requests, or deployments. The UI makes this scope explicit. These write capabilities require a separately scoped GitHub App/installation authorization and approval flow; the existing broad OAuth token is deliberately not reused.

Task records are saved under the authenticated user's Firebase Firestore task collection. Production fails closed if Firestore is unavailable; local/test runs use an in-memory fallback. The UI shows connection/key status, task state and history, output, repository/branch, token budget, refresh, cancel, and continuation controls. Start and resume persist a `starting` record before contacting the provider. The UI refreshes history after either mutation errors, and displays the starting state.

## Credits, credentials, and operational limits

A new run reserves up to 2,000 tokens from Hanna Lite's existing 2,500-token daily allowance. Reservations remain in place while Google reports a background task as running, then reconcile to terminal interaction usage; if usage is absent, the full reservation remains charged. Failed start or resume requests refund their reservation. Settlement is idempotent only within one process. A single run is bounded by its provider token setting. Hanna's existing daily usage map is in process memory, however, and is not atomic or durable across Vercel instances. Therefore the code does not guarantee an aggregate per-user daily cap across serverless instances; Hanna needs a durable shared usage ledger before relying on daily credit enforcement in production.

There remains a provider-side recovery edge case: if Google accepts a start or continuation but Hanna cannot persist the returned interaction ID afterward, the provider session may be orphaned. The pre-saved `starting` record helps identify this state but does not automatically recover the ID. A durable operation ledger/idempotency strategy and recovery process are needed before treating this path as production-resilient.

Configure Firebase server credentials so Firebase Admin can verify ID tokens and Firestore can persist task records. `.env.example` documents `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT` or `GOOGLE_APPLICATION_CREDENTIALS`, and server-only `GEMINI_API_KEY`. Hanna can also use the user's encrypted Gemini key. Never expose these values to Vite/client variables or commit real values.

The status endpoint reports key availability, not Antigravity entitlement. A normal Gemini API key does not prove managed-agent access, billing readiness, model availability, or quota. Those remain unverified until a real Google interaction succeeds. No live interaction was started during this implementation, so provider access and provider-reported billing remain unverified.

## Validation and branch/deployment status

- `pnpm exec tsc --noEmit`: passed after implementation.
- `pnpm run check`: passed, including TypeScript and the Vercel client/API production build. Vite reports the existing large-client-chunk warning; the build succeeds.
- Focused integration tests: 24 passed for public repository URL validation, prompt constraints, redaction, SDK request parameters, session continuation, polling/cancellation, Firebase Admin verification, owner-scoped storage, and credit settlement.
- Full test suite: 204 passed and 2 skipped across 41 files with Vitest single-thread execution and a temporary 12-second test timeout; both Node Firebase helper tests passed. With the default 5-second timeout, the existing Shopify OAuth user-isolation test timed out at 5 seconds (203 other tests passed and 2 were skipped); this is unrelated to the Antigravity changes and remains a flaky/pre-existing check. The Shopify file had passed alone in the earlier run. The repository has no dedicated lint script configured.
- `git diff --check`: passed. Feature commit `3549853882881c89381def166626de806ee0e636` is pushed to `origin/feat/antigravity-coding-engine`; fetched `main` remains `3a979d26c14cdd4366bb35d3a21264246825773f`. `git merge-tree --write-tree origin/main HEAD` completed without conflicts. Draft PR [#119](https://github.com/mozemedia5/Hanna-Agent/pull/119) targets `main`; GitHub's pull-request API reports `mergeable: true` and `mergeable_state: unstable`. The latest check run reported CI `Typecheck & Tests` passed, Vercel Preview Comments passed, and Vercel deployment failed; no checks were pending. Therefore merge conflicts are not present, but the branch does **not** have all green checks. No lint script is configured.
- Vercel attempted a preview for the feature commit and reports deployment `dpl_CJidPSZVgdWmvRVJfqUCUcb3Wyyh` as `ERROR`. Its explicit reason is: “Hobby accounts are limited to daily cron jobs. This cron expression (`*/5 * * * *`) would run more than once per day.” This is Hanna's existing schedule, not a change introduced here. The latest `main` production attempt was also `ERROR`; an earlier `main` deployment was `READY`. I did not change the schedule because that would alter Hanna's scheduled-task behavior. The preview requires either a plan upgrade or explicit authorization to change that cadence.

## Audit findings outside this change

The repository review found a critical legacy authentication flaw: Hanna's shared server context decodes Firebase JWT claims and checks selected fields but does not verify the token signature. The new Antigravity procedures use Firebase Admin verification as a local defense, but this change does not retrofit every existing protected procedure; the shared authentication path should be corrected before treating the entire application as secure. The audit also found that existing daily quotas and several server-side settings/conversation stores are process-local, some provider fallback/routing abstractions are not connected to runtime dispatch, and some Vercel Express routes do not have equivalent serverless dispatch. Existing GitHub OAuth requests the broad `repo` scope, and existing OAuth code can put Firebase tokens in query parameters. These pre-existing findings were not changed as part of this scoped feature.

## Files changed

`server/antigravity.ts` implements the Google GenAI adapter, repository validation, prompt construction, redaction, bounded start/poll/resume/cancel requests, and response normalization. `server/antigravityAuth.ts` adds Firebase Admin verification for new coding-engine procedures. `server/antigravityStore.ts` persists owner-scoped task history. `server/routers.ts` adds protected procedures and token reservation reconciliation; `server/usage.ts` adds settlement helpers. `client/src/pages/AntigravityPage.tsx` adds the Hanna workspace and `client/src/pages/Home.tsx` adds navigation. `server/antigravity.test.ts`, `server/antigravityAuth.test.ts`, `server/antigravityProvider.test.ts`, `server/antigravityStore.test.ts`, and `server/usage.test.ts` add focused tests. `package.json` and `pnpm-lock.yaml` add `@google/genai@3.6.1`. `.env.example` and `PROVIDER_ARCHITECTURE.md` document setup and boundaries. `api/index.js` is the repository's tracked generated Vercel function bundle and was refreshed by the existing build command.

## Actions needed before production use

1. Configure valid Firebase Admin service-account credentials and durable Firestore access in Vercel; verify server-side token verification and task writes.
2. Confirm with Google that the intended Gemini key/account has managed Antigravity agent access and billing/quota enabled, then run a live, non-sensitive test repository task.
3. Resolve the Vercel Hobby cron incompatibility either by upgrading the project plan or by explicitly authorizing a change to the task schedule. No deployment preview should be claimed until Vercel reports it ready.
4. Before broader Hanna rollout, replace the process-local daily quota map with durable atomic accounting and fix the legacy shared Firebase token-verification path. Use a least-privilege GitHub App before implementing private-repository or write-back actions.

## References

[1]: https://ai.google.dev/gemini-api/docs/antigravity-agent "Google Gemini API Antigravity agent documentation"
[2]: https://antigravity.google/docs/sdk/overview "Google Antigravity SDK overview"
[3]: https://github.com/google-antigravity/antigravity-sdk-python "Google Antigravity Python SDK"
