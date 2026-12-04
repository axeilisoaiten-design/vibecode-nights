import { z } from "zod";
import dentalStatuses from "../widgets/dental_statuses.json";
import { STATUS_LABELS } from "./domain";

export const statuses = z.enum(Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]);
const synonyms = Object.entries(dentalStatuses)
  .map(([status, { synonyms }]) => `${status}: ${synonyms.map((word) => `«${word}»`).join(", ")}`)
  .join(". ");

const finding = z.strictObject({
  tooth: z.int().describe("Permanent FDI tooth number: 11–18, 21–28, 31–38, or 41–48."),
  status: statuses.describe(`Map Russian clinical terms to these statuses. ${synonyms}.`),
});

export const inputs = {
  mark_tooth: finding,
  get_chart: z.strictObject({}),
  finish_visit: z.strictObject({}),
  undo_last: z.strictObject({}),
};

export type FindingInput = z.infer<typeof finding>;
