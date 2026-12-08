import type { MrError } from "../../shared/contracts";
import { COPY } from "./error-copy";

/** User-facing text for a failed write. UNKNOWN on a write means GitLab rejected the request, so show why. */
export function writeErrorText(error: MrError): string {
  if (error.code !== "UNKNOWN") return COPY[error.code];
  const firstLine = error.message.trim().split("\n")[0]?.trim().slice(0, 120) ?? "";
  return `요청이 거부되었습니다: ${firstLine}`;
}
