# Google Antigravity integration boundary

The official Google documentation reviewed on 2026-11-30 describes two distinct products:

- The Antigravity SDK is a Python package (`google-antigravity`) with a local `Agent` and `LocalAgentConfig` runtime.
- Antigravity Remote Agents are Google-managed sessions available through the Antigravity App, CLI, and web product. The documentation describes user-facing project/resource flows, not a public REST or gRPC API that a Vercel serverless function can invoke.
- Google ADK is a separate open-source agent framework with Python, TypeScript, Go, Java, and Kotlin runtimes and an API-server/deployment model.

Hanna currently has a TypeScript/Vercel provider architecture. No official Antigravity server SDK, public remote-session API, or supported Vercel runtime adapter was available in the reviewed documentation. Therefore this repository deliberately does **not** invent an endpoint, pretend that Gemini API access is Antigravity access, or store Antigravity browser/session credentials.

A production implementation requires one of these verified integration contracts before code can be safely added:

1. A user-operated Antigravity SDK bridge service exposing an authenticated, documented API for session creation, resume, streaming, tool execution, cancellation, and lifecycle status; or
2. An official Google-managed Antigravity API with published authentication and request/response contracts; or
3. A separately deployed ADK TypeScript/Python runtime selected as the intended product, with its own session store and authentication model.

When one of those contracts is supplied, the Hanna adapter should keep the existing provider interface and implement session IDs, durable event/state persistence, abort propagation, explicit tool approval, token redaction, timeout/retry handling, and execution verification. Until then, Hanna must report Antigravity as unavailable rather than claiming a fabricated execution.

Sources:

- https://antigravity.google/docs/sdk/overview/
- https://antigravity.google/docs/remote-agents/
- https://adk.dev/runtime/
