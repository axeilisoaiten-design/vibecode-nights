import { z } from "zod";
import { STATUS_LABELS } from "./domain";

export const statuses = z.enum(Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]);
const finding = z.strictObject({
  tooth: z.int().describe("Permanent FDI tooth number: 11–18, 21–28, 31–38, or 41–48."),
  status: statuses.describe("Map Russian clinical terms to these statuses. extraction: «под удаление», «экстракция», «удалять». pulpitis: «пульпит», «каналы», «эндо», «эндодонтия». caries: «кариес», «дырка». missing: «нет зуба», «нет», «отсутствует». healthy: «здоров», «интактный», «без патологии». filling: «под пломбой», «пломба», «запломбирован». crown: «коронка», «под коронкой»."),
});

export const inputs = {
  mark_tooth: finding,
  get_chart: z.strictObject({}),
  finish_visit: z.strictObject({}),
  undo_last: z.strictObject({}),
};

export type FindingInput = z.infer<typeof finding>;
