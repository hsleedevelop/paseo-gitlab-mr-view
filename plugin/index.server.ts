import type { PluginServerContext } from "@getpaseo/plugin/server";
import { createGlabTransport } from "./server/glab";
import { createMrService } from "./server/mr-service";
import { mrGetRpc, mrListRpc } from "./shared/contracts";

export default function contribute(server: PluginServerContext) {
  const svc = createMrService(createGlabTransport());
  server.handle(mrListRpc, svc.list);
  server.handle(mrGetRpc, svc.get);
  return () => {};
}
