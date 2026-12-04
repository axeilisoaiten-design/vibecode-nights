import { expect, test } from "bun:test";
import { parseTooth } from "../src/domain";

test("parseTooth принимает FDI и отклоняет невалидные номера", () => {
  expect(parseTooth(" 36 ")).toBe(36);
  expect(parseTooth(48)).toBe(48);
  for (const invalid of [19, 20, 49, 51, 36.1, NaN, "036", "36x", "3e1", null]) {
    expect(() => parseTooth(invalid)).toThrow(RangeError);
  }
});
