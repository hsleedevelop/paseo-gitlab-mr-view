export type PositionLike = { path: string; line: number | null; side: "new" | "old" };

/** `path:line` without the deleted marker, for chips that show it as a separate badge. */
export function positionText(position: PositionLike | null): string | null {
  if (!position) return null;
  return position.line === null ? position.path : `${position.path}:${position.line}`;
}

export function isDeletedLine(position: PositionLike | null): boolean {
  return position !== null && position.side === "old" && position.line !== null;
}
