import { readFile } from "node:fs/promises";
import { isAbsolute } from "node:path";

const statePath = process.env.DENTAL_VOICE_CHART_STATE_FILE;
if (!statePath || !isAbsolute(statePath)) {
  throw new Error("Set DENTAL_VOICE_CHART_STATE_FILE to the local MCP state file.");
}

const statuses = new Set(["healthy", "caries", "filling", "crown", "pulpitis", "extraction", "missing"]);
const fdi = /^[1-4][1-8]$/;
const assets = new Set([
  "/index.html", "/live-state.js", "/model-attribution.txt", "/manrope-OFL.txt",
  "/assets/index-DuuAMJSN.css", "/assets/index-I4FP8mGT.js", "/assets/scene-DlJdFk24.js",
  "/assets/manrope-cyrillic-DfGDO6bq.woff2", "/assets/manrope-latin-B6Sd7_ZV.woff2",
  "/assets/mark-7xlZRDOE.svg", "/models/voicedent-jaws.glb",
]);

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(process.env.VOICEDENT_3D_PORT ?? 8765),
  async fetch(request, server) {
    const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
    const host = request.headers.get("host");
    if (host !== `127.0.0.1:${server.port}` && host !== `localhost:${server.port}`) {
      return new Response("Local VoiceDent only", { status: 403, headers });
    }
    if (request.method !== "GET") return new Response(null, { status: 405, headers });

    const path = new URL(request.url).pathname;
    if (path === "/") return new Response(null, { status: 302, headers: { ...headers, Location: "/index.html?mode=mcp" } });
    if (path === "/live-state") {
      try {
        const { patient, teeth, last_changed, history } = JSON.parse(await readFile(statePath, "utf8"));
        if (typeof patient !== "string" || !teeth || Array.isArray(teeth) || typeof teeth !== "object"
          || !Array.isArray(last_changed) || !Array.isArray(history)
          || Object.entries(teeth).some(([key, value]) => !fdi.test(key) || typeof value !== "string" || !statuses.has(value))
          || last_changed.some(key => typeof key !== "string" || !Object.hasOwn(teeth, key))) {
          throw new Error("Invalid snapshot");
        }
        // Exclude history entries and notes from the browser response.
        return Response.json({ patient, teeth, last_changed, history_depth: history.length }, { headers });
      } catch {
        return new Response("Waiting for VoiceDent", { status: 503, headers });
      }
    }
    if (!assets.has(path)) return new Response(null, { status: 404, headers });
    const asset = Bun.file(new URL(`.${path}`, import.meta.url));
    return new Response(asset, { headers });
  },
});

console.log(`VoiceDent 3D: http://127.0.0.1:${server.port}/`);
