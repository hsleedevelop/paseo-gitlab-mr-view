/** `https://host/group/repo/-/merge_requests/1` → `https://host/group/repo`. */
export function projectBaseUrl(mrWebUrl: string): string {
  const at = mrWebUrl.indexOf("/-/");
  return at >= 0 ? mrWebUrl.slice(0, at) : mrWebUrl;
}

/** GitLab writes attachments as root-relative `/uploads/...` links, relative to the project. */
export function absolutizeLinks(markdown: string, mrWebUrl: string): string {
  const base = projectBaseUrl(mrWebUrl);
  return markdown.replace(/\]\((\/uploads\/[^)\s]+)\)/g, (_, path: string) => `](${base}${path})`);
}
