import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import manifest from "../voiceos.integration.json";
import { withDemoClient } from "./stdio";

await withDemoClient(async ({ client, call, restart, stateFile }) => {
  assert.deepEqual(client().getServerVersion(), { name: manifest.id, version: manifest.version });
  const { tools } = await client().listTools();
  assert.deepEqual(tools.map(({ name }) => name).sort(),
    ["finish_visit", "get_chart", "mark_tooth", "start_patient", "undo_last"]);
  assert.deepEqual(tools.map(({ name }) => name).sort(), manifest.tools.map(({ name }) => name).sort());
  for (const tool of tools) {
    const declaration = manifest.tools.find(({ name }) => name === tool.name)!;
    assert.equal(tool.description, declaration.description);
    const { $schema, ...inputSchema } = tool.inputSchema;
    assert.deepEqual(inputSchema, declaration.inputSchema);
  }
  const mark = tools.find(({ name }) => name === "mark_tooth")!.inputSchema;
  assert.deepEqual(mark.required, ["teeth"]);
  assert.deepEqual(Object.keys(mark.properties ?? {}), ["teeth"]);
  const item = mark.properties?.teeth.items;
  assert.deepEqual(item?.required, ["tooth", "status"]);
  assert.deepEqual(Object.keys(item?.properties ?? {}), ["tooth", "status", "note"]);
  assert.deepEqual(item?.properties?.status.enum,
    ["healthy", "caries", "filling", "crown", "pulpitis", "extraction", "missing"]);
  assert.deepEqual(Object.keys(tools.find(({ name }) => name === "start_patient")!.inputSchema.properties ?? {}), ["name"]);
  console.log("✓ MCP и манифест → 5 инструментов, пакетная схема, note опционален, 7 статусов");

  const blank = { patient: "Иванов", teeth: {}, last_changed: [], history: [] };
  assert.deepEqual((await call("start_patient", { name: "Иванов" })).chart, blank);
  const findings = [
    { tooth: 36, status: "caries", note: "Контактная поверхность" },
    { tooth: 46, status: "extraction" },
  ];
  const marked = await call("mark_tooth", { teeth: findings });
  const expected = {
    ...blank, teeth: { 36: "caries", 46: "extraction" }, last_changed: ["36", "46"],
    history: [{ patient: "Иванов", teeth: {}, last_changed: [], findings }],
  };
  assert.deepEqual(marked.chart, expected);
  const persisted = await readFile(stateFile, "utf8");
  assert.deepEqual(JSON.parse(persisted), expected);
  console.log("✓ Иванов → 36 caries с note и 46 extraction без note → один пакет, одна запись истории");

  for (const args of [
    { teeth: [{ tooth: 36, status: "healthy" }, { tooth: 19, status: "caries" }] },
    { teeth: [{ tooth: 36, status: "implant" }] },
    { teeth: [{ tooth: 36, status: "caries", note: 123 }] },
    { tooth: 36, status: "caries" },
    { teeth: [] },
  ]) {
    assert.equal((await client().callTool({ name: "mark_tooth", arguments: args })).isError, true);
    assert.equal(await readFile(stateFile, "utf8"), persisted);
  }
  console.log("✓ Невалидный второй зуб, implant, неверная заметка и старая схема → файл не изменился");

  await restart();
  assert.deepEqual((await call("get_chart")).chart, expected);
  assert.deepEqual((await call("finish_visit")).chart, expected);
  assert.equal(await readFile(stateFile, "utf8"), persisted);
  assert.deepEqual((await call("undo_last")).chart, blank);
  assert.equal((await client().callTool({ name: "undo_last" })).isError, true);
  console.log("✓ Reload → GET и finish читают тот же снимок, один undo откатывает оба зуба");

  const single = await call("mark_tooth", { teeth: [{ tooth: 37, status: "filling" }] });
  assert.deepEqual(single.chart.teeth, { 37: "filling" });
  assert.deepEqual(single.chart.last_changed, ["37"]);
  const next = { ...blank, patient: "Петрова" };
  assert.deepEqual((await call("start_patient", { name: "Петрова" })).chart, next);
  assert.deepEqual(JSON.parse(await readFile(stateFile, "utf8")), next);
  assert.equal((await client().callTool({ name: "undo_last" })).isError, true);
  assert.deepEqual((await call("start_patient")).chart, { ...blank, patient: "" });
  console.log("✓ Одиночная отметка массивом; новый и безымянный пациент очищают зубы и историю");

  const oldTeam = {
    patient: "Синтетическая карта", teeth: { 36: "caries", 46: "extraction" }, last_changed: "46",
    history: [{ patient: "Синтетическая карта", teeth: { 36: "caries" }, last_changed: "36" }],
  };
  await writeFile(stateFile, JSON.stringify(oldTeam));
  const migrated = await call("get_chart");
  assert.deepEqual(migrated.chart, {
    ...oldTeam, last_changed: ["46"], history: [{ ...oldTeam.history[0], last_changed: ["36"] }],
  });
  assert.deepEqual((await call("undo_last")).chart, {
    patient: oldTeam.patient, teeth: { 36: "caries" }, last_changed: ["36"], history: [],
  });

  const oldVoiceDent = {
    patient: "Синтетическая карта", date: "2026-12-01",
    teeth: { 18: "implant", 26: "root_canal", 46: "extraction_needed" }, highlight: [26, 46],
    history: [{ patient: "Синтетическая карта", date: "2026-12-01", teeth: { 26: "root_canal" }, highlight: [26] }],
  };
  await writeFile(stateFile, JSON.stringify(oldVoiceDent));
  assert.deepEqual((await call("finish_visit")).chart, {
    patient: oldVoiceDent.patient, teeth: { 26: "pulpitis", 46: "extraction" }, last_changed: ["26", "46"],
    history: [{ patient: oldVoiceDent.patient, teeth: { 26: "pulpitis" }, last_changed: ["26"] }],
  });
  console.log("✓ Старые карты со строкой last_changed и с highlight: статусы, подсветка и история мигрированы");
});
