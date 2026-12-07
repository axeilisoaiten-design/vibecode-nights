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
