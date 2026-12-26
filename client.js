window.__ModuleLoader__.load({
  id: 'dsh-global-tasks',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React

    const PANEL_ID = 'global-tasks'
    const NEW_TASK_PROMPT = '请帮我新增一个全局任务。先询问我任务名称、简介和规则内容，确认后调用 global_task 的 create 操作创建。'

    const STYLE = `
.dsg-root {
  box-sizing: border-box;
  height: 100%;
  min-height: 100%;
  overflow-y: auto;
  padding: 28px 32px 40px;
  color: var(--dsw-alias-label-primary, #1f2328);
  background: var(--dsw-alias-bg-base, #ffffff);
  font-family: inherit;
}
.dsg-shell {
  max-width: 960px;
  margin: 0 auto;
}
.dsg-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}
.dsg-title {
  margin: 0;
  font-size: 24px;
  line-height: 1.3;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.dsg-subtitle {
  margin: 8px 0 0;
  color: var(--dsw-alias-label-secondary, #59636e);
  font-size: 13px;
  line-height: 1.6;
}
.dsg-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  flex: none;
}
.dsg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 14px;
  border-radius: var(--dsw-radius-md, 8px);
  border: 1px solid transparent;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
}
.dsg-btn:disabled {
  opacity: 0.55;
  cursor: default;
}
.dsg-btn-primary {
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
  background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary, #4d6bfe));
}
.dsg-btn-primary:hover:not(:disabled) {
  filter: brightness(0.96);
}
.dsg-btn-ghost {
  color: var(--dsw-alias-label-secondary, #59636e);
  background: transparent;
  border-color: var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.25));
}
.dsg-btn-ghost:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.1));
  color: var(--dsw-alias-label-primary, #1f2328);
}
.dsg-error {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-state-error-primary, #d1242f);
  border-radius: 8px;
  color: var(--dsw-alias-state-error-primary, #d1242f);
  font-size: 13px;
  line-height: 1.5;
}
.dsg-error-close {
  flex: none;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  padding: 0 2px;
  opacity: 0.8;
}
.dsg-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dsg-card {
  display: flex;
  align-items: stretch;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.25));
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-1, #ffffff);
  box-shadow: var(--dsw-shadow-lv1, 0 1px 2px rgba(0, 0, 0, 0.04));
  transition: border-color 0.15s ease, background 0.15s ease;
}
.dsg-card:hover {
  border-color: var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.4));
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #ffffff));
}
.dsg-card-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dsg-card-main:disabled {
  cursor: default;
  opacity: 0.65;
}
.dsg-avatar {
  flex: none;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-3, rgba(128, 128, 128, 0.12));
  color: var(--dsw-alias-brand-primary, #4d6bfe);
}
.dsg-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dsg-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dsg-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
}
.dsg-desc {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-secondary, #59636e);
  font-size: 13px;
  line-height: 1.5;
}
.dsg-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-tertiary, #818b98);
  font-size: 12px;
  line-height: 1.5;
}
.dsg-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}
.dsg-side {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding-left: 4px;
}
.dsg-state {
  color: var(--dsw-alias-label-secondary, #59636e);
  font-size: 12px;
  white-space: nowrap;
}
.dsg-state-on {
  color: var(--dsw-alias-state-success-primary, #1a7f37);
}
.dsg-switch {
  position: relative;
  flex: none;
  width: 42px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3, #c9cdd4);
  cursor: pointer;
  transition: background 0.18s ease;
}
.dsg-switch[aria-checked="true"] {
  background: var(--dsw-alias-brand-primary, #4d6bfe);
}
.dsg-switch:disabled {
  opacity: 0.55;
  cursor: default;
}
.dsg-switch-thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  transition: transform 0.18s ease;
}
.dsg-switch[aria-checked="true"] .dsg-switch-thumb {
  transform: translateX(18px);
}
.dsg-empty {
  padding: 48px 24px;
  border: 1px dashed var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.4));
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-1, #ffffff);
  text-align: center;
  color: var(--dsw-alias-label-secondary, #59636e);
}
.dsg-empty-title {
  margin: 0;
  color: var(--dsw-alias-label-primary, #1f2328);
  font-size: 15px;
  font-weight: 600;
}
.dsg-empty-text {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
}
.dsg-loading {
  padding: 32px 0;
  color: var(--dsw-alias-label-tertiary, #818b98);
  font-size: 13px;
  text-align: center;
}
.dsg-footer {
  margin-top: 16px;
  color: var(--dsw-alias-label-tertiary, #818b98);
  font-size: 12px;
  line-height: 1.6;
}
.dsg-card-main:focus-visible,
.dsg-switch:focus-visible,
.dsg-btn:focus-visible,
.dsg-error-close:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary, #4d6bfe);
  outline-offset: 2px;
}
`

    function apiUrl(path) {
      const relative = 'global-tasks/' + String(path).replace(/^\/+/, '')
      if (typeof document === 'undefined') return `/${relative}`
      const url = new URL(relative, document.baseURI)
      return `${url.pathname}${url.search}`
    }

    async function requestJson(path, options) {
      const init = { ...(options || {}), credentials: 'same-origin', cache: 'no-store' }
      const headers = { ...(init.headers || {}) }
      if (init.body !== undefined && headers['content-type'] === undefined) {
        headers['content-type'] = 'application/json'
      }
      init.headers = headers
      const response = await fetch(apiUrl(path), init)
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      if (!response.ok || !data || data.ok === false) {
        const message = data && typeof data.error === 'string'
          ? data.error
          : `请求失败（HTTP ${response.status}）`
        throw new Error(message)
      }
      return data
    }

    function errorMessage(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function pickWorkspaceId(workspaces, sessions) {
      const items = Array.isArray(workspaces && workspaces.items) ? workspaces.items : []
      const byId = (sessions && sessions.byId) || {}
      let selected
      let selectedTime = Number.NEGATIVE_INFINITY
      for (const workspace of items) {
        let latest = Number.NEGATIVE_INFINITY
        for (const sessionId of workspace.sessionIds || []) {
          const session = byId[sessionId]
          if (!session) continue
          const time = typeof session.updatedAt === 'number'
            ? session.updatedAt
            : Date.parse(session.updatedAt)
          if (Number.isFinite(time)) latest = Math.max(latest, time)
        }
        if (latest === Number.NEGATIVE_INFINITY) {
          const created = Date.parse(workspace.createdAt)
          latest = Number.isFinite(created) ? created : 0
        }
        if (selected === undefined || latest > selectedTime) {
          selected = workspace.workspaceId
          selectedTime = latest
        }
      }
      return selected
    }

    function formatTime(iso) {
      const time = Date.parse(iso)
      if (!Number.isFinite(time)) return ''
      try {
        return new Intl.DateTimeFormat('zh-CN', {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(new Date(time))
      } catch {
        return ''
      }
    }

    async function waitForBinding(ctx, sessionId) {
      for (let i = 0; i < 80; i += 1) {
        const binding = ctx.sessions.binding(sessionId)
        if (binding) return binding
        await new Promise(resolve => setTimeout(resolve, 25))
      }
      return undefined
    }

    async function seedDraft(ctx, sessionId, prompt) {
      const binding = await waitForBinding(ctx, sessionId)
      if (!binding) throw new Error('新对话尚未准备完成。')
      const conversation = ctx.get('conversation')
      if (!conversation || !conversation.input || typeof conversation.input.requestDraftInitialization !== 'function') {
        throw new Error('对话输入服务尚未准备完成。')
      }
      const result = conversation.input.requestDraftInitialization(binding, {
        prompt,
        whenDraftExists: 'append',
      })
      if (result === 'blocked') throw new Error('当前对话输入框暂时不可用。')
    }

    function GlobalTasksIcon({ size }) {
      const edge = typeof size === 'number' && size > 0 ? size : 20
      return h('svg', {
        width: edge,
        height: edge,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block', flex: 'none' },
      },
        h('path', { d: 'M4 7h9M4 12h9M4 17h6' }),
        h('circle', { cx: 18, cy: 7, r: 2 }),
        h('path', { d: 'M16 13h4M17 18h2' }))
    }

    function PlusIcon() {
      return h('svg', {
        width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 2, strokeLinecap: 'round', 'aria-hidden': true, focusable: 'false',
      }, h('path', { d: 'M12 5v14M5 12h14' }))
    }

    function RefreshIcon() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false',
      }, h('path', { d: 'M20 11a8 8 0 0 0-14.9-4M4 5v5h5M4 13a8 8 0 0 0 14.9 4M20 19v-5h-5' }))
    }

    function ChatIcon() {
      return h('svg', {
        width: 19, height: 19, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false',
      }, h('path', { d: 'M21 11.5a8.4 8.4 0 0 1-8.4 8.4H8l-4.5 2.5v-5.2A8.4 8.4 0 1 1 21 11.5Z' }),
        h('path', { d: 'M8.5 11.5h7M8.5 8.5h4.5' }))
    }

    return {
      name: 'global-tasks',
      inject: ['slots', 'layout', 'uiWorkspace', 'sessions', 'workspaces', 'conversation'],
      apply(ctx) {
        function GlobalTasksPage() {
          const [tasks, setTasks] = useState([])
          const [loading, setLoading] = useState(true)
          const [loadError, setLoadError] = useState('')
          const [actionError, setActionError] = useState('')
          const [busy, setBusy] = useState(null)
          const loadInFlight = useRef(false)
          const busyRef = useRef(null)
          busyRef.current = busy

          const loadTasks = useCallback(async (silent) => {
            if (loadInFlight.current) return
            loadInFlight.current = true
            if (!silent) setLoading(true)
            try {
              const data = await requestJson('list')
              setTasks(Array.isArray(data.tasks) ? data.tasks : [])
              setLoadError('')
            } catch (error) {
              setLoadError(`读取全局任务失败：${errorMessage(error)}`)
            } finally {
              loadInFlight.current = false
              if (!silent) setLoading(false)
            }
          }, [])

          useEffect(() => {
            void loadTasks(false)
            const timer = setInterval(() => {
              if (!busyRef.current) void loadTasks(true)
            }, 3000)
            const onFocus = () => {
              if (!busyRef.current) void loadTasks(true)
            }
            window.addEventListener('focus', onFocus)
            return () => {
              clearInterval(timer)
              window.removeEventListener('focus', onFocus)
            }
          }, [loadTasks])

          const refresh = useCallback(() => {
            setActionError('')
            void loadTasks(false)
          }, [loadTasks])

          const toggleTask = useCallback(async (task) => {
            if (busyRef.current) return
            const nextEnabled = !task.enabled
            setActionError('')
            setBusy({ id: task.id, kind: 'toggle' })
            setTasks(prev => prev.map(item => item.id === task.id ? { ...item, enabled: nextEnabled } : item))
            try {
              const data = await requestJson('set-enabled', {
                method: 'POST',
                body: JSON.stringify({ id: task.id, enabled: nextEnabled }),
              })
              if (data.task) {
                setTasks(prev => prev.map(item => item.id === task.id ? data.task : item))
              }
            } catch (error) {
              setTasks(prev => prev.map(item => item.id === task.id ? task : item))
              setActionError(`切换「${task.name}」失败：${errorMessage(error)}`)
            } finally {
              setBusy(null)
            }
          }, [])

          const openTask = useCallback(async (task) => {
            if (busyRef.current) return
            setActionError('')
            setBusy({ id: task.id, kind: 'open' })
            try {
              const sessions = ctx.sessions.list.getSnapshot()
              const workspaces = ctx.workspaces.list.getSnapshot()
              if (sessions.phase !== 'ready') {
                throw new Error('对话列表尚未加载完成，请稍后再试。')
              }
              const archived = Array.isArray(workspaces.archivedSessionIds) ? workspaces.archivedSessionIds : []
              let sessionId = task.sessionId
              let openedNew = false
              const available = typeof sessionId === 'string' && sessionId !== ''
                && Boolean(sessions.byId[sessionId]) && !archived.includes(sessionId)
              if (!available) {
                const workspaceId = pickWorkspaceId(workspaces, sessions)
                if (!workspaceId) throw new Error('请先打开一个工作区，再为全局任务创建专属对话。')
                sessionId = await ctx.sessions.create({ workspaceId })
                const data = await requestJson('bind-session', {
                  method: 'POST',
                  body: JSON.stringify({ id: task.id, sessionId }),
                })
                if (data.task) {
                  setTasks(prev => prev.map(item => item.id === task.id ? data.task : item))
                }
                openedNew = true
              }
              ctx.uiWorkspace.openSession(sessionId)
              if (openedNew) {
                const prompt = `这是全局任务「${task.name}」（id：${task.id}）的专属对话。请先读取它的当前规则，再听我说明要如何修改。`
                void seedDraft(ctx, sessionId, prompt).catch(error => {
                  console.warn('[global-tasks] 预填对话输入失败：', error)
                })
              }
            } catch (error) {
              setActionError(`打开「${task.name}」的对话失败：${errorMessage(error)}`)
            } finally {
              setBusy(null)
            }
          }, [])

          const createTask = useCallback(async () => {
            if (busyRef.current) return
            setActionError('')
            setBusy({ id: '__new__', kind: 'new' })
            try {
              const sessions = ctx.sessions.list.getSnapshot()
              const workspaces = ctx.workspaces.list.getSnapshot()
              if (sessions.phase !== 'ready') {
                throw new Error('对话列表尚未加载完成，请稍后再试。')
              }
              const workspaceId = pickWorkspaceId(workspaces, sessions)
              if (!workspaceId) throw new Error('请先打开一个工作区，再新建全局任务。')
              const sessionId = await ctx.sessions.create({ workspaceId })
              ctx.uiWorkspace.openSession(sessionId)
              void seedDraft(ctx, sessionId, NEW_TASK_PROMPT).catch(error => {
                console.warn('[global-tasks] 预填新任务对话输入失败：', error)
              })
            } catch (error) {
              setActionError(`新建全局任务失败：${errorMessage(error)}`)
            } finally {
              setBusy(null)
            }
          }, [])

          const errorBanner = (actionError || loadError)
            ? h('div', { className: 'dsg-error', role: 'alert' },
              h('span', null, actionError || loadError),
              h('button', {
                type: 'button',
                className: 'dsg-error-close',
                'aria-label': '关闭错误提示',
                onClick: () => {
                  setActionError('')
                  setLoadError('')
                },
              }, '×'))
            : null

          const onCount = tasks.filter(task => task.enabled).length
          const isBusy = Boolean(busy)
          const newBusy = busy && busy.kind === 'new'

          let content
          if (loading && tasks.length === 0) {
            content = h('div', { className: 'dsg-loading' }, '正在加载全局任务…')
          } else if (tasks.length === 0) {
            content = h('div', { className: 'dsg-empty' },
              h('p', { className: 'dsg-empty-title' }, '还没有全局任务'),
              h('p', { className: 'dsg-empty-text' }, '点击右上角「新建全局任务」，新任务会在一个专属对话中创建。'))
          } else {
            content = h('div', { className: 'dsg-list' },
              tasks.map(task => {
                const taskBusy = busy && busy.id === task.id
                const opening = taskBusy && busy.kind === 'open'
                const toggling = taskBusy && busy.kind === 'toggle'
                const description = task.description || task.content.replace(/\s+/g, ' ').slice(0, 100)
                const updated = formatTime(task.updatedAt)
                const sessionLabel = task.sessionId ? '已绑定对话' : '打开时自动创建对话'
                return h('div', { className: 'dsg-card', key: task.id },
                  h('button', {
                    type: 'button',
                    className: 'dsg-card-main',
                    disabled: isBusy,
                    title: task.sessionId ? '打开该全局任务的专属对话' : '为该全局任务创建并打开专属对话',
                    'aria-label': `打开全局任务「${task.name}」的对话`,
                    onClick: () => { void openTask(task) },
                  },
                  h('span', { className: 'dsg-avatar' }, ChatIcon()),
                  h('span', { className: 'dsg-info' },
                    h('span', { className: 'dsg-name-row' },
                      h('span', { className: 'dsg-name' }, task.name)),
                    h('span', { className: 'dsg-desc' }, description || '（无简介）'),
                    h('span', { className: 'dsg-meta' },
                      h('span', null, opening ? '正在打开对话…' : sessionLabel),
                      updated ? h('span', { className: 'dsg-dot', 'aria-hidden': true }) : null,
                      updated ? h('span', null, `更新于 ${updated}`) : null))),
                  h('span', { className: 'dsg-side' },
                    h('span', {
                      className: `dsg-state${task.enabled ? ' dsg-state-on' : ''}`,
                      'aria-hidden': true,
                    }, toggling ? '保存中…' : (task.enabled ? '已开启' : '已关闭')),
                    h('button', {
                      type: 'button',
                      role: 'switch',
                      className: 'dsg-switch',
                      'aria-checked': task.enabled,
                      'aria-label': `${task.enabled ? '关闭' : '开启'}全局任务：${task.name}`,
                      title: task.enabled ? '点击关闭' : '点击开启',
                      disabled: isBusy,
                      onClick: () => { void toggleTask(task) },
                    }, h('span', { className: 'dsg-switch-thumb', 'aria-hidden': true }))))
              }))
          }

          return h(React.Fragment, null,
            h('style', null, STYLE),
            h('div', { className: 'dsg-root' },
              h('div', { className: 'dsg-shell' },
                h('div', { className: 'dsg-header' },
                  h('div', null,
                    h('h1', { className: 'dsg-title' }, '全局任务'),
                    h('p', { className: 'dsg-subtitle' },
                      '每个全局任务对应一个专属对话；开启后，任务规则会自动进入后续对话的系统提示。')),
                  h('div', { className: 'dsg-actions' },
                    h('button', {
                      type: 'button',
                      className: 'dsg-btn dsg-btn-primary',
                      disabled: isBusy,
                      onClick: () => { void createTask() },
                    }, PlusIcon(), newBusy ? '正在新建…' : '新建全局任务'),
                    h('button', {
                      type: 'button',
                      className: 'dsg-btn dsg-btn-ghost',
                      disabled: isBusy || loading,
                      'aria-label': '刷新全局任务列表',
                      title: '刷新',
                      onClick: refresh,
                    }, RefreshIcon(), '刷新'))),
                errorBanner,
                tasks.length > 0
                  ? h('p', { className: 'dsg-subtitle', style: { marginTop: 0, marginBottom: 12 } },
                    `共 ${tasks.length} 个任务，${onCount} 个已开启。点击任务卡片打开它的对话，使用右侧开关启用或停用。`)
                  : null,
                content,
                h('p', { className: 'dsg-footer' },
                  '提示：在专属对话里直接告诉我你想新增、修改或开关哪个全局任务即可；修改会立即保存，并在后续对话中生效。')))
          )
        }

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 20,
          label: () => '全局任务',
        }, GlobalTasksIcon))

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
        }, GlobalTasksPage))
      },
    }
  },
})
