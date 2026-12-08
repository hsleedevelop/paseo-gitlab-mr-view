import type { PluginTheme } from "@getpaseo/plugin";
import { Markdown } from "@getpaseo/plugin/client/ui";
import { Text } from "react-native";
import type { MrDetail } from "../shared/contracts";
import { absolutizeLinks } from "./lib/links";
import { Panel } from "./ui/Panel";

export function MrOverview({ theme, mr }: { theme: PluginTheme; mr: MrDetail }) {
  return (
    <Panel theme={theme}>
      {mr.description ? (
        <Markdown>{absolutizeLinks(mr.description, mr.webUrl)}</Markdown>
      ) : (
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13 }}>설명 없음</Text>
      )}
    </Panel>
  );
}
