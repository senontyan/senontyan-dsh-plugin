/**
 * Task-progress panel for the right Sidebar. Display only.
 *
 * Reads the Host's `taskSteps` projection: one "think" step per model step and
 * one "tool" step per tool call, for the current turn. Every step is an item:
 * a running step is estimated by time (elapsed over a per-kind estimate) and a
 * done step is 100%. The panel shows an overall bar plus thinking/tool bars and
 * the step ledger, and starts empty on every new turn because the projection
 * resets at `turn/start`.
 */
window.__ModuleLoader__.load({
  id: '@local/task-progress',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback } = React

    const NS = 'taskProgress'
    const PKG = '@local/task-progress'
    const KIND = 'task-progress'
    const STORAGE_PREFIX = 'dsh.task-progress.v4.'
    const THINK_MINUTES = 1
    const TOOL_MINUTES = 2
    const THINKING_COLOR = '#7a6ff0'
    const TASK_COLOR = '#3b6cf6'
    const PALETTE = ['#3b6cf6', '#e8843c', '#2f9e6f', '#b451d0', '#d94f4f', '#0f9fb5']

    const dict = {
      zh: {
        'type.label': '任务进度',
        'guide.title': '任务进度',
        'guide.description': '把本轮每一次思考、读取、编辑、命令都算进进度条',
        'panel.title': '任务进度',
        'panel.overall': '总进度',
        'panel.thinking': '思考',
        'panel.task': '任务',
        'panel.tool': '工具',
        'panel.context': '上下文注入',
        'panel.empty': '等待本轮步骤…',
        'panel.progress': '进度',
        'panel.elapsed': '已用',
        'panel.estimate': '估',
        'panel.minutes': '分钟',
        'panel.total': '本轮步骤',
        'status.pending': '待开始',
        'status.in_progress': '进行中',
        'status.completed': '已完成',
      },
      en: {
        'type.label': 'Task progress',
        'guide.title': 'Task progress',
        'guide.description': 'Counts every thinking, read, edit and command step into the bars',
        'panel.title': 'Task progress',
        'panel.overall': 'Overall',
        'panel.thinking': 'Thinking',
        'panel.task': 'Tasks',
        'panel.tool': 'Tool',
        'panel.context': 'Context',
        'panel.empty': 'Waiting for this turn’s steps…',
        'panel.progress': 'Progress',
        'panel.elapsed': 'Elapsed',
        'panel.estimate': 'Est.',
        'panel.minutes': 'min',
        'panel.total': 'Steps',
        'status.pending': 'Pending',
        'status.in_progress': 'In progress',
        'status.completed': 'Done',
      },
    }

    const CSS = `
.tp-root { box-sizing: border-box; height: 100%; min-height: 0; overflow: auto; pointer-events: auto; padding: 14px 14px 22px; display: block;
  color: var(--dsw-alias-label-primary, #1f2328); font-size: 13px; line-height: 1.45;
  font-family: inherit; }
.tp-head { display: flex; align-items: baseline; gap: 8px; margin: 0 0 10px; }
.tp-title { font-size: 14px; font-weight: 600; }
.tp-overall-label { margin-left: auto; align-self: center; font-size: 11px;
  color: var(--dsw-alias-label-tertiary, #888); }
.tp-overall { font-variant-numeric: tabular-nums; font-size: 20px; font-weight: 650;
  color: var(--dsw-alias-brand-primary, #3b6cf6); }
.tp-bar { position: relative; height: 8px; border-radius: 999px; overflow: hidden;
  background: var(--dsw-alias-border-l3, rgba(0,0,0,.16)); }
.tp-overall-bar { height: 10px; }
.tp-fill { height: 100%; border-radius: 999px; background: var(--dsw-alias-brand-primary, #3b6cf6);
  transition: width .25s ease; }
.tp-bars { display: flex; flex-direction: column; gap: 8px; margin: 10px 0 14px; }
.tp-prow { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px;
  font-size: 12px; }
.tp-prow-label { font-weight: 500; color: var(--dsw-alias-label-secondary, #555); }
.tp-prow-track { height: 8px; }
.tp-prow-value { min-width: 38px; text-align: right; font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-secondary, #555); }
.tp-list { display: flex; flex-direction: column; gap: 10px; }
.tp-task { border: 1px solid var(--dsw-alias-border-l2, rgba(0,0,0,.1)); border-radius: var(--dsw-radius-lg, 10px);
  padding: 10px 10px 9px; background: var(--dsw-alias-bg-layer-1, rgba(255,255,255,.4)); }
.tp-task.done { opacity: .72; }
.tp-task-top { display: flex; align-items: flex-start; gap: 8px; }
.tp-kind { flex: none; padding: 0 6px; border-radius: 4px; font-size: 11px; line-height: 18px;
  color: var(--dsw-alias-label-tertiary, #888); border: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.12)); }
.tp-name { flex: 1 1 auto; min-width: 0; font-weight: 500; overflow-wrap: anywhere; }
.tp-mini { margin-top: 7px; }
.tp-mini .tp-bar { height: 6px; }
.tp-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 7px;
  color: var(--dsw-alias-label-tertiary, #888); font-size: 12px; }
.tp-status { flex: none; padding: 1px 7px; border-radius: 999px; font-size: 11px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.12)); }
.tp-empty { color: var(--dsw-alias-label-tertiary, #888); font-size: 13px; padding: 22px 4px;
  text-align: center; }
.tp-footer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 14px;
  color: var(--dsw-alias-label-tertiary, #888); font-size: 12px; }
`

    function pctText(value) {
      const rounded = Math.round(value * 10) / 10
      return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
    }

    function timeText(ms) {
      const seconds = Math.max(0, Math.round(ms / 1000))
      const minutes = Math.floor(seconds / 60)
      return String(minutes) + ':' + String(seconds % 60).padStart(2, '0')
    }

    function estimateProgress(startedAt, minutes, now) {
      if (startedAt === undefined || startedAt === null) return 3
      const total = Math.max(0.1, minutes) * 60 * 1000
      const elapsed = Math.max(0, now - startedAt)
      return Math.min(95, Math.max(3, (elapsed / total) * 100))
    }

    function storageKey(sessionId) {
      return STORAGE_PREFIX + (sessionId || 'default')
    }

    function loadState(sessionId) {
      try {
        const raw = window.localStorage.getItem(storageKey(sessionId))
        if (!raw) return { stepStarts: {} }
        const parsed = JSON.parse(raw)
        return { stepStarts: parsed && parsed.stepStarts && typeof parsed.stepStarts === 'object' ? parsed.stepStarts : {} }
      } catch (error) {
        return { stepStarts: {} }
      }
    }

    function saveState(sessionId, state) {
      try {
        window.localStorage.setItem(storageKey(sessionId), JSON.stringify(state))
      } catch (error) {
        /* private mode or quota: the panel keeps working in memory */
      }
    }

    function ProgressIcon(props) {
      const size = (props && props.size) || 16
      return h('svg', {
        viewBox: '0 0 16 16', width: size, height: size, fill: 'none', 'aria-hidden': 'true',
        className: props && props.className,
      },
      h('rect', { x: 1.5, y: 8.5, width: 3, height: 6, rx: 1, fill: 'currentColor', opacity: 0.45 }),
      h('rect', { x: 6.5, y: 5.5, width: 3, height: 9, rx: 1, fill: 'currentColor', opacity: 0.72 }),
      h('rect', { x: 11.5, y: 2, width: 3, height: 12.5, rx: 1, fill: 'currentColor' }))
    }

    function ProgressRow(props) {
      const { label, value, color } = props
      return h('div', { className: 'tp-prow' },
        h('span', { className: 'tp-prow-label' }, label),
        h('div', { className: 'tp-bar tp-prow-track' },
          h('div', { className: 'tp-fill', style: { width: pctText(value) + '%', background: color } })),
        h('span', { className: 'tp-prow-value' }, pctText(value) + '%'))
    }

    function StepRow(props) {
      const { step, color, t } = props
      const running = step.status !== 'done'
      return h('div', { className: 'tp-task' + (running ? '' : ' done') },
        h('div', { className: 'tp-task-top' },
          h('span', { className: 'tp-kind' }, step.kind === 'think' ? t('panel.thinking') : step.kind === 'tool' ? t('panel.tool') : t('panel.context')),
          h('span', { className: 'tp-name', title: step.label }, step.label)),
        h('div', { className: 'tp-mini' },
          h('div', { className: 'tp-bar' },
            h('div', { className: 'tp-fill', style: { width: pctText(step.progress) + '%', background: color } }))),
        h('div', { className: 'tp-meta' },
          h('span', { className: 'tp-status' }, t('status.' + (running ? 'in_progress' : 'completed'))),
          h('span', null, t('panel.progress') + ' ' + pctText(step.progress) + '%'),
          running
            ? h('span', null, t('panel.elapsed') + ' ' + timeText(step.elapsed) + ' / ' + t('panel.estimate') + ' ' + step.minutes + t('panel.minutes'))
            : null))
    }

    function TaskProgressPanel(props) {
      const { useProjection, t, sessionId } = props
      const panel = typeof useProjection === 'function' ? useProjection('taskSteps') : undefined
      const steps = panel && Array.isArray(panel.steps) ? panel.steps : []
      const [state, setState] = useState(() => loadState(sessionId))

      useEffect(() => { setState(loadState(sessionId)) }, [sessionId])

      const mutate = useCallback((recipe) => {
        setState(prev => {
          const next = recipe(prev)
          saveState(sessionId, next)
          return next
        })
      }, [sessionId])

      const [, setTick] = useState(0)
      const now = Date.now()
      const anyRunning = steps.some(step => step.status !== 'done')
      useEffect(() => {
        if (!anyRunning) return
        const timer = setInterval(() => setTick(value => value + 1), 1000)
        return () => clearInterval(timer)
      }, [anyRunning])

      useEffect(() => {
        const clock = Date.now()
        const stepStarts = {}
        let dirty = false
        for (const step of steps) {
          if (step.status === 'done') continue
          const existing = state.stepStarts[step.id]
          stepStarts[step.id] = existing === undefined ? clock : existing
          if (existing === undefined) dirty = true
        }
        if (Object.keys(stepStarts).length !== Object.keys(state.stepStarts).length) dirty = true
        if (!dirty) return
        mutate(prev => ({ ...prev, stepStarts }))
      }, [steps, state, mutate])

      const rows = steps.map((step, index) => {
        const running = step.status !== 'done'
        const minutes = step.kind === 'think' ? THINK_MINUTES : TOOL_MINUTES
        const startedAt = state.stepStarts[step.id]
        const elapsed = startedAt === undefined ? 0 : now - startedAt
        const progress = running ? estimateProgress(startedAt, minutes, now) : 100
        return {
          id: step.id, kind: step.kind, label: step.label, running, minutes, elapsed, progress,
          weight: minutes, color: step.kind === 'think' ? THINKING_COLOR : step.kind === 'context' ? '#8a8f98' : PALETTE[index % PALETTE.length],
        }
      })

      const weighted = (list) => {
        const total = list.reduce((sum, row) => sum + row.weight, 0)
        return total > 0 ? list.reduce((sum, row) => sum + (row.weight / total) * row.progress, 0) : 0
      }
      const thinkRows = rows.filter(row => row.kind === 'think')
      const toolRows = rows.filter(row => row.kind === 'tool')
      const thinkingProgress = weighted(thinkRows)
      const taskProgress = weighted(toolRows)
      const overall = weighted(rows)

      return h('div', { className: 'tp-root' },
        h('style', { key: 'task-progress-style' }, CSS),
        h('div', { className: 'tp-head' },
          h('span', { className: 'tp-title' }, t('panel.title')),
          h('span', { className: 'tp-overall-label' }, t('panel.overall')),
          h('span', { className: 'tp-overall' }, pctText(overall) + '%')),
        h('div', {
          className: 'tp-bar tp-overall-bar', role: 'progressbar', 'aria-label': t('panel.overall'),
          'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(overall),
        }, h('div', { className: 'tp-fill', style: { width: pctText(overall) + '%' } })),
        h('div', { className: 'tp-bars' },
          h(ProgressRow, { label: t('panel.thinking') + ' (' + thinkRows.length + ')', value: thinkingProgress, color: THINKING_COLOR }),
          h(ProgressRow, { label: t('panel.task') + ' (' + toolRows.length + ')', value: taskProgress, color: TASK_COLOR })),
        h('div', { className: 'tp-list' },
          rows.length > 0
            ? rows.map(row => h(StepRow, { key: row.id, step: row, color: row.color, t }))
            : h('div', { className: 'tp-empty' }, t('panel.empty'))),
        h('div', { className: 'tp-footer' },
          h('span', null, t('panel.total') + ': ' + rows.length)))
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, dict), 'task-progress: dictionaries')
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: PKG,
          kind: KIND,
          priority: 'extension',
          title: () => t('type.label'),
          guide: [{
            id: 'task-progress',
            order: 20,
            title: () => t('guide.title'),
            description: () => t('guide.description'),
            icon: ProgressIcon,
          }],
        }), 'task-progress: tab type')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab', key: PKG, locale: NS,
        }, TaskProgressPanel)), 'task-progress: tab body')
        ctx.inject(['sidebarRight'], (ctx) => {
          ctx.effect(() => {
            let lastSession
            let tries = 0
            let timer
            const stopTimer = () => {
              if (timer !== undefined) { clearInterval(timer); timer = undefined }
            }
            const open = () => {
              const sessionId = ctx.sidebarRight.mounted.getSnapshot()
              if (sessionId === undefined) return
              if (sessionId === lastSession) return
              try {
                ctx.sidebarRight.openTab(KIND)
                lastSession = sessionId
                stopTimer()
              } catch (error) {
                /* No session surface yet; the timer or the next notification retries. */
              }
            }
            const mounted = ctx.sidebarRight.mounted
            const unsubscribe = typeof mounted.subscribe === 'function' ? mounted.subscribe(open) : () => {}
            open()
            if (lastSession === undefined) {
              timer = setInterval(() => {
                tries += 1
                open()
                if (lastSession !== undefined || tries >= 30) stopTimer()
              }, 400)
            }
            return () => { unsubscribe(); stopTimer() }
          }, 'task-progress: auto-open')
        })
      },
    }
  },
})
