import { readFileSync } from "node:fs";
import type { Chart } from "./domain";
import type { SavedChart } from "./state";

interface ChartSnapshot {
  teeth: Chart;
  last_changed: string | readonly string[] | null;
}

const chartTemplate = readFileSync(new URL("../widgets/chart.html", import.meta.url), "utf8");

const planTemplate = readFileSync(new URL("../widgets/treatment_plan.html", import.meta.url), "utf8");

function widgetGlance(template: string, snapshot: ChartSnapshot, label: string, height: number) {
  const json = JSON.stringify(snapshot).replaceAll("<", "\\u003c");
  const html = template.replace('id="chart-data">{}</script>', () => `id="chart-data">${json}</script>`);

  return {
    _voiceos_glance: {
      blocks: [{ type: "widget", html, data: {}, height, label }],
    },
  };
}

export function chartGlance({ teeth, last_changed }: ChartSnapshot, confirmation = "") {
  const escapedConfirmation = confirmation.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const template = chartTemplate.replace("<!-- chart-confirmation -->", () => escapedConfirmation);
  return widgetGlance(template, { teeth, last_changed }, "Зубная формула", 300);
}

export function planGlance(snapshot: SavedChart) {
  return widgetGlance(planTemplate, snapshot, "Итоги приёма", 400);
}
