export const JAWS = {
  upper: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
  lower: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
} as const;

export type ToothNumber = (typeof JAWS)[keyof typeof JAWS][number];

export const STATUS_LABELS = {
  healthy: "Здоров",
  caries: "Кариес",
  filling: "Пломба",
  crown: "Коронка",
  pulpitis: "Пульпит",
  extraction: "К удалению",
  missing: "Отсутствует",
} as const;

export type ToothStatus = keyof typeof STATUS_LABELS;
export type Chart = Readonly<Partial<Record<ToothNumber, ToothStatus>>>;

export interface ChartState {
  patient: string;
  teeth: Chart;
  last_changed: `${ToothNumber}` | null;
}

const teeth: readonly ToothNumber[] = [...JAWS.upper, ...JAWS.lower].sort((a, b) => a - b);
const toothNumbers: ReadonlySet<number> = new Set(teeth);

export function parseTooth(value: unknown): ToothNumber {
  const number = typeof value === "string" && /^[1-4][1-8]$/.test(value.trim())
    ? Number(value.trim())
    : value;
  if (typeof number === "number" && toothNumbers.has(number)) return number as ToothNumber;
  throw new RangeError("Ожидается номер постоянного зуба в системе FDI");
}
