# Task progress

A right-Sidebar panel with **three progress bars** — overall, thinking and
tasks — that turns the current session's task list into a plan totaling
**100%**.

## What it does

- Reads the session's projected todo list — the same list the agent maintains
  for the session. New or edited todos appear in the panel immediately.
- Adds a built-in **Thinking** item that behaves like a task: it has its own
  **importance** (1–5), **estimated time** in minutes (15–480, steps of 15) and
  a status (pending / in progress / done). Its weight is
  `importance × minutes`, and it takes a share of the 100% just like every
  task.
- Every task also gets an importance and estimated time, editable in the
  panel's task cards; a task's weight is `importance × minutes`.
- Allocates the 100% in proportion to those weights across Thinking and all
  tasks, and shows the allocation as a segmented bar plus a legend.
- Draws three bars:
  - **Overall** — the share-weighted average over Thinking and every task.
  - **Thinking** — the Thinking item's status-derived progress (pending 0%,
    in progress 50%, done 100%), with its share of the 100%.
  - **Tasks** — the weighted average over the task list only, with its share.
- Each task card shows its share, weight and a status-derived progress bar.
- Shows the planned total time and remembers weights and the Thinking status
  in the browser's local storage, keyed by session, so they survive a reload.

## How to open it

1. Expand the right Sidebar (its expand button sits in the conversation header).
2. Pick **Task progress** on the guide page. It opens as a tab in the panel.

The tab must be opened again in a new session; the Sidebar starts collapsed and
empty. Right-click the tab to close it; the usual Sidebar layout actions still
apply.

## Limitations

- The panel is a read-model view for tasks: it reads the todo projection and
  never changes the agent's task list. Thinking is the only item whose status
  you set by hand.
- Task progress is derived from the todo status alone. A task marked in
  progress shows 50% regardless of how far along it really is.
- Importance and estimated time are entered by hand. A fresh list starts
  uniformly (every task and Thinking default to importance 3, 30 minutes), so
  the split is even until you tune it.
- Weights and the Thinking status live in this browser's local storage. They do
  not sync across devices, windows, or a cleared browser profile, and task
  weights are keyed by task text, so renaming a task resets its weight.
- Percentages in the legend are rounded independently, so they can add up to
  99.9%; the allocation bar itself is exact.
