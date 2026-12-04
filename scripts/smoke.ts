import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import manifest from "../voiceos.integration.json";
import { demoFindings, withDemoClient } from "./stdio";

await withDemoClient(async ({ client, call, restart, stateFile }) => {
  assert.deepEqual(client().getServerVersion(), { name: manifest.id, version: manifest.version });
  console.log(`✓ initialize → ${manifest.id}`);

  const { tools } = await client().listTools();
  assert.deepEqual(tools.map(({ name }) => name).sort(),
    ["finish_visit", "get_chart", "mark_tooth", "undo_last"]);
  assert.deepEqual(tools.map(({ name }) => name).sort(), manifest.tools.map(({ name }) => name).sort());
  for (const tool of tools) {
    const declaration = manifest.tools.find(({ name }) => name === tool.name)!;
    assert.equal(tool.description, declaration.description);
    const { $schema, ...inputSchema } = tool.inputSchema;
    assert.deepEqual(inputSchema, declaration.inputSchema);
  }
  const markSchema = tools.find(({ name }) => name === "mark_tooth")?.inputSchema;
  assert.deepEqual(markSchema?.required, ["tooth", "status"]);
  assert.deepEqual(Object.keys(markSchema?.properties ?? {}), ["tooth", "status"]);
  assert.deepEqual(markSchema?.properties?.status.enum,
    ["healthy", "caries", "filling", "crown", "pulpitis", "extraction", "missing"]);
  console.log("✓ tools/list → ровно 4 инструмента, mark_tooth принимает tooth и status");

  assert.deepEqual((await call("get_chart")).chart, { teeth: {}, last_changed: null });
  for (const finding of demoFindings) await call("mark_tooth", finding);
  const teeth = { 18: "missing", 26: "pulpitis", 36: "caries", 47: "filling" };
  const expected = { teeth, last_changed: "26" };
  assert.deepEqual((await call("get_chart")).chart, expected);
  console.log("✓ 4 одиночных вызова mark_tooth → 4 отметки");

  const single = await call("mark_tooth", { tooth: 37, status: "caries" });
  assert.deepEqual(single.chart, { teeth: { ...teeth, 37: "caries" }, last_changed: "37" });
  assert.deepEqual((await call("undo_last")).chart, expected);
  console.log("✓ mark_tooth → 37 caries, undo_last → откат отметки 37");

  await restart();
  assert.deepEqual((await call("get_chart")).chart, expected);
  const finished = await call("finish_visit");
  assert.deepEqual(finished.chart, expected);
  console.log("✓ Reload → 4 отметки, get_chart и finish_visit → строгий JSON");

  const beforeInvalid = await readFile(stateFile, "utf8");
  for (const [name, args] of [
    ["mark_tooth", { tooth: 19, status: "caries" }],
    ["mark_tooth", { tooth: 36, status: "implant" }],
    ["mark_tooth", { tooth: 36, status: "healthy", teeth: [{ tooth: 36, status: "healthy" }] }],
    ["start_patient", { patient_name: "Тестовый пациент" }],
  ] as const) {
    const invalid = await client().callTool({ name, arguments: args });
    assert.equal(invalid.isError, true);
    assert.equal(await readFile(stateFile, "utf8"), beforeInvalid);
  }
  console.log("✓ Зуб 19, implant, пакет и start_patient отклонены, состояние сохранено");

  const legacy = JSON.stringify({
    patient: "Синтетическая карта", date: "2026-12-01",
    teeth: { 18: "implant", 26: "root_canal", 46: "extraction_needed" }, highlight: [26, 46],
    history: [{ patient: "Синтетическая карта", date: "2026-12-01", teeth: { 26: "root_canal" }, highlight: [26] }],
  });
  await writeFile(stateFile, legacy);
  await restart();
  assert.deepEqual((await call("get_chart")).chart, {
    teeth: { 26: "pulpitis", 46: "extraction" }, last_changed: "46",
  });
  assert.deepEqual(JSON.parse(await readFile(stateFile, "utf8")), {
    patient: "Синтетическая карта", teeth: { 26: "pulpitis", 46: "extraction" }, last_changed: "46",
    history: [{ patient: "Синтетическая карта", teeth: { 26: "pulpitis" }, last_changed: "26" }],
  });
  assert.equal(await readFile(`${stateFile}.legacy`, "utf8"), legacy);
  const exported = Bun.spawnSync({
    cmd: [process.execPath, "-e", 'import { exportChart } from "./src/state"; console.log(JSON.stringify(exportChart()))'],
    cwd: new URL("../", import.meta.url).pathname,
    env: { ...process.env, DENTAL_VOICE_CHART_STATE_FILE: stateFile },
  });
  assert.equal(exported.exitCode, 0, exported.stderr.toString());
  assert.deepEqual(JSON.parse(exported.stdout.toString()), JSON.parse(await readFile(stateFile, "utf8")));
  assert.deepEqual((await call("undo_last")).chart, { teeth: { 26: "pulpitis" }, last_changed: "26" });
  console.log("✓ Миграция истории и exportChart проверены");
});
