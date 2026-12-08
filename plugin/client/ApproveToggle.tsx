import type { PluginTheme } from "@getpaseo/plugin";
import { useRpc } from "@getpaseo/plugin/client";
import { Text, View } from "react-native";
import { ActionButton } from "./ui/ActionButton";
import { approveAction, type MrDetail, mrApproveRpc } from "../shared/contracts";
import { useReviewWrite } from "./lib/review-write";
import { writeErrorText } from "./lib/write-error";

type Props = {
  theme: PluginTheme;
  cwd: string;
  mr: Pick<MrDetail, "iid" | "state" | "userHasApproved" | "userCanApprove">;
};

export function ApproveToggle({ theme, cwd, mr }: Props) {
  const approve = useRpc(mrApproveRpc);
  const action = approveAction(mr);
  const write = useReviewWrite({
    mutationKey: ["gitlab-mr.approve", cwd, mr.iid],
    call: (approving: boolean) => approve({ cwd, iid: mr.iid, approve: approving }),
    invalidateKeys: [["mr.get", cwd, mr.iid]],
    successMessage: "승인 상태를 바꿨습니다",
    cwd,
    iid: mr.iid,
  });
  const pending = write.pending;
  if (action === null) return null;

  const { colors } = theme;
  const label = action === "approve" ? "승인하기" : "승인 취소";
  return (
    <View style={{ gap: 4, alignItems: "flex-start" }}>
      <ActionButton
        theme={theme}
        variant="secondary"
        label={pending ? "처리 중…" : label}
        accessibilityLabel={label}
        disabled={pending}
        onPress={() => {
          if (write.isBusy()) return;
          write.run(action === "approve");
        }}
      />
      {write.lastError ? (
        <Text style={{ color: colors.statusDanger, fontSize: 12 }} numberOfLines={2}>
          {writeErrorText(write.lastError).replace(/\s+/g, " ").trim()}
        </Text>
      ) : null}
    </View>
  );
}
