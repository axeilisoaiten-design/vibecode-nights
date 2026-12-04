import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import manifest from "../voiceos.integration.json";
import type { SavedChart } from "../src/state";
import type { inputs } from "../src/inputs";

const requestOptions = { timeout: 5000 };
type ToolName = keyof typeof inputs;
type DemoResponse = { chart: SavedChart; widgetHtml: string };

export async function withDemoClient<T>(run: (demo: {
  client: () => Client;
  call: (name: ToolName, args?: Record<string, unknown>) => Promise<DemoResponse>;
  restart: () => Promise<void>;
  stateFile: string;
}) => Promise<T>): Promise<T> {
  const temp = await mkdtemp(join(tmpdir(), "dental-voice-chart-"));
  const stateFile = join(temp, "state.json");
  let client: Client;

  async function connect() {
    client = new Client({ name: "dental-demo", version: "1.0.0" });
    await client.connect(new StdioClientTransport({
      command: manifest.runtime.command,
      args: manifest.runtime.args,
      cwd: fileURLToPath(new URL("../", import.meta.url)),
      stderr: "inherit",
      env: { DENTAL_VOICE_CHART_STATE_FILE: stateFile },
    }), requestOptions);
  }

  async function call(name: ToolName, args: Record<string, unknown> = {}) {
    const result = await client.callTool({ name, arguments: args }, undefined, requestOptions);
    assert.ok(!result.isError, JSON.stringify(result.content));
    assert.ok(Array.isArray(result.content));
    assert.equal(result.content.length, 2);
    const [chart, widgetText] = result.content;
    assert.equal(chart?.type, "text");
    assert.equal(typeof chart?.text, "string");
    const parsed: DemoResponse["chart"] = JSON.parse(chart.text);
    assert.deepEqual(Object.keys(parsed).sort(), ["history", "last_changed", "patient", "teeth"]);

    assert.equal(widgetText?.type, "text");
    assert.equal(typeof widgetText?.text, "string");
    const { _voiceos_glance: glance } = JSON.parse(widgetText.text) as {
      _voiceos_glance: { blocks: { type: string; html: string; height: number; label: string }[] };
    };
    assert.deepEqual(glance?.blocks.map(({ type }) => type), ["widget"], name);
    const [widget] = glance.blocks;
    assert.equal(widget.label, name === "finish_visit" ? "Итоги приёма" : "Зубная формула");
    assert.ok(widget.height >= 60 && widget.height <= 420);
    assert.match(widget.html, /^<!doctype html>/);
    assert.match(widget.html, /voiceos:resize/);
    const snapshot = widget.html.match(/<script type="application\/json" id="chart-data">([^<]+)<\/script>/);
    assert.ok(snapshot, name);
    const expected = name === "finish_visit" ? parsed : { teeth: parsed.teeth, last_changed: parsed.last_changed };
    assert.deepEqual(JSON.parse(snapshot[1]), expected);
    return { chart: parsed, widgetHtml: widget.html };
  }

  try {
    await connect();
    return await run({ client: () => client, call, stateFile, restart: async () => {
      await client.close();
      await connect();
    } });
  } finally {
    try {
      await client?.close();
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  }
}
