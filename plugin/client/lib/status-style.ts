import type { PluginTheme } from "@getpaseo/plugin";

export type Tone = "success" | "warning" | "danger" | "accent" | "muted";

export function toneColor(colors: PluginTheme["colors"], tone: Tone): string {
  switch (tone) {
    case "success":
      return colors.statusSuccess;
    case "warning":
      return colors.statusWarning;
    case "danger":
      return colors.statusDanger;
    case "accent":
      return colors.accent;
    case "muted":
      return colors.foregroundMuted;
  }
}

export function stateTone(state: "opened" | "closed" | "locked" | "merged"): Tone {
  if (state === "opened") return "success";
  if (state === "merged") return "accent";
  return "muted";
}

const RUNNING = new Set(["running", "pending", "created", "preparing", "waiting_for_resource"]);

export function ciTone(status: string | null): Tone {
  if (status === "success") return "success";
  if (status === "failed" || status === "canceled") return "danger";
  if (status !== null && RUNNING.has(status)) return "warning";
  return "muted";
}
