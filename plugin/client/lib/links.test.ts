import { describe, expect, test } from "vitest";
import { absolutizeLinks, projectBaseUrl } from "./links";

const WEB = "https://gitlab.example/g/r/-/merge_requests/582";

describe("projectBaseUrl", () => {
  test("strips the merge request path", () => {
    expect(projectBaseUrl(WEB)).toBe("https://gitlab.example/g/r");
  });
});

describe("absolutizeLinks", () => {
  test("upload links become project URLs", () => {
    expect(absolutizeLinks("[a.html](/uploads/x/a.html)", WEB)).toBe("[a.html](https://gitlab.example/g/r/uploads/x/a.html)");
  });

  test("images too", () => {
    expect(absolutizeLinks("![s](/uploads/x/s.png)", WEB)).toBe("![s](https://gitlab.example/g/r/uploads/x/s.png)");
  });

  test("absolute links are untouched", () => {
    const md = "[c](https://gitlab.example/g/r/-/commit/1)";
    expect(absolutizeLinks(md, WEB)).toBe(md);
  });
});
