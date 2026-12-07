import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { z } from "zod";
import manifest from "./voiceos.integration.json";
import { inputs } from "./src/inputs";
import { chartGlance } from "./src/render";
import { ChartError, exportChart, markTooth, startPatient, undoLast } from "./src/state";
import type { SavedChart } from "./src/state";

const server = new McpServer({ name: manifest.id, version: manifest.version });

function register<Name extends keyof typeof inputs>(
  name: Name,
  handler: (args: z.infer<(typeof inputs)[Name]>) => SavedChart,
) {
  const { title, description } = manifest.tools.find((tool) => tool.name === name)!;
  server.registerTool(name, { title, description, inputSchema: inputs[name] }, (args) => {
    try {
      const snapshot = handler(args);
      const { teeth, last_changed } = snapshot;
      const glance = chartGlance({ teeth, last_changed });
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

register("start_patient", ({ name }) => startPatient(name));
register("mark_tooth", ({ teeth }) => markTooth(teeth));
register("get_chart", exportChart);
register("undo_last", undoLast);
register("finish_visit", exportChart);

await server.connect(new StdioServerTransport());
