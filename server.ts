import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { z } from "zod";
import manifest from "./voiceos.integration.json";
import { STATUS_LABELS } from "./src/domain";
import { inputs } from "./src/inputs";
import { chartGlance, planGlance } from "./src/render";
import { ChartError, exportChart, markTooth, startPatient, undoLast } from "./src/state";
import type { SavedChart } from "./src/state";

const server = new McpServer({ name: manifest.id, version: manifest.version });

function register<Name extends keyof typeof inputs>(
  name: Name,
  handler: (args: z.infer<(typeof inputs)[Name]>) => { snapshot: SavedChart; confirmation?: string },
) {
  const { title, description } = manifest.tools.find((tool) => tool.name === name)!;
  server.registerTool(name, { title, description, inputSchema: inputs[name] }, (args) => {
    try {
      const { snapshot, confirmation } = handler(args);
      const { teeth, last_changed } = snapshot;
      const glance = name === "finish_visit" ? planGlance(snapshot) : chartGlance({ teeth, last_changed }, confirmation);
      return {
        content: [
          { type: "text", text: JSON.stringify(snapshot) },
          { type: "text", text: JSON.stringify(glance) },
        ],
      };
    } catch (error) {
      if (!(error instanceof ChartError)) throw error;
      return { isError: true, content: [{ type: "text", text: JSON.stringify({ error: error.message }) }] };
    }
  });
}

register("start_patient", ({ name }) => ({
  snapshot: startPatient(name),
  confirmation: "Новый осмотр начат.",
}));
register("mark_tooth", ({ teeth }) => {
  const { snapshot, applied } = markTooth(teeth);
  const marked = applied.map(({ tooth, status }) => `${tooth} — ${STATUS_LABELS[status].toLowerCase()}`);
  return {
    snapshot,
    confirmation: marked.length ? `Отмечено: ${marked.join(", ")}.` : "Эти отметки уже есть в карте.",
  };
});
const showChart = () => ({ snapshot: exportChart() });
register("get_chart", showChart);
register("undo_last", () => ({
  snapshot: undoLast(),
  confirmation: "Последнее изменение отменено.",
}));
register("finish_visit", showChart);

await server.connect(new StdioServerTransport());
