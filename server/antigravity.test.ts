import { describe, expect, it } from "vitest";
import {
  ANTIGRAVITY_AGENT_ID,
  ANTIGRAVITY_API_VERSION,
  ANTIGRAVITY_MODEL_ID,
  buildCodingTaskPrompt,
  normalizePublicGitHubRepository,
  redactAntigravityText,
} from "./antigravity";

describe("Antigravity coding adapter", () => {
  it("uses Google's managed agent identifier and v1beta API version", () => {
    expect(ANTIGRAVITY_AGENT_ID).toBe("antigravity-preview-09-2026");
    expect(ANTIGRAVITY_MODEL_ID).toBe("gemini-4-hydrogen");
    expect(ANTIGRAVITY_API_VERSION).toBe("v1beta");
  });

  it("normalizes a public GitHub repository URL", () => {
    expect(normalizePublicGitHubRepository("https://github.com/octo/repo.git")).toBe("https://github.com/octo/repo");
  });

  it.each([
    "http://github.com/octo/repo",
    "https://github.com.evil.test/octo/repo",
    "https://user:pass@github.com/octo/repo",
    "https://github.com/octo/repo/issues/1",
    "https://github.com/octo/../repo",
  ])("rejects an unsafe or unsupported repository URL: %s", value => {
    expect(() => normalizePublicGitHubRepository(value)).toThrow();
  });

  it("instructs the agent to stay in the selected repository and avoid external writes", () => {
    const prompt = buildCodingTaskPrompt({ repository: "https://github.com/octo/repo", branch: "feature/demo", request: "Fix the unit test" });
    expect(prompt).toContain("https://github.com/octo/repo");
    expect(prompt).toContain("feature/demo");
    expect(prompt).toContain("Do not push, create a pull request, deploy, change secrets");
  });

  it("redacts common Google, GitHub, and model-provider secret formats", () => {
    const unsafe = "AIzaSy123456789012345678901234567890123 ghp_123456789012345678901234 sk-ant-123456789012345678901234";
    const safe = redactAntigravityText(unsafe);
    expect(safe).not.toContain("ghp_123456789012345678901234");
    expect(safe).not.toContain("AIzaSy123456789012345678901234567890123");
    expect(safe).not.toContain("sk-ant-123456789012345678901234");
    expect(safe).toContain("[redacted]");
  });
});
