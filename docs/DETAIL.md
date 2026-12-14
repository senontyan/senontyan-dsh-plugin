# Task progress

A right-Sidebar panel that lists every step of the current turn — thinking, tool calls, and context injections — and drives a progress bar per item from its own time estimate.

## What it does

- The Host half registers a `taskSteps` session projection that folds the session log into this turn's step ledger: one "think" step per model step, one "tool" step per tool call (read/edit/command, with a short path or command), and one "context" step per synthetic context injection.
- The panel reads that ledger and lists each step; a running step advances by elapsed time over its estimate (thinking 1 min, tools 2 min), and a done step is 100%.
- Three overview bars: overall (all steps, weighted), thinking, and tasks (tool steps).
- The ledger resets on `turn/start`, so the panel starts empty each new turn.
- The panel is display only: it offers no manual controls.

## Opening it

- The right-Sidebar tab "Task progress"; after installation it opens automatically the first time you switch to a session.

## Layout

- `index.js` — Host half; registers the `taskSteps` session projection.
- `client.js` — browser half; the right-Sidebar panel.
- `locale/` — title and description for the Plugin Manager.
- `docs/DETAIL.md`, `docs/DETAIL.zh.md` — the plugin detail page.
- `icon.svg` — the plugin icon.

## Limitations

- The desktop app loads client modules only at startup, so updates need a full DSH restart.
- Estimates are fixed defaults (1 min thinking, 2 min tools), not predicted from the step's content.
- The panel shows the current turn; earlier turns stay in the session's trajectory.
- MIT License — see [LICENSE](../LICENSE).
