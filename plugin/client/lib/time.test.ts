import { expect, test } from "vitest";
import { relativeTime } from "./time";

const now = new Date("2026-12-06T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
const MIN = 60_000;

test.each([
  [ago(30_000), "방금"],
  [ago(5 * MIN), "5분 전"],
  [ago(3 * 60 * MIN), "3시간 전"],
  [ago(2 * 24 * 60 * MIN), "2일 전"],
  ["2026-10-27T12:00:00Z", "2026-10-27"],
])("%s → %s", (iso, expected) => {
  expect(relativeTime(iso, now)).toBe(expected);
});
