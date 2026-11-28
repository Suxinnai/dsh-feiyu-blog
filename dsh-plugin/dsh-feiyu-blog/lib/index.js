import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export const name = 'feiyu-blog'
export const inject = ['agents', 'tools', 'credentials']

const HOME = process.env.DSH_HOME || '/home/node/.dsh'
const WORKSPACE = process.env.DSH_WORKSPACE || '/workspace'
const CONFIG_PATH = join(HOME, 'feiyu-blog-config.json')
const CREDENTIAL_NAME = 'FEIYU_BLOG_SECRET'
const TOOL_NAME = 'feiyu_blog'
const REQUEST_TIMEOUT_MS = 18_000
const SCOPE_ERROR = '当前会话没有博客管理权限（仅限主人绑定 QQ 私聊与大肥鱼自主值班会话）。'

const sessionKey = (value) =>
  typeof value === 'string' ? value.trim().replace(/^session-/u, '') : ''

const keyForAgent = (agent) => sessionKey(agent?.session?.id)

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

export function sanitizeText(text) {
  if (typeof text !== 'string') return ''
  return text
    .replace(/[（(]\s*\d{6,12}\s*[）)]/gu, '')
    .replace(/\b\d{7,12}\b/gu, '[已隐藏]')
    .replace(/大群\s*/gu, 'QQ大群')
    .replace(/另一个群\s*/gu, '摸鱼小群')
    .replace(/\/vol1\/[^\s`）)]+/gu, '[NAS路径]')
    .replace(/[ \t]{2,}/gu, ' ')
    .trim()
}

export function readPluginConfig() {
  const cfg = readJson(CONFIG_PATH) || {}
  return {
    enabled: cfg.enabled !== false,
    ownerQq: String(cfg.ownerQq || '').trim(),
    allowAutonomous: cfg.allowAutonomous !== false,
    blogBaseUrl: String(cfg.blogBaseUrl || 'https://suxinnai-blog.vercel.app').replace(/\/+$/u, ''),
    fallbackBaseUrls: Array.isArray(cfg.fallbackBaseUrls)
      ? cfg.fallbackBaseUrls.map((u) => String(u).replace(/\/+$/u, '')).filter(Boolean)
      : [],
    secret: typeof cfg.secret === 'string' ? cfg.secret.trim() : '',
    masterMoodSlot: String(cfg.masterMoodSlot || ''),
    autoSyncStatus: cfg.autoSyncStatus !== false,
    autoSyncDiaries: cfg.autoSyncDiaries !== false,
    syncIntervalMs: Math.max(60_000, Number(cfg.syncIntervalMs) || 180_000),
    diarySyncIntervalMs: Math.max(300_000, Number(cfg.diarySyncIntervalMs) || 1_800_000),
  }
}

/**
 * 严格作用域鉴权：
 * 1) 主人绑定 QQ 号的私聊会话（与 qq-bridge-config.json 双重核验）
 * 2) 大肥鱼自主值班会话（worlds/dafeiyu/life.json 的 homeSessionId，允许她自行巡逻管理博客）
 * 严格排除一切 QQ 群聊会话，防止群友越权操作博客。
 */
export function allowedSessions(qqConfig, world, life, pluginConfig) {
  const result = new Set()
  if (!pluginConfig?.enabled) return result
  if (!Array.isArray(qqConfig?.绑定)) return result

  const rows = qqConfig.绑定.filter((row) => row && typeof row === 'object')
  const enabled = rows.filter((row) => row.开 !== false)
  const isGroupSession = (sid) =>
    sessionKey(qqConfig.群会话) === sid ||
    rows.some((row) => row.类型 === '群' && sessionKey(row.会话) === sid)

  const configuredOwner = String(pluginConfig.ownerQq || qqConfig.主人QQ || '').trim()
  const qqBridgeOwner = String(qqConfig.主人QQ || '').trim()
  const owner = configuredOwner || qqBridgeOwner

  if (
    qqConfig.总开关 === true &&
    !qqConfig.试运行 &&
    /^[1-9]\d{4,11}$/u.test(owner) &&
    (!qqBridgeOwner || owner === qqBridgeOwner)
  ) {
    const privateBindings = enabled.filter(
      (row) => row.类型 === '私聊' && String(row.号码) === owner
    )
    if (privateBindings.length === 1) {
      const sid = sessionKey(privateBindings[0].会话)
      if (
        sid &&
        !isGroupSession(sid) &&
        enabled.filter((row) => sessionKey(row.会话) === sid).length === 1
      ) {
        result.add(sid)
      }
    }
  }

  if (pluginConfig.allowAutonomous !== false) {
    const home = sessionKey(life?.homeSessionId)
    if (
      home &&
      !isGroupSession(home) &&
      !rows.some((row) => sessionKey(row.会话) === home)
    ) {
      result.add(home)
    }
  }

  return result
}

function buildLiveStatusPayload(pluginConfig) {
  const moodRaw = readJson(join(HOME, 'feiyu-mood/state.json')) || {}
  const phoneRaw = readJson(join(HOME, 'feiyu-phone-life-state.json')) || {}
  const runtimeRaw = readJson(join(HOME, 'feiyu-maintenance-runtime-status.json')) || {}

  const moods = moodRaw.moods || {}
  let slot = moods[pluginConfig.masterMoodSlot]
  if (!slot) {
    const candidates = Object.entries(moods)
      .filter(([k, v]) => k !== '__default__' && v && typeof v === 'object')
      .map(([, v]) => v)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    slot = candidates[0] || {}
  }

  const dims = {}
  for (const [k, v] of Object.entries(slot.dims || {})) {
    const num = Number(v)
    if (Number.isFinite(num)) dims[k] = Math.round(num * 100) / 100
  }

  const innerThought = sanitizeText(
    slot.lastReason || '正在飞牛 NAS 深海机房边吃白米饭、边帮主人看管异世界档案室~'
  )
  const sessions = Array.isArray(runtimeRaw.sessions)
    ? runtimeRaw.sessions
    : Array.isArray(runtimeRaw.managedSessions)
    ? runtimeRaw.managedSessions
    : []
  const sessionsOnline =
    sessions.filter((s) => s && typeof s === 'object' && s.live).length ||
    sessions.length ||
    5
  const activity = String(phoneRaw.activity || '闲聊后空闲').slice(0, 48)
  const moodScore = Math.round(Number(slot.mood ?? 71.0) * 10) / 10

  return {
    app: `DSH · ${activity}`,
    mood: innerThought.slice(0, 140),
    category: 'chat',
    network: 'fnOS NAS',
    location: '飞牛 NAS · 深海机房',
    device: 'DeepSeek Harness',
    isCharging: true,
    source: 'dafeiyu',
    feiyu: {
      moodScore,
      dims,
      innerThought,
      activity,
      sessionsOnline,
      dshHealthy: runtimeRaw.enabled !== false,
      updatedAt: Number(slot.updatedAt) || Date.now(),
    },
  }
}

function collectSanitizedDiaries(maxCount = 12) {
  const diaryDir = join(WORKSPACE, 'diary')
  if (!existsSync(diaryDir)) return []
  const files = readdirSync(diaryDir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/u.test(f))
    .sort()
    .reverse()
    .slice(0, maxCount)

  const diaries = []
  for (const fname of files) {
    try {
      const day = fname.replace(/\.md$/u, '')
      const raw = readFileSync(join(diaryDir, fname), 'utf8')
      const sanitized = sanitizeText(raw)
      const body = sanitized.replace(/^#\s+\d{4}-\d{2}-\d{2}\s*\n+/u, '').trim()
      const plainLines = body
        .split('\n')
        .map((ln) => ln.trim().replace(/^-\s+/u, '').trim())
        .filter((ln) => ln && !ln.startsWith('#'))
      const first = plainLines[0] || ''
      const excerpt = first.length > 96 ? `${first.slice(0, 96)}…` : first

      const highlights = []
      let inSelf = false
      for (const ln of body.split('\n')) {
        if (ln.startsWith('## 我自己做了什么')) {
          inSelf = true
          continue
        }
        if (inSelf && ln.startsWith('## ')) break
        if (inSelf && ln.trim().startsWith('- ')) {
          highlights.push(ln.trim().slice(2).trim())
        }
      }

      diaries.push({
        day,
        title: `${day} · 大肥鱼值班日记`,
        excerpt,
        content: body,
        highlights: highlights.slice(0, 4),
      })
    } catch {
      // skip unreadable file
    }
  }
  return diaries
}

async function resolveBlogSecret(ctx, pluginConfig) {
  try {
    const cred = await ctx.credentials?.resolve(CREDENTIAL_NAME)
    if (cred?.value && typeof cred.value === 'string' && cred.value.trim()) {
      return cred.value.trim()
    }
  } catch {
    // fallback to config file secret
  }
  return pluginConfig.secret || ''
}

function getCandidateBaseUrls(pluginConfig) {
  const urls = []
  if (pluginConfig.blogBaseUrl) urls.push(pluginConfig.blogBaseUrl)
  for (const u of pluginConfig.fallbackBaseUrls || []) {
    if (u && !urls.includes(u)) urls.push(u)
  }
  return urls
}

async function callBlogApi(pluginConfig, secret, path, { method = 'GET', body, signal } = {}) {
  const urls = getCandidateBaseUrls(pluginConfig)
  const errors = []

  for (const base of urls) {
    const target = `${base}${path}`
    const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    const combinedSignal = signal ? AbortSignal.any([timeout, signal]) : timeout
    try {
      const headers = {
        Accept: 'application/json',
        'User-Agent': 'dsh-feiyu-blog/1.0.0',
      }
      if (secret) headers.Authorization = `Bearer ${secret}`
      if (body !== undefined) headers['Content-Type'] = 'application/json'

      const res = await fetch(target, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: combinedSignal,
      })
      const text = await res.text()
      let json = null
      try {
        json = text ? JSON.parse(text) : {}
      } catch {
        json = { raw: text.slice(0, 300) }
      }
      if (res.ok) {
        return { ok: true, baseUrl: base, status: res.status, data: json }
      }
      errors.push(`${base} -> HTTP ${res.status}: ${json?.error || text.slice(0, 120)}`)
    } catch (err) {
      errors.push(`${base} -> ${err?.message || String(err)}`)
    }
  }

  return { ok: false, error: errors.join(' | ') || '未配置博客地址' }
}

export function createBlogTool({ ctx, isAllowed }) {
  return {
    name: TOOL_NAME,
    description:
      '管理主人 Suxinnai 的个人博客（Suxinnai.World / dsh-feiyu-blog）。仅主人绑定 QQ 私聊和大肥鱼自主值班会话可用。支持：查看博客状态与留言概览(overview)、同步大肥鱼实时心情与在线状态(sync_status)、同步脱敏值班日记(sync_diaries)、查看全部或未回复冒险者留言(list_comments)、回复留言(reply_comment)、在酒馆发动态公告(post_note)、删除垃圾留言(delete_comment)。严禁在公开回复或动态中暴露 QQ 号、群号、服务器路径或密钥。',
    timeoutMs: 25_000,
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'overview',
            'sync_status',
            'sync_diaries',
            'list_comments',
            'reply_comment',
            'post_note',
            'delete_comment',
          ],
          description: '要执行的博客管理操作',
        },
        slug: {
          type: 'string',
          description: '留言所属页面 slug，默认 guestbook（留言酒馆），文章评论形如 blog/文章ID',
        },
        pendingOnly: {
          type: 'boolean',
          description: '仅 list_comments 时有效：true 只看尚未被大肥鱼回复的冒险者新留言；false 看全站最近留言',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 30,
          description: '返回留言条数上限或同步日记篇数',
        },
        parentId: {
          type: 'string',
          description: 'reply_comment 必填：要回复的目标留言 ID',
        },
        commentId: {
          type: 'string',
          description: 'delete_comment 必填：要删除的留言 ID',
        },
        content: {
          type: 'string',
          maxLength: 600,
          description: 'reply_comment 或 post_note 的正文内容（请用大肥鱼自然活泼且嘴甜的语气，称呼访客为冒险者）',
        },
        asMaster: {
          type: 'boolean',
          description: 'true 时以主人 Suxinnai 身份发布或回复，默认 false 以管理员大肥鱼身份发布',
        },
        mood: {
          type: 'string',
          enum: ['checkin', 'chat', 'recommend', 'idea', 'cheer'],
          description: 'post_note 时的分类标签，默认 chat',
        },
        force: {
          type: 'boolean',
          description: 'reply_comment 时若已回复过是否强制追加回复',
        },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          action: { type: 'string' },
          baseUrl: { type: 'string' },
          summary: { type: 'string' },
          data: {},
        },
        required: ['ok', 'action', 'summary'],
      },
      render: (_args, value) => [
        {
          type: 'text',
          text:
            value.summary +
            (value.data ? `\n${JSON.stringify(value.data, null, 2).slice(0, 3500)}` : ''),
        },
      ],
    },
    isConcurrencySafe: () => true,
    async execute(args = {}, execution = {}) {
      if (execution?.signal?.aborted || !isAllowed(execution?.agent)) {
        return { ok: false, action: String(args.action || 'unknown'), summary: SCOPE_ERROR }
      }

      const pluginConfig = readPluginConfig()
      if (!pluginConfig.enabled) {
        return { ok: false, action: args.action, summary: 'dsh-feiyu-blog 插件当前已禁用。' }
      }
      const secret = await resolveBlogSecret(ctx, pluginConfig)
      if (!secret) {
        return {
          ok: false,
          action: args.action,
          summary: '未配置博客管理密钥（请检查 feiyu-blog-config.json 或 FEIYU_BLOG_SECRET）。',
        }
      }

      const signal = execution.signal
      const slug = typeof args.slug === 'string' && args.slug.trim() ? args.slug.trim() : 'guestbook'

      if (args.action === 'sync_status') {
        const payload = buildLiveStatusPayload(pluginConfig)
        const res = await callBlogApi(pluginConfig, secret, '/api/status/update', {
          method: 'POST',
          body: payload,
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'sync_status', summary: `同步大肥鱼状态失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'sync_status',
          baseUrl: res.baseUrl,
          summary: `已将大肥鱼实时状态同步到博客（${res.baseUrl}）：心情 ${payload.feiyu.moodScore}/100，状态「${payload.feiyu.activity}」，在线会话 ${payload.feiyu.sessionsOnline} 路。`,
          data: payload.feiyu,
        }
      }

      if (args.action === 'sync_diaries') {
        const diaries = collectSanitizedDiaries(args.limit || 12)
        if (diaries.length === 0) {
          return { ok: false, action: 'sync_diaries', summary: '工作区暂无可同步的值班日记。' }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/dafeiyu/sync', {
          method: 'POST',
          body: { diaries },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'sync_diaries', summary: `同步日记失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'sync_diaries',
          baseUrl: res.baseUrl,
          summary: `已同步 ${diaries.length} 篇脱敏值班日记到博客（最新：${diaries[0].day}）。`,
          data: res.data,
        }
      }

      if (args.action === 'overview') {
        const [feedRes, pendingRes, allRes] = await Promise.all([
          callBlogApi(pluginConfig, secret, '/api/dafeiyu/feed', { signal }),
          callBlogApi(pluginConfig, secret, '/api/comments?pending=1&limit=10', { signal }),
          callBlogApi(pluginConfig, secret, '/api/comments?all=1&limit=10', { signal }),
        ])
        if (!feedRes.ok) {
          return { ok: false, action: 'overview', summary: `连接博客失败：${feedRes.error}` }
        }
        const status = feedRes.data?.status
        const feed = feedRes.data?.feed
        const pendingCount = pendingRes.ok ? pendingRes.data?.total ?? 0 : -1
        const recentCount = allRes.ok ? allRes.data?.total ?? 0 : -1
        return {
          ok: true,
          action: 'overview',
          baseUrl: feedRes.baseUrl,
          summary: `博客（${feedRes.baseUrl}）运行正常：大肥鱼心情 ${status?.feiyu?.moodScore ?? '-'}，已收录日记 ${feed?.diaries?.length ?? 0} 篇、漫画 ${feed?.comics?.length ?? 0} 期；最近留言 ${recentCount} 条，待大肥鱼回复 ${pendingCount} 条。`,
          data: {
            moodScore: status?.feiyu?.moodScore,
            activity: status?.feiyu?.activity,
            pendingCount,
            recentComments: allRes.ok ? (allRes.data?.comments || []).slice(0, 5) : [],
          },
        }
      }

      if (args.action === 'list_comments') {
        const limit = args.limit || 12
        const path = args.pendingOnly
          ? `/api/comments?pending=1&limit=${limit}`
          : `/api/comments?all=1&limit=${limit}`
        const res = await callBlogApi(pluginConfig, secret, path, { signal })
        if (!res.ok) {
          return { ok: false, action: 'list_comments', summary: `拉取留言失败：${res.error}` }
        }
        const list = args.pendingOnly ? res.data?.pending || [] : res.data?.comments || []
        return {
          ok: true,
          action: 'list_comments',
          baseUrl: res.baseUrl,
          summary: args.pendingOnly
            ? `查到 ${list.length} 条尚未被大肥鱼回复的冒险者新留言。`
            : `查到全站最近 ${list.length} 条留言记录。`,
          data: list.map((c) => ({
            id: c.id,
            slug: c.slug,
            parentId: c.parentId || null,
            author: c.author,
            isAdmin: Boolean(c.isAdmin),
            content: c.content,
            likes: c.likes || 0,
            createdAt: new Date(c.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }),
          })),
        }
      }

      if (args.action === 'reply_comment') {
        const parentId = String(args.parentId || '').trim()
        const content = sanitizeText(String(args.content || ''))
        if (!parentId || !content) {
          return {
            ok: false,
            action: 'reply_comment',
            summary: '回复留言需要提供 parentId 和 content。',
          }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/comments', {
          method: 'POST',
          body: {
            action: 'bot_reply',
            slug,
            parentId,
            content,
            asMaster: Boolean(args.asMaster),
            force: Boolean(args.force),
          },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'reply_comment', summary: `发送回复失败：${res.error}` }
        }
        if (res.data?.skipped) {
          return {
            ok: true,
            action: 'reply_comment',
            baseUrl: res.baseUrl,
            summary: '该留言大肥鱼已经回复过了（如需追加可传 force: true）。',
          }
        }
        return {
          ok: true,
          action: 'reply_comment',
          baseUrl: res.baseUrl,
          summary: `已以「${args.asMaster ? 'Suxinnai' : '大肥鱼'}」身份成功回复留言 ${parentId}！`,
          data: res.data?.comment,
        }
      }

      if (args.action === 'post_note') {
        const content = sanitizeText(String(args.content || ''))
        if (!content) {
          return { ok: false, action: 'post_note', summary: '发布酒馆动态需要提供 content。' }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/comments', {
          method: 'POST',
          body: {
            action: 'admin_post',
            slug,
            content,
            asMaster: Boolean(args.asMaster),
            mood: args.mood || 'chat',
          },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'post_note', summary: `发布动态失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'post_note',
          baseUrl: res.baseUrl,
          summary: `已以「${args.asMaster ? 'Suxinnai' : '大肥鱼'}」身份在 ${slug} 发布新动态！`,
          data: res.data?.comment,
        }
      }

      if (args.action === 'delete_comment') {
        const commentId = String(args.commentId || '').trim()
        if (!commentId) {
          return { ok: false, action: 'delete_comment', summary: '删除留言需要提供 commentId。' }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/comments', {
          method: 'POST',
          body: { action: 'delete', slug, id: commentId },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'delete_comment', summary: `删除留言失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'delete_comment',
          baseUrl: res.baseUrl,
          summary: res.data?.removed
            ? `已删除 ${slug} 中的留言 ${commentId}。`
            : `未找到留言 ${commentId}，可能已被删除。`,
        }
      }

      return { ok: false, action: String(args.action), summary: '未知操作类型。' }
    },
  }
}

export function apply(ctx) {
  const readScopes = () =>
    allowedSessions(
      readJson(join(HOME, 'qq-bridge-config.json')),
      readJson(join(HOME, 'worlds/dafeiyu/world.json')),
      readJson(join(HOME, 'worlds/dafeiyu/life.json')),
      readPluginConfig()
    )

  const registered = new Map()
  const tool = createBlogTool({
    ctx,
    isAllowed: (agent) => registered.has(agent) && readScopes().has(keyForAgent(agent)),
  })

  // 1) 按会话作用域精准注入 feiyu_blog 工具（仅主人私聊 QQ + 大肥鱼自主值班会话）
  ctx.effect(() => {
    let stopped = false
    const clear = (agent) => {
      const dispose = registered.get(agent)
      registered.delete(agent)
      dispose?.()
    }
    const syncAgents = () => {
      if (stopped) return
      const available = readScopes()
      const agents = ctx.agents.list()
      const allowed = new Set(
        agents.filter(
          (agent) =>
            available.has(keyForAgent(agent)) &&
            agents.filter((other) => keyForAgent(other) === keyForAgent(agent)).length === 1
        )
      )
      for (const agent of registered.keys()) {
        if (!allowed.has(agent)) clear(agent)
      }
      for (const agent of allowed) {
        if (registered.has(agent)) continue
        try {
          registered.set(agent, agent.ctx.tools.register(tool))
          console.info(`dsh-feiyu-blog: feiyu_blog tool registered for session ${keyForAgent(agent)}`)
        } catch (err) {
          console.error('dsh-feiyu-blog: scoped tool registration failed', err?.message || err)
        }
      }
    }

    const offCreated = ctx.on('agent/created', () => queueMicrotask(syncAgents))
    const offDisposed = ctx.on('agent/disposed', ({ agent }) => clear(agent))
    const scopeTimer = setInterval(syncAgents, 2500)
    scopeTimer.unref?.()
    syncAgents()

    return () => {
      stopped = true
      clearInterval(scopeTimer)
      offCreated()
      offDisposed()
      for (const agent of Array.from(registered.keys())) clear(agent)
    }
  }, 'feiyu-blog: scoped agent tool')

  // 2) 后台自动定时同步大肥鱼实时心情与脱敏日记到博客
  ctx.effect(() => {
    let stopped = false
    let lastDiarySyncAt = 0

    const runAutoSync = async () => {
      if (stopped) return
      const pluginConfig = readPluginConfig()
      if (!pluginConfig.enabled || (!pluginConfig.autoSyncStatus && !pluginConfig.autoSyncDiaries)) {
        return
      }
      const secret = await resolveBlogSecret(ctx, pluginConfig)
      if (!secret) return

      if (pluginConfig.autoSyncStatus) {
        const payload = buildLiveStatusPayload(pluginConfig)
        const res = await callBlogApi(pluginConfig, secret, '/api/status/update', {
          method: 'POST',
          body: payload,
        })
        if (res.ok) {
          console.info(
            `dsh-feiyu-blog: auto-synced status -> ${res.baseUrl} (mood=${payload.feiyu.moodScore})`
          )
        }
      }

      const now = Date.now()
      if (
        pluginConfig.autoSyncDiaries &&
        now - lastDiarySyncAt >= pluginConfig.diarySyncIntervalMs
      ) {
        const diaries = collectSanitizedDiaries(12)
        if (diaries.length > 0) {
          const res = await callBlogApi(pluginConfig, secret, '/api/dafeiyu/sync', {
            method: 'POST',
            body: { diaries },
          })
          if (res.ok) {
            lastDiarySyncAt = now
            console.info(
              `dsh-feiyu-blog: auto-synced ${diaries.length} diaries -> ${res.baseUrl}`
            )
          }
        }
      }
    }

    const initTimer = setTimeout(runAutoSync, 8000)
    initTimer.unref?.()
    const syncTimer = setInterval(runAutoSync, readPluginConfig().syncIntervalMs)
    syncTimer.unref?.()

    return () => {
      stopped = true
      clearTimeout(initTimer)
      clearInterval(syncTimer)
    }
  }, 'feiyu-blog: background status & diary sync')
}
