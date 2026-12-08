import { useIsMutating, useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@getpaseo/plugin/client/ui";
import type { MrError, WriteResult } from "../../shared/contracts";
import { draftStore } from "./draft-store";
import { discussionsKey } from "./discussions-query";

type Base<I> = {
  mutationKey: readonly unknown[];
  call: (input: I) => Promise<WriteResult>;
  cwd: string;
  iid: number;
  /** Queries refetched after a write; defaults to the thread list. */
  invalidateKeys?: readonly (readonly unknown[])[];
  /** Toast shown after a successful write. */
  successMessage: string;
};
type Options<I> = Base<I> &
  (
    | { draft?: undefined; postedText?: undefined }
    // Draft key cleared inside the mutation so a post that finishes after unmount still clears it,
    // but only if it still equals the posted text.
    | { draft: string; postedText: (input: I) => string }
  );

export function useReviewWrite<I>({ mutationKey, call, draft, postedText, cwd, iid, invalidateKeys, successMessage }: Options<I>) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const refresh = () =>
    Promise.all((invalidateKeys ?? [discussionsKey(cwd, iid)]).map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  const mutation = useMutation({
    mutationKey,
    mutationFn: async (input: I): Promise<WriteResult> => {
      let result: WriteResult;
      try {
        result = await call(input);
      } catch (error) {
        // A thrown write may already have been posted: treat it as unknown, never as a clean failure.
        result = { ok: false, error: { code: "UNKNOWN_RESULT", message: error instanceof Error ? error.message : String(error) } };
      }
      if (result.ok) {
        if (draft !== undefined && postedText !== undefined && draftStore.get(draft) === postedText(input)) {
          draftStore.clear(draft);
        }
        await refresh();
        toast.show(successMessage);
      } else if (result.error.code === "UNKNOWN_RESULT") {
        await refresh();
      }
      return result;
    },
  });
  const pending = useIsMutating({ mutationKey }) > 0;
  const results = useMutationState({ filters: { mutationKey }, select: (m) => m.state.data as WriteResult | undefined });
  const last = results[results.length - 1];
  const lastError: MrError | null = last && !last.ok ? last.error : null;
  // Synchronous check: useIsMutating (pending) lags one render behind a tap.
  const isBusy = () => queryClient.isMutating({ mutationKey }) > 0;
  return { run: (input: I) => mutation.mutate(input), pending, isBusy, lastError };
}
