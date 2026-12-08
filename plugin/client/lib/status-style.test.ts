import { describe, expect, test } from "vitest";
import { ciTone, stateTone, toneColor } from "./status-style";

const colors = {
  statusSuccess: "S", statusWarning: "W", statusDanger: "D", accent: "A", foregroundMuted: "M",
} as unknown as Parameters<typeof toneColor>[0];

describe("stateTone", () => {
  test.each([
    ["opened", "success"], ["merged", "accent"], ["closed", "muted"], ["locked", "muted"],
  ] as const)("%s → %s", (state, tone) => expect(stateTone(state)).toBe(tone));
});

describe("ciTone", () => {
  test.each([
    ["success", "success"], ["failed", "danger"], ["canceled", "danger"], ["running", "warning"],
    ["pending", "warning"], ["manual", "muted"], [null, "muted"],
  ] as const)("%s → %s", (status, tone) => expect(ciTone(status)).toBe(tone));
});

describe("toneColor", () => {
  test.each([
    ["success", "S"], ["warning", "W"], ["danger", "D"], ["accent", "A"], ["muted", "M"],
  ] as const)("%s → theme token", (tone, value) => expect(toneColor(colors, tone)).toBe(value));
});
