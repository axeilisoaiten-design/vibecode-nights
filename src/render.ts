import { readFileSync } from "node:fs";
import type { ChartState } from "./domain";

type ChartSnapshot = Pick<ChartState, "teeth" | "last_changed">;

const chartTemplate = readFileSync(new URL("../widgets/chart.html", import.meta.url), "utf8");

export function chartGlance(snapshot: ChartSnapshot) {
  const json = JSON.stringify(snapshot).replaceAll("<", "\\u003c");
  const html = chartTemplate.replace('id="chart-data">{}</script>', () => `id="chart-data">${json}</script>`);

  return {
    _voiceos_glance: {
      blocks: [{ type: "widget", html, data: {}, height: 300, label: "Зубная формула" }],
    },
  };
}
