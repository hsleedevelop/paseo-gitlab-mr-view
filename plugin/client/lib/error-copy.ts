import type { MrError } from "../../shared/contracts";

export const COPY: Record<MrError["code"], string> = {
  NO_DIRECTORY: "이 워크스페이스에는 저장소가 없습니다.",
  NOT_GITLAB: "이 저장소의 git remote가 glab에 등록된 GitLab 프로젝트를 가리키지 않습니다.",
  GLAB_NOT_FOUND: "glab을 찾을 수 없습니다. `brew install glab` 후 다시 시도하세요.",
  AUTH: "GitLab 인증에 실패했습니다. 터미널에서 `glab auth status`를 확인하세요.",
  NETWORK: "GitLab에 연결하지 못했습니다.",
  UNKNOWN: "MR 정보를 불러오지 못했습니다.",
  UNKNOWN_RESULT: "게시 여부를 확인하지 못했습니다. 목록에서 확인한 뒤 필요하면 다시 등록하세요.",
  FORBIDDEN: "이 작업을 할 권한이 없습니다.",
  NOT_FOUND: "대상을 찾을 수 없습니다. 목록을 새로 고치세요.",
};
