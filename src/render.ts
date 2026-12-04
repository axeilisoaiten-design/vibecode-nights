import { readFileSync } from "node:fs";
import type { Chart } from "./domain";

interface ChartSnapshot {
  teeth: Chart;
  last_changed: string | readonly string[] | null;
}

const chartTemplate = readFileSync(new URL("../widgets/chart.html", import.meta.url), "utf8");

export function chartGlance({ teeth, last_changed }: ChartSnapshot) {
  const json = JSON.stringify({ teeth, last_changed }).replaceAll("<", "\\u003c");
  const html = chartTemplate.replace('id="chart-data">{}</script>', () => `id="chart-data">${json}</script>`);

  return {
    _voiceos_glance: {
      blocks: [{ type: "widget", html, data: {}, height: 300, label: "Зубная формула" }],
    },
  };
}
