import { afterEach, describe, expect, it } from "vitest";
import { getCodingTask, listCodingTasks, resetCodingTasksForTests, saveCodingTask, type CodingTaskRecord } from "./antigravityStore";

const sample = (id: string, ownerId: string): CodingTaskRecord => ({
  id,
  ownerId,
  repository: "https://github.com/octo/example",
  title: "Review repository",
  status: "completed",
  interactionId: `interaction-${id}`,
  environmentId: `environment-${id}`,
  agentId: "antigravity-preview-09-2026",
  model: "gemini-4-hydrogen",
  outputText: "No secrets found.",
  tokenBudget: 512,
  createdAt: "2026-11-29T00:00:00.000Z",
  updatedAt: "2026-11-29T00:00:00.000Z",
});

afterEach(() => resetCodingTasksForTests());

describe("Antigravity task history ownership", () => {
  it("returns only the authenticated owner's tasks", async () => {
    await saveCodingTask(sample("task-a", "user-a"));
    await saveCodingTask(sample("task-b", "user-b"));
    expect((await listCodingTasks("user-a")).map(task => task.id)).toEqual(["task-a"]);
    expect(await getCodingTask("user-a", "task-b")).toBeUndefined();
  });

  it("redacts provider and repository output secrets before storage", async () => {
    const record = sample("task-a", "user-a");
    record.outputText = "ghp_123456789012345678901234";
    const saved = await saveCodingTask(record);
    expect(saved.outputText).not.toContain("ghp_123456789012345678901234");
    expect((await getCodingTask("user-a", "task-a"))?.outputText).toContain("[redacted]");
  });
});
