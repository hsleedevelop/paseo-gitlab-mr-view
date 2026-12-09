export const CHANGES_PANEL_ID = "paseo/changes";

type ChangesLayout = {
  open(target: { panelId: string }, options?: { placement?: { type: "explorer" } }): unknown;
  explorer: { show(): void };
};

/** Opens Paseo's Changes tree in the workspace's Explorer. `open` reuses an open tab by default. */
export function openChangesIn(layout: ChangesLayout): boolean {
  try {
    layout.open({ panelId: CHANGES_PANEL_ID }, { placement: { type: "explorer" } });
    layout.explorer.show();
    return true;
  } catch {
    return false;
  }
}

/** Like `openChangesIn`, but also survives a layout lookup that fails (e.g. a workspace created a moment ago). */
export function openChangesFor(getLayout: () => ChangesLayout | null): boolean {
  let layout: ChangesLayout | null;
  try {
    layout = getLayout();
  } catch {
    return false;
  }
  return layout ? openChangesIn(layout) : false;
}

export const DIFF_PANEL_ID = "paseo/diff";

type DiffLayout = { open(target: { panelId: string }): unknown };

/** Opens Paseo's working-tree diff in the focused pane, reusing an open diff tab. */
export function openDiffFor(getLayout: () => DiffLayout | null): boolean {
  try {
    const layout = getLayout();
    if (!layout) return false;
    layout.open({ panelId: DIFF_PANEL_ID });
    return true;
  } catch {
    return false;
  }
}
