import { randomUUID } from "node:crypto";
import { link, mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { z } from "zod";
import { getAnalysisConfig } from "./analysis-config";
import { caseEventSchema } from "./case-events";
import { requiresHandoff, riskSchema, type RiskAssessment } from "./risk";

type RiskLevel = RiskAssessment["level"];

const statsEventSchema = caseEventSchema.extend({
  event: z.enum(["draft_generated", ...caseEventSchema.shape.event.options]),
  recorded_at: z.iso.datetime(),
  risk_level: riskSchema.shape.level,
});

type StoredEvent = z.infer<typeof statsEventSchema>;

const submissionSchema = z.strictObject({
  case_id: caseEventSchema.shape.case_id,
  event: z.literal("case_submitted"),
  recorded_at: z.iso.datetime(),
});

const storedRecordSchema = z.union([submissionSchema, statsEventSchema]);

const eventFiles = {
  case_submitted: "case_submitted.json",
  draft_generated: "draft_generated.json",
  draft_copied: "draft_copied.json",
  case_completed: "outcome.json",
  handoff_marked: "outcome.json",
} satisfies Record<z.infer<typeof storedRecordSchema>["event"], string>;

type CaseMetadata = { risk_level: RiskLevel };

type SaveResult =
  | { record: StoredEvent }
  | { status: 404 | 409; error: string };

function recordsDirectory() {
  const directory = getAnalysisConfig().mode === "demo" ? ".case-records" : ".model-case-records";
  return resolve(process.env.CASE_RECORD_DIR || directory);
}

function caseDirectory(caseId: string) {
  return join(recordsDirectory(), caseId);
}

function hasCode(error: unknown, code: string) {
  return error instanceof Error && "code" in error && error.code === code;
}

async function readRecord<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch (error) {
    if (hasCode(error, "ENOENT")) return null;
    throw error;
  }
}

// Publish the complete record atomically. Concurrent retries keep the first record.
async function writeOnce<T>(path: string, data: T): Promise<T> {
  const temporary = `${path}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(data) + "\n", { mode: 0o600, flag: "wx" });
  try {
    await link(temporary, path);
    return data;
  } catch (error) {
    if (!hasCode(error, "EEXIST")) throw error;
    const existing = await readRecord<T>(path);
    if (!existing) throw error;
    return existing;
  } finally {
    await unlink(temporary);
  }
}

export async function recordCaseSubmission(submittedAt: Date): Promise<string> {
  const caseId = randomUUID();
  const directory = caseDirectory(caseId);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeOnce<z.infer<typeof submissionSchema>>(join(directory, eventFiles.case_submitted), {
    case_id: caseId,
    event: "case_submitted",
    recorded_at: submittedAt.toISOString(),
  });
  return caseId;
}

export async function recordCaseRisk(caseId: string, level: RiskLevel) {
  await writeOnce<CaseMetadata>(join(caseDirectory(caseId), "case.json"), { risk_level: level });
}

export async function recordRiskEscalation(caseId: string, risk: RiskAssessment) {
  if (!requiresHandoff(risk)) return;
  const directory = caseDirectory(caseId);
  if (!await readRecord<CaseMetadata>(join(directory, "case.json"))) return;

  await writeOnce<CaseMetadata>(join(directory, "escalation.json"), { risk_level: risk.level });
}

export async function storeCaseEvent(caseId: string, event: StoredEvent["event"]): Promise<SaveResult> {
  const directory = caseDirectory(caseId);
  const metadata = await readRecord<CaseMetadata>(join(directory, "case.json"));
  if (!metadata) return { status: 404, error: "找不到这条案例记录，请重新分析。" };

  const eventPath = join(directory, eventFiles[event]);
  const existing = await readRecord<StoredEvent>(eventPath);
  if (existing?.event === event && event !== "draft_generated") return { record: existing };

  const escalation = await readRecord<CaseMetadata>(join(directory, "escalation.json"));
  const riskLevel = escalation?.risk_level ?? metadata.risk_level;
  const handoff = riskLevel === "high" || riskLevel === "review";

  if (event === "handoff_marked" && !handoff) {
    return { status: 409, error: "该案例当前无需标记转人工。" };
  }
  if (event !== "handoff_marked" && handoff) {
    return { status: 409, error: "该案例需转人工处理。" };
  }
  if (existing?.event === event) return { record: existing };
  if (event === "case_completed" && !await readRecord<StoredEvent>(join(directory, eventFiles.draft_copied))) {
    return { status: 409, error: "请先审核并复制回复。" };
  }

  const record = await writeOnce<StoredEvent>(eventPath, {
    case_id: caseId,
    event,
    recorded_at: new Date().toISOString(),
    risk_level: riskLevel,
  });
  return record.event === event
    ? { record }
    : { status: 409, error: "该案例已记录处理结果。" };
}

export async function* readCaseEvents() {
  const root = recordsDirectory();
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch (error) {
    if (hasCode(error, "ENOENT")) return;
    throw error;
  }

  for (const entry of entries) {
    if (!entry.isDirectory() || !caseEventSchema.shape.case_id.safeParse(entry.name).success) continue;

    for (const filename of new Set(Object.values(eventFiles))) {
      const record = await readRecord<unknown>(join(root, entry.name, filename));
      if (record === null) continue;
      yield storedRecordSchema.parse(record);
    }
  }
}
