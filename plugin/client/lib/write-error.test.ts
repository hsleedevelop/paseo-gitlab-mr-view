import { describe, expect, test } from "vitest";
import { COPY } from "./error-copy";
import { writeErrorText } from "./write-error";

describe("writeErrorText", () => {
  test("uses fixed copy per code", () => {
    expect(writeErrorText({ code: "FORBIDDEN", message: "raw" })).toBe(COPY.FORBIDDEN);
    expect(writeErrorText({ code: "UNKNOWN_RESULT", message: "raw" })).toBe(COPY.UNKNOWN_RESULT);
  });
  test("UNKNOWN shows the first line of the message, trimmed and capped", () => {
    expect(writeErrorText({ code: "UNKNOWN", message: "  422 Unprocessable\nsecond line" })).toBe("요청이 거부되었습니다: 422 Unprocessable");
    expect(writeErrorText({ code: "UNKNOWN", message: "x".repeat(300) })).toBe(`요청이 거부되었습니다: ${"x".repeat(120)}`);
  });
});
