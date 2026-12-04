import { expect, test } from "bun:test";
import { withDemoClient } from "../scripts/stdio";

test("undo restores the previous batch and its highlight after a note-only edit", async () => {
  await withDemoClient(async ({ call }) => {
    await call("start_patient", { name: "Иванов" });
    const first = await call("mark_tooth", {
      teeth: [{ tooth: 36, status: "caries" }, { tooth: 46, status: "extraction" }],
    });
    const annotated = await call("mark_tooth", {
      teeth: [{ tooth: 36, status: "caries", note: "Контактная поверхность" }],
    });
    expect(annotated.chart.teeth).toEqual(first.chart.teeth);
    expect(annotated.chart.last_changed).toEqual(["36"]);
    expect(annotated.chart.history.at(-1)?.findings).toEqual([
      { tooth: 36, status: "caries", note: "Контактная поверхность" },
    ]);
    expect((await call("undo_last")).chart).toEqual(first.chart);
  });
});

test("get_chart and finish_visit return the same chart without creating a visit", async () => {
  await withDemoClient(async ({ call, stateFile }) => {
    const expected = { patient: "", teeth: {}, last_changed: [], history: [] };
    expect((await call("get_chart")).chart).toEqual(expected);
    expect((await call("finish_visit")).chart).toEqual(expected);
    expect(await Bun.file(stateFile).exists()).toBe(false);
  });
});

test("the card confirms a successful start, batch and undo in Russian", async () => {
  await withDemoClient(async ({ call }) => {
    const start = await call("start_patient", { name: "Иванов" });
    expect(start.widgetHtml).toContain("Новый осмотр начат.");
    const teeth = [{ tooth: 36, status: "caries" }, { tooth: 46, status: "extraction" }];
    const batch = await call("mark_tooth", { teeth });
    expect(batch.widgetHtml).toContain("Отмечено: 36 — кариес, 46 — к удалению.");
    expect(batch.chart.teeth).toEqual({ 36: "caries", 46: "extraction" });
    const repeated = await call("mark_tooth", { teeth });
    expect(repeated.chart).toEqual(batch.chart);
    expect(repeated.widgetHtml).toContain("Эти отметки уже есть в карте.");
    const undo = await call("undo_last");
    expect(undo.widgetHtml).toContain("Последнее изменение отменено.");
    expect(undo.chart).toEqual(start.chart);
  });
});

test("finish_visit shows a preliminary plan from the current chart without saving an archive", async () => {
  await withDemoClient(async ({ call, stateFile }) => {
    await call("start_patient", { name: "Иванов" });
    const batch = await call("mark_tooth", {
      teeth: [{ tooth: 36, status: "caries" }, { tooth: 46, status: "extraction" }],
    });
    const persisted = await Bun.file(stateFile).text();
    const finish = await call("finish_visit");
    expect(finish.chart).toEqual(batch.chart);
    expect(finish.widgetHtml.includes("window.renderPlan =")).toBe(true);
    expect(finish.widgetHtml).toContain('id="visit-saved" class="save-badge" role="status" hidden');
    expect(await Bun.file(stateFile).text()).toBe(persisted);
  });
});
