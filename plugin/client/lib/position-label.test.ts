import { expect, test } from "vitest";
import { isDeletedLine, positionText } from "./position-label";

test("positionText omits the deleted marker (shown as a badge instead)", () => {
  expect(positionText({ path: "a.ts", line: 7, side: "old" })).toBe("a.ts:7");
  expect(positionText({ path: "a.ts", line: null, side: "new" })).toBe("a.ts");
  expect(positionText(null)).toBeNull();
});
test("isDeletedLine only for old-side lines", () => {
  expect(isDeletedLine({ path: "a.ts", line: 7, side: "old" })).toBe(true);
  expect(isDeletedLine({ path: "a.ts", line: null, side: "old" })).toBe(false);
  expect(isDeletedLine({ path: "a.ts", line: 7, side: "new" })).toBe(false);
  expect(isDeletedLine(null)).toBe(false);
});
