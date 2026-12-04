import { randomUUID } from "node:crypto";
import { constants, copyFileSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { z } from "zod";
import { parseTooth } from "./domain";
import type { ChartState, ToothNumber, ToothStatus } from "./domain";
import { finding, statuses } from "./inputs";
import type { FindingInput } from "./inputs";

export class ChartError extends Error {}

interface HistoryEntry extends ChartState {
  findings?: FindingInput[];
}

export interface SavedChart extends ChartState {
  history: HistoryEntry[];
}

const stateFile = process.env.DENTAL_VOICE_CHART_STATE_FILE ?? join(homedir(), ".voicedent-team", "state.json");
const fdiKey = z.string().regex(/^[1-4][1-8]$/);
const snapshot = z.strictObject({
  patient: z.string(),
  teeth: z.record(fdiKey, statuses),
  last_changed: z.array(fdiKey),
});
const historyEntry = snapshot.extend({ findings: z.array(finding).optional() });
const stateSchema = snapshot.extend({ history: z.array(historyEntry) });

const legacyStatus = z.union([statuses, z.enum(["root_canal", "extraction_needed", "implant"])]);
const legacySnapshot = z.object({
  patient: z.string().default(""),
  teeth: z.record(fdiKey, legacyStatus),
  last_changed: z.union([fdiKey, z.array(fdiKey)]).nullable().optional(),
  highlight: z.array(z.number()).optional(),
});
const legacySchema = legacySnapshot.extend({ history: z.array(legacySnapshot).default([]) });

function blankChart(patient = ""): SavedChart {
  return { patient, teeth: {}, last_changed: [], history: [] };
}

function migrate({ patient, teeth: oldTeeth, last_changed, highlight }: z.infer<typeof legacySnapshot>): ChartState {
  const teeth: Partial<Record<ToothNumber, ToothStatus>> = {};
  for (const [key, status] of Object.entries(oldTeeth)) {
    if (status === "implant") continue;
    teeth[parseTooth(key)] = status === "root_canal" ? "pulpitis"
      : status === "extraction_needed" ? "extraction" : status;
  }

  const changed = highlight?.map(String) ?? [last_changed ?? []].flat();
  const valid = changed.filter((tooth) => Object.hasOwn(teeth, tooth));
  return { patient, teeth, last_changed: [...new Set(valid)] as ChartState["last_changed"] };
}

export function exportChart(): SavedChart {
  try {
    const raw: unknown = JSON.parse(readFileSync(stateFile, "utf8"));
    const parsed = stateSchema.safeParse(raw);
    if (parsed.success) return parsed.data as SavedChart;

    const legacy = legacySchema.parse(raw);
    const migrated = { ...migrate(legacy), history: legacy.history.map(migrate) };
    try {
      copyFileSync(stateFile, `${stateFile}.legacy`, constants.COPYFILE_EXCL);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    save(migrated);
    return migrated;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return blankChart();
    if (error instanceof ChartError) throw error;
    throw new ChartError("Не удалось прочитать локальный файл зубной формулы.");
  }
}

function save(chart: SavedChart): void {
  const tempFile = `${stateFile}.${randomUUID()}.tmp`;
  try {
    mkdirSync(dirname(stateFile), { recursive: true, mode: 0o700 });
    writeFileSync(tempFile, JSON.stringify(chart, null, 2) + "\n", { mode: 0o600, flag: "wx" });
    renameSync(tempFile, stateFile);
  } catch {
    throw new ChartError("Не удалось сохранить зубную формулу в локальный файл.");
  } finally {
    try { rmSync(tempFile, { force: true }); } catch { /* The original error is returned to the caller. */ }
  }
}

function validateTooth(tooth: number): ToothNumber {
  try {
    return parseTooth(tooth);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new ChartError(`Зуб ${tooth} вне нумерации FDI. Допустимы 11–18, 21–28, 31–38, 41–48.`);
  }
}

export function startPatient(name?: string): SavedChart {
  const next = blankChart(name);
  save(next);
  return next;
}

export function markTooth(findings: FindingInput[]) {
  const batch = new Map<ToothNumber, FindingInput>();
  for (const item of findings) {
    const tooth = validateTooth(item.tooth);
    batch.set(tooth, { ...batch.get(tooth), ...item });
  }

  const saved = exportChart();
  const { history, ...current } = saved;
  const teeth = { ...current.teeth };
  const last_changed: ChartState["last_changed"] = [];
  const applied: FindingInput[] = [];
  for (const [tooth, item] of batch) {
    if (teeth[tooth] === item.status && item.note === undefined) continue;
    teeth[tooth] = item.status;
    last_changed.push(`${tooth}`);
    applied.push(item);
  }
  if (!applied.length) return { snapshot: saved, applied };

  const next = {
    ...current, teeth, last_changed,
    history: [...history.slice(-19), { ...current, findings: applied }],
  };
  save(next);
  return { snapshot: next, applied };
}

export function undoLast(): SavedChart {
  const { history } = exportChart();
  const previous = history.pop();
  if (!previous) throw new ChartError("В истории пока нет изменений для отмены.");
  const { patient, teeth, last_changed } = previous;
  const next = { patient, teeth, last_changed, history };
  save(next);
  return next;
}
