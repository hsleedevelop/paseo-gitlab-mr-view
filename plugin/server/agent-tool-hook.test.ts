import type { PaseoApi } from "@getpaseo/client";
import type { AgentToolDefinition } from "@getpaseo/plugin/server";
import { describe, expect, test } from "vitest";
import { createAgentToolHook, readIidFromMetadata } from "./agent-tool-hook";

const tool = { name: "t" } as AgentToolDefinition;
const existing = { name: "other" } as AgentToolDefinition;
const paseo = {} as PaseoApi;
const signal = new AbortController().signal;

function req(workspaceId: string | null) {
  return { agentId: "a", workspaceId, tools: [existing] } as never;
}
function run(readIid: (id: string, p: PaseoApi) => Promise<number | null>, workspaceId: string | null, timeoutMs = 50) {
  const hook = createAgentToolHook({ readIid, makeTool: () => tool, timeoutMs });
  const request = req(workspaceId);
  return hook({ request }, { paseo, signal }).then((result) => ({ result, request }));
}

describe("createAgentToolHook", () => {
  test("adds the tool when workspace metadata has gitlab-mr.iid", async () => {
    const { result } = await run(async () => 626, "w1");
    expect((result as { tools: unknown[] }).tools).toEqual([existing, tool]);
  });
  test("returns the request unchanged without metadata", async () => {
    const { result, request } = await run(async () => null, "w1");
    expect(result).toBe(request);
  });
  test("returns the request unchanged when readIid throws", async () => {
    const { result, request } = await run(async () => {
      throw new Error("boom");
    }, "w1");
    expect(result).toBe(request);
  });
  test("returns the request unchanged when readIid exceeds timeoutMs", async () => {
    const { result, request } = await run(() => new Promise(() => {}), "w1", 20);
    expect(result).toBe(request);
  });
  test("returns the request unchanged when workspaceId is null", async () => {
    let called = false;
    const { result, request } = await run(async () => {
      called = true;
      return 1;
    }, null);
    expect(result).toBe(request);
    expect(called).toBe(false);
  });
});

describe("readIidFromMetadata", () => {
  const api = (metadata: unknown) =>
    ({ workspaces: { ref: () => ({ refresh: async () => (metadata === undefined ? null : { metadata }) }) } }) as unknown as PaseoApi;
  test("reads a positive integer", async () => {
    expect(await readIidFromMetadata("w", api({ "gitlab-mr.iid": 7 }))).toBe(7);
  });
  test("rejects non-integers, strings, missing, null workspace", async () => {
    expect(await readIidFromMetadata("w", api({ "gitlab-mr.iid": "7" }))).toBeNull();
    expect(await readIidFromMetadata("w", api({ "gitlab-mr.iid": 0 }))).toBeNull();
    expect(await readIidFromMetadata("w", api({}))).toBeNull();
    expect(await readIidFromMetadata("w", api(undefined))).toBeNull();
  });
});
