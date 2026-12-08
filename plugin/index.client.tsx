import type { PluginClientContext } from "@getpaseo/plugin/client";
import { MrDetailPanel } from "./client/MrDetailPanel";
import { MrListPanel } from "./client/MrListPanel";
import { setLayoutSource } from "./client/lib/layout-source";

export default function contribute(client: PluginClientContext) {
  setLayoutSource((workspaceId) => client.workspaceLayout(workspaceId));
  client.addWorkspacePanel({
    id: "mr-list",
    title: "MR",
    icon: "GitPullRequest",
    locations: ["explorer"],
    Component: MrListPanel,
  });
  client.addWorkspacePanel({
    id: "mr-detail",
    title: "MR",
    icon: "GitPullRequest",
    Component: MrDetailPanel,
  });
  client.addCommandCenterItem({
    id: "open-mr-list",
    title: "Open MR list",
    icon: "GitPullRequest",
    context: "workspace",
    onSelect: ({ workspaceLayout }) => {
      workspaceLayout.open({ panelId: "mr-list" }, { placement: { type: "explorer" } });
      workspaceLayout.explorer.show();
    },
  });
  return () => setLayoutSource(null);
}
