import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  constructor: vi.fn(),
  create: vi.fn(),
  get: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    interactions = { create: mocks.create, get: mocks.get, cancel: mocks.cancel };
    constructor(options: unknown) { mocks.constructor(options); }
  },
}));

import { cancelAntigravityTask, continueAntigravityTask, getAntigravityTask, startAntigravityTask } from "./antigravity";

const interaction = (id = "interaction-1") => ({
  id,
  environment_id: "environment-1",
  status: "in_progress",
  output_text: "Working…",
  usage: { total_tokens: 120 },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue(interaction());
  mocks.get.mockResolvedValue(interaction());
  mocks.cancel.mockResolvedValue({ ...interaction(), status: "cancelled" });
});

describe("Google GenAI Antigravity interaction contract", () => {
  it("starts a bounded remote background agent without placing credentials in its prompt", async () => {
    const result = await startAntigravityTask({
      apiKey: "server-only-secret",
      repository: "https://github.com/octo/repo",
      branch: "main",
      request: "Run the test suite",
      maxTotalTokens: 2_000,
    });
    expect(result).toMatchObject({ interactionId: "interaction-1", environmentId: "environment-1", totalTokens: 120 });
    expect(mocks.constructor).toHaveBeenCalledWith({ apiKey: "server-only-secret", httpOptions: { apiVersion: "v1beta" } });
    const [params, options] = mocks.create.mock.calls[0];
    expect(params).toMatchObject({
      agent: "antigravity-preview-09-2026",
      environment: "remote",
      background: true,
      store: true,
      stream: false,
      agent_config: { type: "antigravity", model: "gemini-4-hydrogen", max_total_tokens: "2000" },
    });
    expect(params.input).toContain("https://github.com/octo/repo");
    expect(params.input).not.toContain("server-only-secret");
    expect(options).toEqual({ timeout: 30_000 });
  });

  it("resumes the same persisted environment and interaction chain", async () => {
    await continueAntigravityTask({
      apiKey: "server-only-secret",
      previousInteractionId: "previous-interaction",
      environmentId: "persisted-environment",
      repository: "https://github.com/octo/repo",
      request: "Continue with the failing tests",
      maxTotalTokens: 1_000,
    });
    const [params] = mocks.create.mock.calls[0];
    expect(params.previous_interaction_id).toBe("previous-interaction");
    expect(params.environment).toBe("persisted-environment");
    expect(params.background).toBe(true);
  });

  it("polls and cancels only by the saved interaction ID with bounded request times", async () => {
    await getAntigravityTask("server-only-secret", "interaction-1");
    expect(mocks.get).toHaveBeenCalledWith("interaction-1", { stream: false }, { timeout: 30_000 });
    const result = await cancelAntigravityTask("server-only-secret", "interaction-1");
    expect(mocks.cancel).toHaveBeenCalledWith("interaction-1", {}, { timeout: 30_000 });
    expect(result.status).toBe("cancelled");
  });
});
