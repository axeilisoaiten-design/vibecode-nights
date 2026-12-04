import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { z } from "zod";
import manifest from "./voiceos.integration.json";
import type { ChartState } from "./src/domain";
import { inputs } from "./src/inputs";
import { chartGlance } from "./src/render";
import { ChartError, currentChart, markTooth, undoLast } from "./src/state";

const server = new McpServer({ name: manifest.id, version: manifest.version });

function register<Name extends keyof typeof inputs>(
  name: Name,
  handler: (args: z.infer<(typeof inputs)[Name]>) => ChartState,
) {
  const { title, description } = manifest.tools.find((tool) => tool.name === name)!;
  server.registerTool(name, { title, description, inputSchema: inputs[name] }, (args) => {
    try {
      const { teeth, last_changed } = handler(args);
      const chart = { teeth, last_changed };
      return {
        content: [{ type: "text", text: JSON.stringify(chart) }],
        structuredContent: chartGlance(chart),
      };
    } catch (error) {
      if (!(error instanceof ChartError)) throw error;
      return { isError: true, content: [{ type: "text", text: JSON.stringify({ error: error.message }) }] };
    }
  });
}

register("mark_tooth", (finding) => markTooth(finding));
register("get_chart", currentChart);
register("undo_last", undoLast);
register("finish_visit", currentChart);

await server.connect(new StdioServerTransport());
