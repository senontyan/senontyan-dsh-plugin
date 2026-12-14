/**
 * Host half of the task-progress bundle.
 *
 * Registers a per-turn step ledger (`taskSteps`) that folds the session log
 * into the steps the Trajectory view shows: one "think" step per model step,
 * one "tool" step per tool call, each with a running/done status. The client
 * panel renders this ledger so every read, edit, command and thinking block
 * counts toward the progress bars. The ledger resets on every `turn/start`,
 * which is what makes the panel start empty each round.
 */

/** The projection registry only calls `.parse()`; a pass-through keeps this package dependency-free. */
const passThrough = { parse: (value) => value }

/**
 * A short, human label for one tool call: the tool name plus a path/command
 * when the arguments carry one.
 * @param name - recorded tool name.
 * @param rawArgs - raw JSON argument string as the model produced it.
 * @returns the display label.
 */
function toolLabel(name, rawArgs) {
  try {
    const args = JSON.parse(rawArgs)
    if (args && typeof args === 'object') {
      const detail = args.path || args.file || args.file_path || args.command || args.pattern || args.query || args.url || ''
      if (typeof detail === 'string' && detail.length > 0) {
        const normalized = detail.split('\\').join('/')
        const short = normalized.length > 44 ? normalized.slice(0, 42) + '…' : normalized
        return name + ' · ' + short
      }
    }
  } catch (error) {
    /* not JSON: keep the bare tool name */
  }
  return name
}

/** The session-projection registry supplies the drive; this plugin owns only the fold. */
export const inject = ['sessionProjections']

/**
 * Register the `taskSteps` projection unit.
 * @param ctx - registrant context carrying the projection registry.
 * @returns when the registration settles.
 */
export async function apply(ctx) {
  await ctx.sessionProjections.register({
    key: 'taskSteps',
    stateSchema: passThrough,
    stateVersion: 1,
    init: () => ({ turn: 0, steps: [] }),
    apply: (state, event) => {
      const data = event.data
      switch (event.type) {
        case 'turn/start':
          return { turn: data.turn, steps: [] }
        case 'step/start':
          return {
            ...state,
            steps: [
              ...state.steps,
              {
                id: 'think-' + data.turn + '-' + data.step,
                kind: 'think',
                label: '思考',
                status: 'running',
                step: data.step,
              },
            ],
          }
        case 'tool/call': {
          const steps = state.steps.map(step => (
            step.kind === 'think' && step.step === data.step && step.status === 'running'
              ? { ...step, status: 'done' }
              : step
          ))
          steps.push({
            id: 'call-' + String(data.callId),
            kind: 'tool',
            label: toolLabel(data.name, data.arguments),
            status: 'running',
            step: data.step,
          })
          return { ...state, steps }
        }
        case 'tool/result':
          return {
            ...state,
            steps: state.steps.map(step => (
              step.id === 'call-' + String(data.callId) ? { ...step, status: 'done' } : step
            )),
          }
        case 'step/end':
          return {
            ...state,
            steps: state.steps.map(step => (
              step.step === data.step && step.status === 'running' ? { ...step, status: 'done' } : step
            )),
          }
        case 'turn/end':
          return {
            ...state,
            steps: state.steps.map(step => (
              step.status === 'running' ? { ...step, status: 'done' } : step
            )),
          }
        case 'user/message': {
          const source = data && data.source
          const sourceKind = source && source.kind
          if (sourceKind === 'user') return state
          return {
            ...state,
            steps: [
              ...state.steps,
              {
                id: 'ctx-' + String(data.id),
                kind: 'context',
                label: '上下文注入',
                status: 'done',
                step: -1,
              },
            ],
          }
        }
        default:
          return state
      }
    },
    wire: { viewSchema: passThrough, view: state => state, summary: false },
  })
}
