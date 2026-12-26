import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export const name = 'global-tasks'
export const inject = ['tools', 'systemPrompt', 'commands', 'storageDomain']

const DOMAIN_NAME = 'global_tasks'
const TABLE_NAME = 'tasks'
const LEGACY_TASKS_PATH = path.join(os.homedir(), '.dsh', 'task-manager', 'tasks.json')
const AGENTS_PATH = path.join(os.homedir(), '.dsh', 'AGENTS.md')
const BEGIN_MARKER = '<!-- dsh-global-tasks:begin -->'
const END_MARKER = '<!-- dsh-global-tasks:end -->'
const PROMPT_ORDER = 450
const ACTIONS = ['list', 'get', 'create', 'update', 'set_enabled', 'delete']
const MAX_BODY_BYTES = 64 * 1024

// ---------------------------------------------------------------------------
// 数据格式：每条任务是一个纯 JSON 记录，存储在 DSH 的 storage domain 中。

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parseTask(raw) {
  if (!isRecord(raw)) throw new Error('task record must be an object')
  for (const field of ['id', 'name', 'description', 'content', 'createdAt', 'updatedAt']) {
    if (typeof raw[field] !== 'string') throw new Error(`task record field "${field}" must be a string`)
  }
  if (raw.id.trim() === '') throw new Error('task record id must not be empty')
  if (raw.name.trim() === '') throw new Error('task record name must not be empty')
  if (raw.content.trim() === '') throw new Error('task record content must not be empty')
  if (typeof raw.enabled !== 'boolean') throw new Error('task record field "enabled" must be a boolean')
  let sessionId = null
  if (raw.sessionId !== undefined && raw.sessionId !== null) {
    if (typeof raw.sessionId !== 'string' || raw.sessionId.trim() === '') {
      throw new Error('task record field "sessionId" must be a non-empty string or null')
    }
    sessionId = raw.sessionId.trim()
  }
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description,
    enabled: raw.enabled,
    content: raw.content,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    sessionId,
  }
}

function normalizeTaskSession(task) {
  const sessionId = typeof task.sessionId === 'string' && task.sessionId.trim() !== ''
    ? task.sessionId.trim()
    : null
  return { ...task, sessionId }
}

function parseMeta(raw) {
  if (!isRecord(raw)) throw new Error('invalid global-tasks metadata')
  return { legacyMigrated: raw.legacyMigrated === true }
}

function withSafeParse(parse) {
  return {
    parse,
    safeParse(value) {
      try {
        return { success: true, data: parse(value) }
      } catch (error) {
        return { success: false, error }
      }
    },
  }
}

const taskSchema = withSafeParse(parseTask)
const metaSchema = withSafeParse(parseMeta)

const taskDomainSpec = {
  name: DOMAIN_NAME,
  version: 1,
  tables: {
    [TABLE_NAME]: { valueSchema: taskSchema },
  },
  global: {
    schema: metaSchema,
    initial: { legacyMigrated: false },
  },
}

// ---------------------------------------------------------------------------
// 旧系统版（WinForms + AGENTS.md）的一次性迁移。

function toIsoTimestamp(value) {
  if (typeof value !== 'string' || value.trim() === '') return null
  const time = Date.parse(value)
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}

async function readLegacyTasks() {
  let raw
  try {
    raw = await fs.readFile(LEGACY_TASKS_PATH, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return []
    throw error
  }
  const data = JSON.parse(raw.replace(/^\uFEFF/, ''))
  const entries = Array.isArray(data?.tasks) ? data.tasks : []
  const result = []
  const seen = new Set()
  for (const entry of entries) {
    if (!isRecord(entry)) continue
    const id = typeof entry.id === 'string' && entry.id.trim() !== '' ? entry.id.trim() : null
    const name = typeof entry.name === 'string' && entry.name.trim() !== ''
      ? entry.name.trim()
      : id
    const content = typeof entry.content === 'string' ? entry.content.trim() : ''
    if (!id || !name || content === '' || seen.has(id)) continue
    seen.add(id)
    const updatedAt = toIsoTimestamp(entry.updatedAt) ?? new Date().toISOString()
    const createdAt = toIsoTimestamp(entry.createdAt) ?? updatedAt
    result.push({
      id,
      name,
      description: typeof entry.description === 'string' ? entry.description : '',
      enabled: entry.enabled !== false,
      content,
      createdAt,
      updatedAt,
      sessionId: null,
    })
  }
  return result
}

async function scrubLegacyAgentsSection() {
  let text
  try {
    text = await fs.readFile(AGENTS_PATH, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return
    throw error
  }
  const begin = text.indexOf(BEGIN_MARKER)
  if (begin < 0) return
  const end = text.indexOf(END_MARKER, begin)
  if (end < 0) return
  const after = end + END_MARKER.length
  const beforePart = text.slice(0, begin).replace(/\s+$/, '')
  const afterPart = text.slice(after).replace(/^\s+/, '')
  let updated
  if (beforePart && afterPart) updated = `${beforePart}\n\n${afterPart}`
  else if (beforePart) updated = `${beforePart}\n`
  else if (afterPart) updated = `${afterPart}\n`
  else updated = ''
  await fs.writeFile(AGENTS_PATH, updated, 'utf8')
}

async function migrateLegacy(opened, ctx) {
  const meta = opened.global.get()
  if (meta.legacyMigrated) return
  const table = opened.table(TABLE_NAME)
  let ok = true

  if (table.size === 0) {
    let legacy = []
    try {
      legacy = await readLegacyTasks()
    } catch (error) {
      ok = false
      ctx.logger?.warn?.(`[global-tasks] 读取旧任务失败：${error instanceof Error ? error.message : String(error)}`)
    }
    for (const task of legacy) {
      try {
        if (!table.get(task.id)) await table.put(task.id, task)
      } catch (error) {
        ok = false
        ctx.logger?.warn?.(`[global-tasks] 导入旧任务「${task.name}」失败：${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  try {
    await scrubLegacyAgentsSection()
  } catch (error) {
    ok = false
    ctx.logger?.warn?.(`[global-tasks] 清理旧 AGENTS.md 区块失败：${error instanceof Error ? error.message : String(error)}`)
  }

  if (ok) await opened.global.set({ legacyMigrated: true })
}

// ---------------------------------------------------------------------------
// 任务操作

function readTasks(table) {
  const tasks = []
  for (const [, task] of table.entries()) tasks.push(normalizeTaskSession(task))
  tasks.sort((a, b) => {
    const byTime = a.createdAt.localeCompare(b.createdAt)
    return byTime !== 0 ? byTime : a.name.localeCompare(b.name, 'zh-CN')
  })
  return tasks
}

function requireId(args) {
  if (typeof args.id !== 'string' || args.id.trim() === '') {
    throw new Error('该操作需要提供任务 id；请先用 list 查看当前任务。')
  }
  return args.id.trim()
}

function requireName(value, label = '任务名称') {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${label}不能为空。`)
  }
  return value.trim()
}

function requireContent(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('任务规则内容不能为空。')
  }
  return value.trim()
}

function getTaskOrThrow(table, id) {
  const task = table.get(id)
  if (!task) {
    throw new Error(`找不到 id 为「${id}」的全局任务。可能已被删除；请先用 list 查看当前任务。`)
  }
  return normalizeTaskSession(task)
}

function findTaskBySession(table, sessionId, exceptId) {
  for (const [, task] of table.entries()) {
    const ownerSession = typeof task.sessionId === 'string' && task.sessionId.trim() !== ''
      ? task.sessionId.trim()
      : null
    if (task.id !== exceptId && ownerSession === sessionId) return normalizeTaskSession(task)
  }
  return null
}

function assertUniqueName(table, name, exceptId) {
  for (const [, task] of table.entries()) {
    if (task.id !== exceptId && task.name === name) {
      throw new Error(`已存在同名任务「${name}」（id: ${task.id}），请换一个名称。`)
    }
  }
}

async function createTask(table, args, currentSessionId) {
  const name = requireName(args.name)
  const content = requireContent(args.content)
  assertUniqueName(table, name)
  if (args.description !== undefined && typeof args.description !== 'string') {
    throw new Error('任务简介必须是字符串。')
  }
  if (args.enabled !== undefined && typeof args.enabled !== 'boolean') {
    throw new Error('enabled 必须是布尔值。')
  }
  const now = new Date().toISOString()
  let sessionId = null
  if (typeof currentSessionId === 'string' && currentSessionId.trim() !== '') {
    const candidate = currentSessionId.trim()
    if (!findTaskBySession(table, candidate)) sessionId = candidate
  }
  const task = {
    id: `task-${randomUUID().replace(/-/g, '').slice(0, 8)}`,
    name,
    description: args.description === undefined ? '' : args.description,
    enabled: args.enabled === undefined ? true : args.enabled,
    content,
    createdAt: now,
    updatedAt: now,
    sessionId,
  }
  await table.put(task.id, task)
  return task
}

async function updateTask(table, args) {
  const id = requireId(args)
  const current = getTaskOrThrow(table, id)
  if (args.name === undefined && args.description === undefined && args.content === undefined && args.enabled === undefined) {
    throw new Error('update 至少需要修改 name、description、content、enabled 中的一项。')
  }
  if (args.description !== undefined && typeof args.description !== 'string') {
    throw new Error('任务简介必须是字符串。')
  }
  if (args.enabled !== undefined && typeof args.enabled !== 'boolean') {
    throw new Error('enabled 必须是布尔值。')
  }
  const name = args.name === undefined ? current.name : requireName(args.name)
  if (name !== current.name) assertUniqueName(table, name, id)
  const next = {
    ...current,
    name,
    description: args.description === undefined ? current.description : args.description,
    content: args.content === undefined ? current.content : requireContent(args.content),
    enabled: args.enabled === undefined ? current.enabled : args.enabled,
    updatedAt: new Date().toISOString(),
  }
  await table.put(id, next)
  return next
}

async function setTaskEnabled(table, args) {
  const id = requireId(args)
  if (typeof args.enabled !== 'boolean') throw new Error('set_enabled 需要布尔值 enabled。')
  const current = getTaskOrThrow(table, id)
  const next = { ...current, enabled: args.enabled, updatedAt: new Date().toISOString() }
  await table.put(id, next)
  return next
}

async function bindTaskSession(table, args) {
  const id = requireId(args)
  if (typeof args.sessionId !== 'string' || args.sessionId.trim() === '') {
    throw new Error('bind-session 需要提供非空字符串 sessionId。')
  }
  const sessionId = args.sessionId.trim()
  const current = getTaskOrThrow(table, id)
  const owner = findTaskBySession(table, sessionId, id)
  if (owner) {
    throw new Error(`该对话已绑定到全局任务「${owner.name}」（${owner.id}），不能再绑定到「${current.name}」。`)
  }
  if (current.sessionId === sessionId) return current
  const next = { ...current, sessionId, updatedAt: new Date().toISOString() }
  await table.put(id, next)
  return next
}

// ---------------------------------------------------------------------------
// 系统提示与文本渲染

function buildPrompt(current) {
  if (!current) return ''
  const tasks = readTasks(current.table(TABLE_NAME)).filter(task => task.enabled)
  if (tasks.length === 0) return ''
  const lines = [
    '## 全局任务',
    '',
    '以下是用户通过 DSH 全局任务管理开启的全局任务。任务内容可能会被用户修改、开启或关闭；未列出的任务当前处于关闭状态。',
    '',
  ]
  for (const task of tasks) {
    lines.push(`### 全局任务：${task.name}（id: ${task.id}）`, '', task.content.trim(), '')
  }
  return lines.join('\n').trimEnd()
}

function renderTaskList(tasks) {
  if (tasks.length === 0) return '当前没有全局任务。可以直接在对话中让助手新增一个。'
  const onCount = tasks.filter(task => task.enabled).length
  const lines = [`共 ${tasks.length} 个全局任务，${onCount} 个已开启：`]
  for (const task of tasks) {
    lines.push(`- [${task.enabled ? '开' : '关'}] ${task.name}（${task.id}）${task.description ? ` — ${task.description}` : ''}`)
  }
  return lines.join('\n')
}

function renderTaskDetail(task) {
  return [
    `名称：${task.name}`,
    `id：${task.id}`,
    `状态：${task.enabled ? '已开启' : '已关闭'}`,
    `简介：${task.description || '（无）'}`,
    '内容：',
    task.content,
  ].join('\n')
}

function toOutputTask(task) {
  const { sessionId, ...rest } = task
  return sessionId ? { ...rest, sessionId } : rest
}

function commandUsage() {
  return '用法：/global-tasks [list | on <名称或id> | off <名称或id>]'
}

function findTaskForQuery(tasks, query) {
  const byId = tasks.find(task => task.id === query)
  if (byId) return { task: byId }
  const exactNames = tasks.filter(task => task.name === query)
  if (exactNames.length === 1) return { task: exactNames[0] }
  if (exactNames.length > 1) return { ambiguous: exactNames }
  const q = query.toLowerCase()
  const partial = tasks.filter(task => task.name.toLowerCase().includes(q) || task.id.toLowerCase().includes(q))
  if (partial.length === 1) return { task: partial[0] }
  if (partial.length > 1) return { ambiguous: partial }
  return {}
}

async function runCommand(current, rawInput) {
  const input = rawInput.trim()
  const table = current.table(TABLE_NAME)
  if (input === '' || /^(list|ls)$/i.test(input)) {
    return { kind: 'success', text: renderTaskList(readTasks(table)) }
  }
  if (/^(help|-h|--help)$/i.test(input)) {
    return { kind: 'success', text: commandUsage() }
  }
  const [verbRaw, ...rest] = input.split(/\s+/)
  const verb = verbRaw.toLowerCase()
  if (verb === 'show' || verb === 'get') {
    const query = rest.join(' ').trim()
    if (!query) return { kind: 'error', text: commandUsage() }
    const tasks = readTasks(table)
    const found = findTaskForQuery(tasks, query)
    if (found.ambiguous) {
      return { kind: 'error', text: `「${query}」匹配到多个任务：${found.ambiguous.map(t => `${t.name}（${t.id}）`).join('、')}。请改用 id。` }
    }
    if (!found.task) return { kind: 'error', text: `找不到任务「${query}」。可用 /global-tasks list 查看。` }
    return { kind: 'success', text: renderTaskDetail(found.task) }
  }
  if (verb !== 'on' && verb !== 'off') return { kind: 'error', text: commandUsage() }
  const query = rest.join(' ').trim()
  if (!query) return { kind: 'error', text: `请提供要${verb === 'on' ? '开启' : '关闭'}的任务名称或 id。\n${commandUsage()}` }
  const tasks = readTasks(table)
  const found = findTaskForQuery(tasks, query)
  if (found.ambiguous) {
    return { kind: 'error', text: `「${query}」匹配到多个任务：${found.ambiguous.map(t => `${t.name}（${t.id}）`).join('、')}。请改用 id。` }
  }
  if (!found.task) return { kind: 'error', text: `找不到任务「${query}」。可用 /global-tasks list 查看。` }
  const enabled = verb === 'on'
  const next = await setTaskEnabled(table, { id: found.task.id, enabled })
  return {
    kind: 'success',
    text: `${enabled ? '已开启' : '已关闭'}全局任务「${next.name}」（${next.id}）。后续对话生效。`,
  }
}

// ---------------------------------------------------------------------------
// 供可视化面板使用的 HTTP 辅助函数。

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    request.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        settled = true
        reject(new Error('请求体过大。'))
        request.resume()
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      if (settled) return
      settled = true
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        if (text.trim() === '') {
          resolve({})
          return
        }
        const parsed = JSON.parse(text)
        if (!isRecord(parsed)) throw new Error('请求体必须是 JSON 对象。')
        resolve(parsed)
      } catch (error) {
        reject(new Error(`请求体不是有效的 JSON 对象：${error instanceof Error ? error.message : String(error)}`))
      }
    })
    request.on('error', (error) => {
      if (settled) return
      settled = true
      reject(error)
    })
  })
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload)
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  response.end(body)
}

// ---------------------------------------------------------------------------
// 工具定义

const TASK_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    enabled: { type: 'boolean' },
    content: { type: 'string' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
    sessionId: { type: 'string' },
  },
  required: ['id', 'name', 'description', 'enabled', 'content', 'createdAt', 'updatedAt'],
}

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    ok: { type: 'boolean' },
    action: { type: 'string' },
    message: { type: 'string' },
    tasks: { type: 'array', items: TASK_OUTPUT_SCHEMA },
    task: TASK_OUTPUT_SCHEMA,
  },
  required: ['ok', 'action', 'message'],
}

const ACTION_TITLES = {
  list: '查看全局任务',
  get: '读取全局任务',
  create: '新增全局任务',
  update: '修改全局任务',
  set_enabled: '开关全局任务',
  delete: '删除全局任务',
}

export function apply(ctx) {
  let domain
  let disposed = false
  let ready

  const initialize = async () => {
    const existing = ctx.storageDomain.get?.(taskDomainSpec.name)
    if (existing) {
      await existing.close()
    }
    const opened = await ctx.storageDomain.open(taskDomainSpec)
    if (disposed) {
      await opened.close()
      throw new Error('插件已卸载')
    }
    domain = opened
    try {
      await migrateLegacy(opened, ctx)
    } catch (error) {
      ctx.logger?.warn?.(`[global-tasks] 旧任务迁移失败：${error instanceof Error ? error.message : String(error)}`)
    }
    return opened
  }

  ready = initialize()
  ready.catch((error) => {
    ctx.logger?.error?.(`[global-tasks] 初始化失败：${error instanceof Error ? (error.stack ?? error.message) : String(error)}`)
  })

  const ensureDomain = async () => {
    try {
      return await ready
    } catch (error) {
      throw new Error(`全局任务存储不可用：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const toolDisposer = ctx.tools.register({
    name: 'global_task',
    description: '查询和管理用户的全局任务。全局任务是持久化的用户级规则，每条可独立开关；已开启的任务内容会自动进入系统提示，对所有会话生效。每个任务可在 DSH 的“全局任务”面板中绑定一个专属对话。用户要求查看、新增、修改、启用、停用或删除全局任务时使用此工具。修改或删除前先用 list/get 确认 id，且只在用户明确要求时改动。在当前对话中新增任务时，如果当前对话尚未绑定其他全局任务，新任务会自动绑定当前对话。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ACTIONS,
          description: '操作：list 列出全部任务，get 读取详情，create 新增，update 修改名称/简介/内容/状态，set_enabled 设置开关，delete 删除。',
        },
        id: {
          type: 'string',
          description: '任务 id；get、update、set_enabled、delete 必填。',
        },
        name: {
          type: 'string',
          description: '任务名称；create 必填，update 可选。',
        },
        description: {
          type: 'string',
          description: '任务简介，显示在列表中；create/update 可选。',
        },
        content: {
          type: 'string',
          description: '任务规则正文（Markdown）；create 必填，update 可选。开启后整段内容会进入系统提示。',
        },
        enabled: {
          type: 'boolean',
          description: '是否开启；create 省略时默认 true，update 可选，set_enabled 必填。',
        },
      },
      required: ['action'],
    },
    output: {
      schema: OUTPUT_SCHEMA,
      render(args, value) {
        const lines = [value.message]
        if (Array.isArray(value.tasks)) {
          for (const task of value.tasks) {
            lines.push(`- [${task.enabled ? '开' : '关'}] ${task.name}（${task.id}）${task.description ? ` — ${task.description}` : ''}`)
          }
        } else if (value.task && args.action !== 'delete') {
          lines.push('', renderTaskDetail(value.task))
        }
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    isConcurrencySafe(args) {
      return args.action === 'list' || args.action === 'get'
    },
    presentCall(args) {
      return {
        card: 'generic',
        title: `全局任务：${ACTION_TITLES[args.action] ?? args.action}`,
        kind: args.action === 'list' || args.action === 'get' ? 'read' : 'edit',
      }
    },
    async execute(args, exec) {
      const current = await ensureDomain()
      const table = current.table(TABLE_NAME)
      switch (args.action) {
        case 'list': {
          const tasks = readTasks(table)
          const onCount = tasks.filter(task => task.enabled).length
          return {
            ok: true,
            action: 'list',
            message: `共 ${tasks.length} 个全局任务，${onCount} 个已开启。`,
            tasks: tasks.map(toOutputTask),
          }
        }
        case 'get': {
          const task = toOutputTask(getTaskOrThrow(table, requireId(args)))
          return { ok: true, action: 'get', message: `已读取全局任务「${task.name}」。`, task }
        }
        case 'create': {
          const task = await createTask(table, args, exec?.agent?.id)
          return {
            ok: true,
            action: 'create',
            message: `已新增全局任务「${task.name}」（${task.id}），当前${task.enabled ? '已开启' : '已关闭'}，后续对话生效。`,
            task: toOutputTask(task),
          }
        }
        case 'update': {
          const task = await updateTask(table, args)
          return {
            ok: true,
            action: 'update',
            message: `已修改全局任务「${task.name}」（${task.id}），当前${task.enabled ? '已开启' : '已关闭'}，后续对话生效。`,
            task: toOutputTask(task),
          }
        }
        case 'set_enabled': {
          const task = await setTaskEnabled(table, args)
          return {
            ok: true,
            action: 'set_enabled',
            message: `已${task.enabled ? '开启' : '关闭'}全局任务「${task.name}」（${task.id}），后续对话生效。`,
            task: toOutputTask(task),
          }
        }
        case 'delete': {
          const id = requireId(args)
          const task = getTaskOrThrow(table, id)
          await table.delete(id)
          return {
            ok: true,
            action: 'delete',
            message: `已删除全局任务「${task.name}」（${task.id}）。`,
            task: toOutputTask(task),
          }
        }
        default:
          throw new Error(`未知操作：${String(args.action)}`)
      }
    },
  })

  const sectionDisposer = ctx.systemPrompt.section({
    name: 'global-tasks',
    order: PROMPT_ORDER,
    interpolate: false,
    text: () => buildPrompt(domain),
  })

  const commandDisposer = ctx.commands.register({
    name: 'global-tasks',
    description: '查看并一键开关全局任务',
    input: { hint: '[list | on <名称或id> | off <名称或id>]' },
    async handler(invocation) {
      try {
        const current = await ensureDomain()
        return await runCommand(current, invocation.rawInput)
      } catch (error) {
        return {
          kind: 'error',
          text: `操作失败：${error instanceof Error ? error.message : String(error)}`,
        }
      }
    },
  })

  // 可视化面板通过本插件的 HTTP 路由读写任务；DSH 的默认认证策略仍然生效。
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => {
      const disposers = []
      const registerExact = (path, handler) => {
        const dispose = webCtx.webServer.register({
          kind: 'exact',
          path,
          handler: async (request, response) => {
            try {
              await handler(request, response)
            } catch (error) {
              if (!response.headersSent) {
                sendJson(response, 400, {
                  ok: false,
                  error: error instanceof Error ? error.message : String(error),
                })
              } else {
                response.end()
              }
            }
          },
        })
        if (typeof dispose === 'function') disposers.push(dispose)
      }

      registerExact('/global-tasks/list', async (request, response) => {
        if (request.method !== 'GET') {
          response.setHeader('Allow', 'GET')
          sendJson(response, 405, { ok: false, error: '只支持 GET 请求。' })
          return
        }
        const current = await ensureDomain()
        sendJson(response, 200, { ok: true, tasks: readTasks(current.table(TABLE_NAME)) })
      })

      registerExact('/global-tasks/set-enabled', async (request, response) => {
        if (request.method !== 'POST') {
          response.setHeader('Allow', 'POST')
          sendJson(response, 405, { ok: false, error: '只支持 POST 请求。' })
          return
        }
        const body = await readJsonBody(request)
        const current = await ensureDomain()
        const task = await setTaskEnabled(current.table(TABLE_NAME), body)
        sendJson(response, 200, { ok: true, task })
      })

      registerExact('/global-tasks/bind-session', async (request, response) => {
        if (request.method !== 'POST') {
          response.setHeader('Allow', 'POST')
          sendJson(response, 405, { ok: false, error: '只支持 POST 请求。' })
          return
        }
        const body = await readJsonBody(request)
        const current = await ensureDomain()
        const task = await bindTaskSession(current.table(TABLE_NAME), body)
        sendJson(response, 200, { ok: true, task })
      })

      return () => {
        for (const dispose of disposers) {
          try {
            dispose()
          } catch {
            // 注销已发生；忽略重复释放
          }
        }
      }
    })
  })

  ctx.effect(() => () => {
    disposed = true
    for (const dispose of [commandDisposer, sectionDisposer, toolDisposer]) {
      try {
        dispose()
      } catch {
        // 注销已发生；忽略重复释放
      }
    }
    const current = domain
    domain = undefined
    if (current) {
      return current.close()
    }
    return undefined
  })
}
