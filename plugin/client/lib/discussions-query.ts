import { useRpc } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { mrDiscussionsRpc } from "../../shared/contracts";

export const discussionsKey = (cwd: string, iid: number) => ["mr.discussions", cwd, iid] as const;

export function useDiscussions(cwd: string, iid: number, revision: number | undefined) {
  const discussions = useRpc(mrDiscussionsRpc);
  return useQuery({
    queryKey: [...discussionsKey(cwd, iid), revision],
    queryFn: () => discussions({ cwd, iid }),
    enabled: iid > 0 && cwd !== "",
  });
}
