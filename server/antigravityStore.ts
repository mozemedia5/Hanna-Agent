import { getAdminFirestore } from "./firestore";
import { redactAntigravityText, type CodingTaskStatus } from "./antigravity";

export type CodingTaskRecord = {
  id: string;
  ownerId: string;
  repository: string;
  branch?: string;
  title: string;
  status: CodingTaskStatus;
  interactionId: string;
  environmentId?: string;
  agentId: string;
  model: string;
  outputText: string;
  tokenBudget: number;
  reservationTokens?: number;
  reservationId?: string;
  creditSettled?: boolean;
  reportedTokens?: number;
  createdAt: string;
  updatedAt: string;
};

const testRecords = new Map<string, CodingTaskRecord>();
const taskDoc = (ownerId: string, taskId: string) =>
  getAdminFirestore()?.collection("users").doc(ownerId).collection("antigravityTasks").doc(taskId);

export async function saveCodingTask(record: CodingTaskRecord): Promise<CodingTaskRecord> {
  const safeRecord: CodingTaskRecord = {
    ...record,
    title: redactAntigravityText(record.title).slice(0, 160),
    outputText: redactAntigravityText(record.outputText),
    branch: record.branch?.slice(0, 100),
  };
  const doc = taskDoc(record.ownerId, record.id);
  if (doc) {
    await doc.set(safeRecord, { merge: true });
    return safeRecord;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Durable Firebase storage is required before Antigravity tasks can run.");
  }
  testRecords.set(`${record.ownerId}:${record.id}`, safeRecord);
  return safeRecord;
}

export async function getCodingTask(ownerId: string, taskId: string): Promise<CodingTaskRecord | undefined> {
  const doc = taskDoc(ownerId, taskId);
  if (doc) {
    const snapshot = await doc.get();
    if (!snapshot.exists) return undefined;
    const record = snapshot.data() as CodingTaskRecord;
    return record.ownerId === ownerId ? record : undefined;
  }
  return testRecords.get(`${ownerId}:${taskId}`);
}

export async function listCodingTasks(ownerId: string): Promise<CodingTaskRecord[]> {
  const firestore = getAdminFirestore();
  if (firestore) {
    const snapshot = await firestore.collection("users").doc(ownerId).collection("antigravityTasks").orderBy("updatedAt", "desc").limit(50).get();
    return snapshot.docs
      .map(doc => doc.data() as CodingTaskRecord)
      .filter(record => record.ownerId === ownerId);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Durable Firebase storage is required before Antigravity task history can be loaded.");
  }
  return Array.from(testRecords.values())
    .filter(record => record.ownerId === ownerId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 50);
}

export function resetCodingTasksForTests() {
  testRecords.clear();
}
