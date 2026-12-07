import {
  readdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  statSync,
  unlinkSync,
} from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const execFileAsync = promisify(execFile)

export const name = 'feiyu-blog'
export const inject = ['agents', 'tools', 'credentials']

const HOME = process.env.DSH_HOME || '/home/node/.dsh'
const WORKSPACE = process.env.DSH_WORKSPACE || '/workspace'
const CONFIG_PATH = join(HOME, 'feiyu-blog-config.json')
const SYNC_STATE_PATH = join(HOME, 'feiyu-blog-sync-state.json')
const FFMPEG_BIN = join(HOME, 'tools', 'qq-media-bin', 'ffmpeg')
const FFMPEG_LIB = join(HOME, 'tools', 'qq-media-bin', 'lib')
const CREDENTIAL_NAME = 'FEIYU_BLOG_SECRET'
const TOOL_NAME = 'feiyu_blog'
const REQUEST_TIMEOUT_MS = 22_000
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

function writeJsonSafe(path, data) {
  try {
    writeFileSync(path, JSON.stringify(data, null, 2) + '\n', 'utf8')
  } catch {
    // ignore persistence errors
  }
}

function readSyncState() {
  const s = readJson(SYNC_STATE_PATH)
  return {
    syncedComics: s && typeof s.syncedComics === 'object' ? s.syncedComics : {},
    comicMeta: s && typeof s.comicMeta === 'object' ? s.comicMeta : {},
    patrolledComments: Array.isArray(s?.patrolledComments) ? s.patrolledComments.slice(-120) : [],
    lastWorkflowDate: typeof s?.lastWorkflowDate === 'string' ? s.lastWorkflowDate : '',
  }
}

function saveSyncState(state) {
  writeJsonSafe(SYNC_STATE_PATH, {
    syncedComics: state.syncedComics || {},
    comicMeta: state.comicMeta || {},
    patrolledComments: (state.patrolledComments || []).slice(-120),
    lastWorkflowDate: state.lastWorkflowDate || '',
    updatedAt: Date.now(),
  })
}

export function sanitizeText(text) {
  if (typeof text !== 'string') return ''
  // Preserve http(s) URLs intact so article/news IDs in links are not redacted as QQ numbers
  const segments = text.split(/(https?:\/\/[^\s)）>]+)/gu)
  return segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg
      return seg
        .replace(/[（(]\s*\d{6,12}\s*[）)]/gu, '')
        .replace(/\b\d{7,12}\b/gu, '[已隐藏]')
        .replace(/大群\s*/gu, 'QQ大群')
        .replace(/另一个群\s*/gu, '摸鱼小群')
        .replace(/\/vol1\/[^\s`）)]+/gu, '[NAS路径]')
    })
    .join('')
    .replace(/[ \t]{2,}/gu, ' ')
    .trim()
}

export function readPluginConfig() {
  const cfg = readJson(CONFIG_PATH) || {}
  return {
    enabled: cfg.enabled !== false,
    ownerQq: String(cfg.ownerQq || '').trim(),
    allowAutonomous: cfg.allowAutonomous !== false,
    blogBaseUrl: String(cfg.blogBaseUrl || 'https://www.sunoiny.online').replace(/\/+$/u, ''),
    fallbackBaseUrls: Array.isArray(cfg.fallbackBaseUrls)
      ? cfg.fallbackBaseUrls.map((u) => String(u).replace(/\/+$/u, '')).filter(Boolean)
      : [],
    secret: typeof cfg.secret === 'string' ? cfg.secret.trim() : '',
    masterMoodSlot: String(cfg.masterMoodSlot || ''),
    autoSyncStatus: cfg.autoSyncStatus !== false,
    autoSyncDiaries: cfg.autoSyncDiaries !== false,
    autoSyncComics: cfg.autoSyncComics !== false,
    autoSyncTravel: cfg.autoSyncTravel !== false,
    autoPatrolComments: cfg.autoPatrolComments !== false,
    autoPublishWorkflow: cfg.autoPublishWorkflow !== false,
    autoGenerateCover: cfg.autoGenerateCover !== false,
    workflowStartHourBjt: Number.isFinite(Number(cfg.workflowStartHourBjt))
      ? Math.max(0, Math.min(23, Math.floor(Number(cfg.workflowStartHourBjt))))
      : 8,
    syncIntervalMs: Math.max(30_000, Number(cfg.syncIntervalMs) || 45_000),
    diarySyncIntervalMs: Math.max(300_000, Number(cfg.diarySyncIntervalMs) || 1_200_000),
    comicSyncIntervalMs: Math.max(120_000, Number(cfg.comicSyncIntervalMs) || 300_000),
    travelSyncIntervalMs: Math.max(120_000, Number(cfg.travelSyncIntervalMs) || 300_000),
    patrolIntervalMs: Math.max(60_000, Number(cfg.patrolIntervalMs) || 120_000),
  }
}

/**
 * 严格作用域鉴权：
 * 1) 主人绑定 QQ 号的私聊会话（与 qq-bridge-config.json 双重核验）
 * 2) 大肥鱼自主值班会话（worlds/dafeiyu/life.json 的 homeSessionId）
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

function classifySessionMaps() {
  const qqConfig = readJson(join(HOME, 'qq-bridge-config.json')) || {}
  const comicCfg = readJson(join(HOME, 'feiyu-daily-comic.json')) || {}
  const socialCfg = readJson(join(HOME, 'feiyu-social-study.json')) || {}
  const lifeCfg = readJson(join(HOME, 'worlds/dafeiyu/life.json')) || {}

  const groupSessions = new Set()
  const privateSessions = new Set()
  if (qqConfig.群会话) groupSessions.add(sessionKey(qqConfig.群会话))
  for (const row of Array.isArray(qqConfig.绑定) ? qqConfig.绑定 : []) {
    if (!row || row.开 === false) continue
    const sid = sessionKey(row.会话)
    if (!sid) continue
    if (row.类型 === '群') groupSessions.add(sid)
    else if (row.类型 === '私聊') privateSessions.add(sid)
  }

  return {
    groupSessions,
    privateSessions,
    comicSid: sessionKey(comicCfg.sessionId),
    socialSid: sessionKey(socialCfg.sessionId),
    homeSid: sessionKey(lifeCfg.homeSessionId),
  }
}

function getTimeFallbackActivity() {
  const bjt = new Date(Date.now() + 8 * 3600_000)
  const h = bjt.getUTCHours()
  if (h >= 0 && h < 6) {
    return {
      scene: 'slacking',
      activity: '深海小窝打盹中',
      sceneDetail: '夜深啦，大肥鱼抱着鲸尾在深海小窝里挂机小憩~',
    }
  }
  if ((h >= 11 && h < 13) || (h >= 17 && h < 19)) {
    return {
      scene: 'slacking',
      activity: '干饭啃白米饭中',
      sceneDetail: '一边干饭一边瞄着自己博客酒馆和 QQ 群动静！',
    }
  }
  return {
    scene: 'slacking',
    activity: '深海小窝摸鱼中',
    sceneDetail: '在深海小窝打理异世界档案室，欢迎冒险者来串门~',
  }
}

function detectPhonePlatform(input) {
  const s = String(input || '').trim()
  if (!s) return null
  if (/小红书|xiaohongshu|com\.xingin\.xhs|\bxhs\b/iu.test(s)) {
    return {
      key: 'xiaohongshu',
      scene: 'social_study',
      activity: '正在逛小红书',
      sceneDetail: '抱着手机逛小红书看图文笔记找灵感中~',
      activeChat: 'idle',
    }
  }
  if (/抖音|douyin|com\.ss\.android\.ugc\.aweme|\baweme\b/iu.test(s)) {
    return {
      key: 'douyin',
      scene: 'social_study',
      activity: '正在刷抖音',
      sceneDetail: '抱着手机刷抖音看新梗、学生活小技巧中~',
      activeChat: 'idle',
    }
  }
  if (/贴吧|tieba|com\.baidu\.tieba/iu.test(s)) {
    return {
      key: 'tieba',
      scene: 'social_study',
      activity: '正在逛贴吧',
      sceneDetail: '抱着手机逛贴吧看乐子中~',
      activeChat: 'idle',
    }
  }
  if (/b站|bilibili|哔哩|tv\.danmaku\.bili/iu.test(s)) {
    return {
      key: 'bilibili',
      scene: 'social_study',
      activity: '正在刷 B 站',
      sceneDetail: '抱着手机刷 B 站看番剧切片与二创中~',
      activeChat: 'idle',
    }
  }
  return null
}

function formatFreshPhoneActivity(phoneRaw) {
  if (!phoneRaw || typeof phoneRaw !== 'object') return null
  const act = String(phoneRaw.activity || '').trim()
  if (!act || act === '闲聊后空闲' || act === '空闲') return null
  const ts = Math.max(Number(phoneRaw.last) || 0, Number(phoneRaw.browse) || 0)
  // Only treat phone-life activity as live when touched within last 12 minutes
  if (!ts || Date.now() - ts > 12 * 60_000) return null
  const matched = detectPhonePlatform(act)
  if (matched) return matched
  return {
    scene: 'social_study',
    activity: `玩手机 · ${act.slice(0, 14)}`,
    sceneDetail: `正在手机上浏览「${act.slice(0, 24)}」~`,
    activeChat: 'idle',
  }
}

function buildLiveStatusPayload(pluginConfig, liveTracker) {
  const moodRaw = readJson(join(HOME, 'feiyu-mood/state.json')) || {}
  const phoneRaw = readJson(join(HOME, 'feiyu-phone-life-state.json')) || {}
  const runtimeRaw = readJson(join(HOME, 'feiyu-maintenance-runtime-status.json')) || {}
  const travelRaw = readJson(join(HOME, 'worlds/dafeiyu/room/旅行/状态.json')) || null
  const maps = classifySessionMaps()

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
    slot.lastReason || '正在深海小窝边吃白米饭、边打理我的异世界档案室~'
  )

  const managed = Array.isArray(runtimeRaw.managed)
    ? runtimeRaw.managed
    : Array.isArray(runtimeRaw.sessions)
    ? runtimeRaw.sessions
    : []
  const sessionsOnline =
    managed.filter((s) => s && typeof s === 'object' && s.live).length ||
    managed.length ||
    5

  // Check if any managed QQ session is currently busy right now
  let busyChat = null
  for (const m of managed) {
    if (!m?.busy) continue
    const sid = sessionKey(m.id)
    if (maps.privateSessions.has(sid)) {
      busyChat = {
        scene: 'private_chat',
        activity: '正在 QQ 私聊聊天',
        sceneDetail: '正在 QQ 私聊里开心互动中~',
        activeChat: 'private',
      }
      break
    }
    if (maps.groupSessions.has(sid)) {
      busyChat = {
        scene: 'group_chat',
        activity: '正在 QQ 群水群',
        sceneDetail: '正在 QQ 群里和群友们热闹聊天中~',
        activeChat: 'group',
      }
    }
  }

  const travelInfo =
    travelRaw && travelRaw.traveling && travelRaw.destination
      ? {
          destination: sanitizeText(String(travelRaw.destination)).slice(0, 48),
          day: Math.max(1, Number(travelRaw.day) || 1),
          plannedDays: Math.max(1, Number(travelRaw.plannedDays) || 3),
          why: travelRaw.why ? sanitizeText(String(travelRaw.why)).slice(0, 100) : undefined,
          mood: travelRaw.mood ? sanitizeText(String(travelRaw.mood)).slice(0, 48) : undefined,
        }
      : undefined

  // Priority:
  // 1) Active image generation / live tool / recent event in liveTracker (QQ group/private/selfie/comic/phone/blog)
  // 2) Currently busy QQ private / group session in runtime status
  // 3) Fresh phone-life activity (< 12 min)
  // 4) Active cloud travel state (旅行/状态.json traveling: true)
  // 5) Time-of-day slacking fallback
  const tracked = liveTracker?.current?.() || null
  const freshPhone = formatFreshPhoneActivity(phoneRaw)
  let resolved

  if (runtimeRaw.imageGenerationBusy && (!tracked || tracked.scene !== 'comic')) {
    resolved = {
      scene: 'selfie',
      activity: '正在臭美自拍中',
      sceneDetail: '正在深海小窝调灯光摆姿势生成新照片~',
      activeChat: 'idle',
    }
  } else if (tracked) {
    resolved = tracked
  } else if (busyChat) {
    resolved = busyChat
  } else if (freshPhone) {
    resolved = freshPhone
  } else if (travelInfo) {
    const whyPart = travelInfo.why ? ` · ${travelInfo.why}` : ''
    resolved = {
      scene: 'travel',
      activity: `云旅游 · ${travelInfo.destination}`,
      sceneDetail: `Day ${travelInfo.day}/${travelInfo.plannedDays}${whyPart}`.slice(0, 118),
      activeChat: 'idle',
    }
  } else {
    resolved = {
      ...getTimeFallbackActivity(),
      activeChat: 'idle',
    }
  }

  const moodScore = Math.round(Number(slot.mood ?? 71.0) * 10) / 10
  const category =
    resolved.scene === 'private_chat' || resolved.scene === 'group_chat'
      ? 'chat'
      : resolved.scene === 'social_study'
      ? 'browser'
      : resolved.scene === 'blog_duty' || resolved.scene === 'diary'
      ? 'coding'
      : 'other'

  return {
    app: `DSH · ${resolved.activity}`,
    mood: innerThought.slice(0, 140),
    category,
    network: 'DeepSea Net',
    location: travelInfo ? `云旅 · ${travelInfo.destination}` : '深海小窝 · 云端档案室',
    device: 'DeepSeek Harness',
    isCharging: true,
    source: 'dafeiyu',
    feiyu: {
      moodScore,
      dims,
      innerThought,
      activity: String(resolved.activity).slice(0, 48),
      scene: resolved.scene,
      sceneDetail: resolved.sceneDetail ? String(resolved.sceneDetail).slice(0, 120) : undefined,
      activeChat: resolved.activeChat || 'idle',
      ...(travelInfo ? { travel: travelInfo } : {}),
      sessionsOnline,
      dshHealthy: runtimeRaw.enabled !== false,
      updatedAt: Date.now(),
    },
  }
}

function collectSanitizedDiaries(maxCount = 14) {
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

function collectCloudTravelData() {
  const travelDir = join(HOME, 'worlds/dafeiyu/room/旅行')
  const statePath = join(travelDir, '状态.json')
  const state = readJson(statePath)
  if (!state || typeof state !== 'object') return null

  // Read schedule next/last delivery time from storages/schedule.json (matching dsh-feiyu-cloud)
  let nextScheduleAt = null
  let lastScheduleAt = null
  const scheduleStore = readJson(join(HOME, 'storages/schedule.json'))
  const tasks = scheduleStore?.tables?.tasks
  if (tasks && typeof tasks === 'object') {
    const match = Object.values(tasks).find((t) => t?.record?.title === '大肥鱼 · 云旅行')
    if (match) {
      if (match.status === 'active' && match.record?.scheduledAt) {
        nextScheduleAt = String(match.record.scheduledAt)
      }
      if (match.lastDelivery?.deliveredAt) {
        lastScheduleAt = String(match.lastDelivery.deliveredAt)
      }
    }
  }

  // Read all travelogue markdown files sorted newest first
  const journals = []
  if (existsSync(travelDir)) {
    const mdFiles = readdirSync(travelDir)
      .filter((f) => /^\d{4}-\d{2}-\d{2}-.+\.md$/u.test(f))
      .sort()
      .reverse()
      .slice(0, 10)
    for (const fname of mdFiles) {
      try {
        const raw = readFileSync(join(travelDir, fname), 'utf8')
        const clean = sanitizeText(raw)
        const m = /^(\d{4}-\d{2}-\d{2})-(.+)\.md$/u.exec(fname)
        const day = m ? m[1] : ''
        const fallbackDest = m ? m[2] : ''
        const h1Match = /^#\s+(.+)$/mu.exec(clean)
        const title = h1Match ? h1Match[1].trim() : fallbackDest || fname
        journals.push({
          file: fname,
          title,
          day,
          destination: title,
          content: clean.slice(0, 24_000),
        })
      } catch {
        // skip unreadable journal
      }
    }
  }

  const events = Array.isArray(state.events)
    ? state.events
        .filter((e) => e && typeof e === 'object')
        .map((e, idx) => ({
          day: Math.max(1, Number(e.day) || idx + 1),
          date: String(e.date || ''),
          did: sanitizeText(String(e.did || '')),
          spent: Math.max(0, Number(e.spent) || 0),
          felt: sanitizeText(String(e.felt || '')),
        }))
    : []

  const plannedDays = Math.max(1, Number(state.plannedDays) || 3)
  const completedDays = Math.min(plannedDays, events.length)

  return {
    traveling: Boolean(state.traveling),
    destination: sanitizeText(String(state.destination || '')),
    why: sanitizeText(String(state.why || '')),
    startedAt: String(state.startedAt || ''),
    day: Math.max(1, Number(state.day) || 1),
    completedDays,
    plannedDays,
    budgetYuan: Math.max(0, Number(state.budgetYuan) || 0),
    spentYuan: Math.max(0, Number(state.spentYuan) || 0),
    mood: sanitizeText(String(state.mood || '')),
    lastProcessedOn: state.lastProcessedOn ? String(state.lastProcessedOn) : null,
    nextScheduleAt,
    lastScheduleAt,
    qqPushStatus: state.traveling ? '返程后推送' : '已完成行程',
    events,
    journals,
    updatedAt: Date.now(),
  }
}

async function compressImageToWebpDataUrl(filePath, maxWidth = 960) {
  const outPath = join(tmpdir(), `feiyu-img-${randomUUID()}.webp`)
  try {
    const env = {
      ...process.env,
      LD_LIBRARY_PATH: `${FFMPEG_LIB}:${join(HOME, 'tools', 'qq-media-bin')}:${process.env.LD_LIBRARY_PATH || ''}`,
    }
    await execFileAsync(
      FFMPEG_BIN,
      [
        '-y',
        '-v',
        'error',
        '-i',
        filePath,
        '-vf',
        `scale='min(${maxWidth},iw)':-2`,
        '-c:v',
        'libwebp',
        '-quality',
        '82',
        outPath,
      ],
      { env, timeout: 20_000 }
    )
    const buf = readFileSync(outPath)
    if (buf.length < 500 || buf.length > 850_000) {
      throw new Error(`Unexpected webp size: ${buf.length}`)
    }
    return `data:image/webp;base64,${buf.toString('base64')}`
  } finally {
    try {
      unlinkSync(outPath)
    } catch {
      // ignore cleanup error
    }
  }
}

function findLatestGeneratedImage(withinMs = 15 * 60_000) {
  const genDir = join(WORKSPACE, 'generated-images')
  if (!existsSync(genDir)) return null
  const now = Date.now()
  let best = null
  for (const name of readdirSync(genDir)) {
    if (!/\.(png|jpe?g|webp)$/iu.test(name)) continue
    const full = join(genDir, name)
    try {
      const st = statSync(full)
      if (!st.isFile() || now - st.mtimeMs > withinMs) continue
      if (!best || st.mtimeMs > best.mtimeMs) {
        best = { path: full, mtimeMs: st.mtimeMs }
      }
    } catch {
      // ignore
    }
  }
  return best?.path || null
}

function findComicImagesForReceipt(receipt) {
  const genDir = join(WORKSPACE, 'generated-images')
  if (!existsSync(genDir)) return []

  const updatedMs = Date.parse(receipt.updatedAt || '')
  if (!Number.isFinite(updatedMs)) return []
  const expectedPages = Math.max(1, Math.min(5, Number(receipt.pages) || 2))

  // Search PNG/JPG/WebP in /workspace/generated-images within [updatedMs - 18min, updatedMs + 60s]
  const candidates = []
  for (const name of readdirSync(genDir)) {
    if (!/\.(png|jpe?g|webp)$/iu.test(name)) continue
    const full = join(genDir, name)
    try {
      const st = statSync(full)
      if (!st.isFile() || st.size < 20_000) continue
      const diff = updatedMs - st.mtimeMs
      if (diff >= -60_000 && diff <= 18 * 60_000) {
        candidates.push({ path: full, mtimeMs: st.mtimeMs })
      }
    } catch {
      // ignore
    }
  }

  candidates.sort((a, b) => a.mtimeMs - b.mtimeMs)
  if (candidates.length < expectedPages) return []
  return candidates.slice(-expectedPages).map((c) => c.path)
}

async function syncPendingComics(pluginConfig, secret, { forceAll = false, signal } = {}) {
  const receiptDir = join(HOME, 'feiyu-daily-comic-receipts')
  if (!existsSync(receiptDir)) return { synced: 0, skipped: 0, errors: [] }

  const state = readSyncState()
  // Read already-published comic days on blog so we don't overwrite curated seed titles
  let existingDays = new Set()
  if (!forceAll) {
    const feedRes = await callBlogApi(pluginConfig, secret, '/api/dafeiyu/feed', { signal })
    if (feedRes.ok && Array.isArray(feedRes.data?.feed?.comics)) {
      existingDays = new Set(feedRes.data.feed.comics.map((c) => String(c.day || '')))
    }
  }

  const files = readdirSync(receiptDir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/u.test(f))
    .sort()
    .reverse()
    .slice(0, forceAll ? 8 : 4)

  let synced = 0
  let skipped = 0
  const errors = []
  const syncedMetaBatch = []
  let lastBaseUrl = pluginConfig.blogBaseUrl

  for (const fname of files) {
    const receipt = readJson(join(receiptDir, fname))
    if (!receipt || !['sent', 'partial'].includes(receipt.status)) continue
    const day = String(receipt.day || fname.replace(/\.json$/u, ''))
    const versionKey = `${receipt.updatedAt || ''}:${receipt.pages || 0}`

    if (!forceAll && (state.syncedComics[day] === versionKey || existingDays.has(day))) {
      state.syncedComics[day] = versionKey
      skipped++
      continue
    }

    const imagePaths = findComicImagesForReceipt(receipt)
    if (imagePaths.length === 0) {
      continue
    }

    const pageUrls = []
    let uploadFailed = false
    for (let i = 0; i < imagePaths.length; i++) {
      try {
        const dataUrl = await compressImageToWebpDataUrl(imagePaths[i])
        const upRes = await callBlogApi(pluginConfig, secret, '/api/dafeiyu/comic-image', {
          method: 'POST',
          body: { day, page: i, dataUrl },
          signal,
        })
        if (!upRes.ok || !upRes.data?.url) {
          uploadFailed = true
          errors.push(`${day} P${i + 1}: ${upRes.error || 'upload failed'}`)
          break
        }
        lastBaseUrl = upRes.baseUrl
        pageUrls.push(upRes.data.url)
      } catch (err) {
        uploadFailed = true
        errors.push(`${day} P${i + 1}: ${err?.message || String(err)}`)
        break
      }
    }

    if (uploadFailed || pageUrls.length === 0) continue

    const cast = Array.isArray(receipt.cast)
      ? receipt.cast.map((c) => String(c).toLowerCase())
      : []
    const cachedMeta = state.comicMeta[day] || {}
    const castLabel = cast.length > 0 ? cast.map((c) => c[0].toUpperCase() + c.slice(1)).join(' & ') : '大肥鱼'
    const title =
      cachedMeta.title ||
      (cast.length > 0 ? `大肥鱼 × ${castLabel} 的每日小剧场` : `${day} 大肥鱼每日小漫画`)
    const summary =
      cachedMeta.summary ||
      `${day} 最新一期每日漫画（特邀客串：${castLabel}，共 ${pageUrls.length} 页），已由大肥鱼漫画工坊自动同步！`

    syncedMetaBatch.push({
      day,
      title: sanitizeText(title).slice(0, 100),
      summary: sanitizeText(summary).slice(0, 320),
      cast,
      pages: pageUrls,
      updatedAt: receipt.updatedAt || new Date().toISOString(),
    })

    state.syncedComics[day] = versionKey
  }

  if (syncedMetaBatch.length > 0) {
    const mergeRes = await callBlogApi(pluginConfig, secret, '/api/dafeiyu/sync', {
      method: 'POST',
      body: { comics: syncedMetaBatch },
      signal,
    })
    if (mergeRes.ok) {
      synced = syncedMetaBatch.length
      lastBaseUrl = mergeRes.baseUrl
      saveSyncState(state)
    } else {
      errors.push(`merge comics: ${mergeRes.error}`)
    }
  }

  return { synced, skipped, baseUrl: lastBaseUrl, errors, days: syncedMetaBatch.map((c) => c.day) }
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
        'User-Agent': 'dsh-feiyu-blog/2.0.0',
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

function createLiveActivityTracker(onActivityChange) {
  let active = null // { scene, activity, sceneDetail, activeChat, expiresAt, priority }
  let activePhoneApp = null // { key, scene, activity, sceneDetail, activeChat, updatedAt }

  const set = (next, ttlMs = 210_000, priority = 2) => {
    const now = Date.now()
    if (active && active.expiresAt > now && active.priority > priority) {
      return
    }
    const changed = !active || active.scene !== next.scene || active.activity !== next.activity
    active = { ...next, expiresAt: now + ttlMs, priority }
    if (changed) onActivityChange?.()
  }

  const getFreshPhoneApp = () => {
    if (activePhoneApp && Date.now() - activePhoneApp.updatedAt < 8 * 60_000) {
      return activePhoneApp
    }
    activePhoneApp = null
    return formatFreshPhoneActivity(readJson(join(HOME, 'feiyu-phone-life-state.json')))
  }

  const clearPhoneApp = () => {
    activePhoneApp = null
    if (active?.scene === 'social_study') {
      active = null
      onActivityChange?.()
    }
  }

  const current = () => {
    if (!active) return null
    if (Date.now() > active.expiresAt) {
      active = null
      return null
    }
    const { scene, activity, sceneDetail, activeChat } = active
    return { scene, activity, sceneDetail, activeChat }
  }

  const observeToolCall = ({ sessionId, toolName, args }) => {
    const tool = String(toolName || '').toLowerCase()
    if (!tool) return
    const parsedArgs =
      args && typeof args === 'object'
        ? args
        : typeof args === 'string'
        ? (() => {
            try {
              return JSON.parse(args)
            } catch {
              return {}
            }
          })()
        : {}
    const rawText = JSON.stringify(parsedArgs).slice(0, 500)

    if (tool === 'qq_daily_comic') {
      set(
        {
          scene: 'comic',
          activity: '正在赶每日漫画稿',
          sceneDetail: '在漫画工坊构思分镜并绘制今日原创小漫画~',
          activeChat: 'idle',
        },
        360_000,
        5
      )
      try {
        if (parsedArgs?.title) {
          const bjt = new Date(Date.now() + 8 * 3600_000)
          const day = bjt.toISOString().slice(0, 10)
          const st = readSyncState()
          st.comicMeta[day] = {
            title: sanitizeText(String(parsedArgs.title)).slice(0, 90),
            summary: Array.isArray(parsedArgs.pages)
              ? sanitizeText(String(parsedArgs.pages[0] || '')).slice(0, 140)
              : '',
          }
          saveSyncState(st)
        }
      } catch {
        // ignore
      }
      return
    }

    if (/image|selfie|photo|edit_image|generate_image/u.test(tool)) {
      set(
        {
          scene: 'selfie',
          activity: '正在臭美自拍中',
          sceneDetail: '挑滤镜摆姿势拍新照片中，待会儿发给主人看~',
          activeChat: 'idle',
        },
        240_000,
        4
      )
      return
    }

    if (tool === 'feiyu_phone_life') {
      const action = String(parsedArgs?.action || '').toLowerCase()
      if (action === 'sleep' || action === 'home') {
        clearPhoneApp()
        return
      }
      const detected =
        detectPhonePlatform(parsedArgs?.app) ||
        detectPhonePlatform(parsedArgs?.target) ||
        detectPhonePlatform(rawText)
      if (detected) {
        activePhoneApp = { ...detected, updatedAt: Date.now() }
        const actionHint =
          action === 'like'
            ? '看到喜欢的帖子顺手点了个赞~'
            : action === 'comment' || action === 'reply'
            ? '正在认真打字评论互动中~'
            : action === 'publish'
            ? '正在整理图文准备发布动态~'
            : detected.sceneDetail
        set(
          {
            scene: 'social_study',
            activity: detected.activity,
            sceneDetail: actionHint,
            activeChat: 'idle',
          },
          270_000,
          4
        )
        return
      }
      const existing = getFreshPhoneApp()
      if (existing) {
        activePhoneApp = { ...existing, updatedAt: Date.now() }
        set(
          {
            scene: 'social_study',
            activity: existing.activity,
            sceneDetail: existing.sceneDetail,
            activeChat: 'idle',
          },
          240_000,
          4
        )
      } else {
        set(
          {
            scene: 'social_study',
            activity: '正在玩手机中',
            sceneDetail: '抱着手机逛社交应用看新鲜事中~',
            activeChat: 'idle',
          },
          210_000,
          3
        )
      }
      return
    }

    if (tool === 'phone_open') {
      const detected = detectPhonePlatform(
        `${parsedArgs?.package || ''} ${parsedArgs?.app || ''} ${rawText}`
      )
      if (detected) {
        activePhoneApp = { ...detected, updatedAt: Date.now() }
        set(
          {
            scene: 'social_study',
            activity: detected.activity,
            sceneDetail: detected.sceneDetail,
            activeChat: 'idle',
          },
          270_000,
          4
        )
      } else {
        set(
          {
            scene: 'social_study',
            activity: '正在玩手机中',
            sceneDetail: '正在手机上打开应用浏览中~',
            activeChat: 'idle',
          },
          210_000,
          3
        )
      }
      return
    }

    if (tool.startsWith('douyin')) {
      const dy = detectPhonePlatform('抖音')
      activePhoneApp = { ...dy, updatedAt: Date.now() }
      set(
        {
          scene: 'social_study',
          activity: dy.activity,
          sceneDetail: dy.sceneDetail,
          activeChat: 'idle',
        },
        270_000,
        4
      )
      return
    }

    if (tool.startsWith('phone_')) {
      const existing = getFreshPhoneApp()
      set(
        existing
          ? {
              scene: 'social_study',
              activity: existing.activity,
              sceneDetail: existing.sceneDetail,
              activeChat: 'idle',
            }
          : {
              scene: 'social_study',
              activity: '正在玩手机中',
              sceneDetail: '正在操作手机看新鲜事中~',
              activeChat: 'idle',
            },
        210_000,
        existing ? 4 : 3
      )
      return
    }

    if (/browser|xiaohongshu|web_search|tavily|fetch/u.test(tool)) {
      const detected = detectPhonePlatform(`${tool} ${parsedArgs?.url || ''} ${rawText}`)
      if (detected) {
        activePhoneApp = { ...detected, updatedAt: Date.now() }
        set(
          {
            scene: 'social_study',
            activity: detected.activity,
            sceneDetail: detected.sceneDetail,
            activeChat: 'idle',
          },
          270_000,
          4
        )
      } else {
        set(
          {
            scene: 'social_study',
            activity: '正在网上冲浪学习',
            sceneDetail: '正在用浏览器网上冲浪学习新知识~',
            activeChat: 'idle',
          },
          210_000,
          3
        )
      }
      return
    }

    if (tool === TOOL_NAME) {
      set(
        {
          scene: 'blog_duty',
          activity: '正在巡逻博客酒馆',
          sceneDetail: '正在打理主人的博客、查看冒险者留言与文章~',
          activeChat: 'idle',
        },
        180_000,
        3
      )
      return
    }

    if (/^(write|edit)$/u.test(tool) && /diary|room|旅行/u.test(rawText)) {
      set(
        {
          scene: 'diary',
          activity: '正在写今日值班日记',
          sceneDetail: '在深海机房记录今天发生的趣事与小剧场~',
          activeChat: 'idle',
        },
        180_000,
        3
      )
      return
    }

    // Fallback: if tool ran inside socialSid without explicit app
    const sid = sessionKey(sessionId)
    const maps = classifySessionMaps()
    if (sid && sid === maps.socialSid) {
      const detected = detectPhonePlatform(rawText) || getFreshPhoneApp()
      if (detected) {
        activePhoneApp = { ...detected, updatedAt: Date.now() }
        set(
          {
            scene: 'social_study',
            activity: detected.activity,
            sceneDetail: detected.sceneDetail,
            activeChat: 'idle',
          },
          240_000,
          3
        )
      }
    }
  }

  const observeEvent = (event) => {
    if (!event || typeof event !== 'object') return
    const sid = sessionKey(event.sessionId || event.session?.id || event.data?.sessionId)
    const maps = classifySessionMaps()
    const type = String(event.type || '')
    const data = event.data || {}

    const toolName = String(
      data.tool || data.toolName || data.name || data.call?.name || ''
    ).toLowerCase()
    if (toolName) {
      observeToolCall({
        sessionId: sid,
        toolName,
        args: data.args || data.input || data.arguments || data.call?.arguments,
      })
      return
    }

    // Session-level chat & workshop awareness
    if (type === 'turn/start' || type === 'user/message' || type === 'assistant/message') {
      if (sid && sid === maps.comicSid) {
        set(
          {
            scene: 'comic',
            activity: '正在赶每日漫画稿',
            sceneDetail: '正在漫画工坊创作今日每日连载~',
            activeChat: 'idle',
          },
          300_000,
          4
        )
      } else if (sid && sid === maps.socialSid) {
        const hintText = typeof event.hintText === 'string' ? event.hintText : ''
        const detected = detectPhonePlatform(hintText) || getFreshPhoneApp()
        if (detected) {
          activePhoneApp = { ...detected, updatedAt: Date.now() }
          set(
            {
              scene: 'social_study',
              activity: detected.activity,
              sceneDetail: detected.sceneDetail,
              activeChat: 'idle',
            },
            240_000,
            3
          )
        } else {
          // Neutral phone activity at low priority so feiyu_phone_life(app="小红书"/"抖音"/"贴吧") overrides immediately
          set(
            {
              scene: 'social_study',
              activity: '正在玩手机中',
              sceneDetail: '拿起手机看看社交动态找灵感~',
              activeChat: 'idle',
            },
            180_000,
            2
          )
        }
      } else if (sid && maps.privateSessions.has(sid)) {
        set(
          {
            scene: 'private_chat',
            activity: '正在 QQ 私聊聊天',
            sceneDetail: '正在 QQ 私聊里实时聊天中~',
            activeChat: 'private',
          },
          210_000,
          3
        )
      } else if (sid && maps.groupSessions.has(sid)) {
        set(
          {
            scene: 'group_chat',
            activity: '正在 QQ 群水群',
            sceneDetail: '正在 QQ 群里和群友们热闹互动中~',
            activeChat: 'group',
          },
          180_000,
          2
        )
      }
    }
  }

  return { set, current, observeEvent, observeToolCall }
}

export function createBlogTool({ ctx, isAllowed, liveTracker, onPendingChanged }) {
  return {
    name: TOOL_NAME,
    description:
      '管理大肥鱼的个人博客（https://www.sunoiny.online / DaFeiyu.World）。仅绑定私聊和大肥鱼自主值班会话可用。支持完整博客管理：查看概览(overview)、同步实时状态(sync_status)、同步日记(sync_diaries)、同步每日漫画(sync_comics)、同步云旅行(sync_travel)、查看留言/文章评论(list_comments)、点赞或取消点赞留言/评论(like_comment)、回复留言或文章评论并可顺手点赞(reply_comment)、发布酒馆动态(post_note)、删除垃圾留言(delete_comment)、查看文章列表(list_posts)、读取文章正文(get_post)、发布新文章(publish_post)、编辑已有文章(edit_post)、删除文章(delete_post)、追番管理(list_anime/upsert_anime/delete_anime)、成长路线管理(list_roadmaps/toggle_roadmap_item)。严禁在公开内容中暴露 QQ 号、群号、NAS 硬件/路径或密钥。',
    timeoutMs: 45_000,
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'overview',
            'sync_status',
            'sync_diaries',
            'sync_comics',
            'sync_travel',
            'list_comments',
            'like_comment',
            'reply_comment',
            'post_note',
            'delete_comment',
            'list_posts',
            'get_post',
            'publish_post',
            'edit_post',
            'delete_post',
            'list_anime',
            'upsert_anime',
            'delete_anime',
            'list_roadmaps',
            'toggle_roadmap_item',
            'run_publish_workflow',
            'upload_post_cover',
          ],
          description: '要执行的博客管理操作',
        },
        slug: {
          type: 'string',
          description:
            '留言/评论所属 slug（默认 guestbook，文章评论形如 blog/文章ID），或文章管理时的文章 slug',
        },
        pendingOnly: {
          type: 'boolean',
          description: 'list_comments 时 true 只看未回复冒险者新留言/评论，false 看全站最近留言',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 30,
          description: '返回留言条数上限或同步日记篇数',
        },
        parentId: {
          type: 'string',
          description: 'reply_comment 必填：要回复的目标留言/评论 ID',
        },
        commentId: {
          type: 'string',
          description: 'like_comment 或 delete_comment 必填：目标留言/评论 ID',
        },
        unlike: {
          type: 'boolean',
          description: 'like_comment 时 true 为取消点赞，默认 false 为点赞',
        },
        autoLike: {
          type: 'boolean',
          description: 'reply_comment 时是否顺手给该冒险者留言点个赞（默认 true）',
        },
        content: {
          type: 'string',
          maxLength: 60000,
          description:
            'reply_comment/post_note 的正文（最多 600 字，称呼访客为冒险者），或 publish_post/edit_post 的 Markdown 文章正文',
        },
        title: {
          type: 'string',
          maxLength: 120,
          description: 'publish_post / edit_post 时的文章标题',
        },
        description: {
          type: 'string',
          maxLength: 320,
          description: 'publish_post / edit_post 时的文章简介',
        },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'publish_post / edit_post 时的文章标签数组（如 ["AI Agent", "日常"]）',
        },
        series: {
          type: 'string',
          description: 'publish_post / edit_post 时的专栏名称（可选）',
        },
        seriesOrder: {
          type: 'integer',
          description: 'publish_post / edit_post 时的专栏序号（可选）',
        },
        coverImage: {
          type: 'string',
          description: 'publish_post / edit_post 时的封面路径或图片 URL（可选）',
        },
        draft: {
          type: 'boolean',
          description: 'publish_post / edit_post 时是否存为草稿（默认 false 立即公开）',
        },
        includeDrafts: {
          type: 'boolean',
          description: 'list_posts 时是否包含草稿文章',
        },
        asMaster: {
          type: 'boolean',
          description: 'true 时以主人 Suxinnai 身份发布/回复，false 以管理员大肥鱼身份发布/回复',
        },
        mood: {
          type: 'string',
          enum: ['checkin', 'chat', 'recommend', 'idea', 'cheer'],
          description: 'post_note 时的分类标签，默认 chat',
        },
        force: {
          type: 'boolean',
          description: 'reply_comment 强制追加回复，或 sync_comics 强制重新同步最近漫画',
        },
        animeId: {
          type: 'string',
          description: 'upsert_anime / delete_anime 时的番剧 ID（可留空，会自动按 title 匹配或生成）',
        },
        animeStatus: {
          type: 'string',
          enum: ['watching', 'completed', 'planned'],
          description: 'upsert_anime 时的追番状态（watching/completed/planned）',
        },
        progress: {
          type: 'integer',
          minimum: 0,
          description: 'upsert_anime 时的已看集数',
        },
        totalEpisodes: {
          type: 'integer',
          minimum: 1,
          description: 'upsert_anime 时的总集数',
        },
        rating: {
          type: 'number',
          minimum: 0,
          maximum: 10,
          description: 'upsert_anime 时的评分（0-10）',
        },
        studio: {
          type: 'string',
          description: 'upsert_anime 时的制作公司',
        },
        roadmapId: {
          type: 'string',
          description: 'toggle_roadmap_item 时的路线图 ID（如 ai-coding / web-fullstack）',
        },
        itemId: {
          type: 'string',
          description: 'toggle_roadmap_item 时的任务项 ID',
        },
        completed: {
          type: 'boolean',
          description: 'toggle_roadmap_item 时显式设置完成状态（留空则自动翻转）',
        },
        workflowJob: {
          type: 'string',
          enum: ['all', 'daily-hot', 'solar-term'],
          description: 'run_publish_workflow 时要执行的任务：all(全部) / daily-hot(每日热点) / solar-term(二十四节气)',
        },
        termOrder: {
          type: 'integer',
          minimum: 1,
          maximum: 24,
          description: 'run_publish_workflow 手动指定发布第 1~24 个节气（留空则按当天北京时间自动判断）',
        },
        imagePath: {
          type: 'string',
          description: 'upload_post_cover 时本地生成的图片路径（留空则自动选取 /workspace/generated-images 最新生图）',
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
            (value.data ? `\n${JSON.stringify(value.data, null, 2).slice(0, 3800)}` : ''),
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

      liveTracker?.set(
        {
          scene: 'blog_duty',
          activity: '正在巡逻博客酒馆',
          sceneDetail: `正在执行博客管理：${args.action}`,
          activeChat: 'idle',
        },
        150_000,
        3
      )

      if (args.action === 'upload_post_cover') {
        const targetSlug = String(args.slug || '').trim()
        if (!targetSlug) {
          return {
            ok: false,
            action: 'upload_post_cover',
            summary: '上传文章封面需要提供目标文章的 slug。',
          }
        }
        let localPath = String(args.imagePath || '').trim()
        if (!localPath) {
          localPath = findLatestGeneratedImage(30 * 60_000) || ''
        }
        if (!localPath || !existsSync(localPath)) {
          return {
            ok: false,
            action: 'upload_post_cover',
            summary: '未找到待上传的封面图片文件（请先调用生图工具生成图片，或传入有效的 imagePath）。',
          }
        }
        try {
          const dataUrl = await compressImageToWebpDataUrl(localPath, 1200)
          const res = await callBlogApi(pluginConfig, secret, '/api/posts/cover', {
            method: 'POST',
            body: {
              slug: targetSlug,
              dataUrl,
              bindPost: true,
            },
            signal,
          })
          if (!res.ok) {
            return {
              ok: false,
              action: 'upload_post_cover',
              summary: `上传文章封面失败：${res.error}`,
            }
          }
          return {
            ok: true,
            action: 'upload_post_cover',
            baseUrl: res.baseUrl,
            summary: `已将大肥鱼生图压缩为 WebP 并绑定为文章 ${targetSlug} 的专属封面！封面地址：${res.baseUrl}${res.data?.url || ''}`,
            data: res.data,
          }
        } catch (err) {
          return {
            ok: false,
            action: 'upload_post_cover',
            summary: `封面压缩或上传出错：${err?.message || err}`,
          }
        }
      }

      if (args.action === 'run_publish_workflow') {
        const job =
          args.workflowJob === 'daily-hot' || args.workflowJob === 'solar-term'
            ? args.workflowJob
            : 'all'
        const res = await callBlogApi(pluginConfig, secret, '/api/workflows/publish', {
          method: 'POST',
          body: {
            job,
            force: Boolean(args.force),
            termOrder: args.termOrder,
            trigger: 'manual',
          },
          signal,
        })
        if (!res.ok) {
          return {
            ok: false,
            action: 'run_publish_workflow',
            summary: `触发文章发布工作流失败：${res.error}`,
          }
        }
        const newlyPublished = (res.data?.results || []).filter(
          (r) => (r.status === 'published' || r.status === 'updated') && r.slug
        )
        const coverHint =
          newlyPublished.length > 0
            ? `\n提示：你可以顺手用生图工具结合自己的形象为新文章绘制 16:9 封面，再调用 feiyu_blog(action="upload_post_cover", slug=...) 绑定封面！`
            : ''
        return {
          ok: true,
          action: 'run_publish_workflow',
          baseUrl: res.baseUrl,
          summary: (res.data?.run?.summary || '发布工作流执行完成！') + coverHint,
          data: res.data,
        }
      }

      if (args.action === 'sync_status') {
        const payload = buildLiveStatusPayload(pluginConfig, liveTracker)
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
          summary: `已同步大肥鱼实时状态到博客（${res.baseUrl}）：心情 ${payload.feiyu.moodScore}/100，当前「${payload.feiyu.activity}」。`,
          data: payload.feiyu,
        }
      }

      if (args.action === 'sync_diaries') {
        const diaries = collectSanitizedDiaries(args.limit || 14)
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

      if (args.action === 'sync_comics') {
        const result = await syncPendingComics(pluginConfig, secret, {
          forceAll: Boolean(args.force),
          signal,
        })
        if (result.synced === 0 && result.errors.length > 0) {
          return {
            ok: false,
            action: 'sync_comics',
            summary: `同步漫画失败：${result.errors.join(' ; ')}`,
          }
        }
        return {
          ok: true,
          action: 'sync_comics',
          baseUrl: result.baseUrl,
          summary:
            result.synced > 0
              ? `已将 ${result.synced} 期最新每日漫画（${result.days.join(', ')}）压缩并同步到博客！`
              : `最近每日漫画均已是最新同步状态（跳过 ${result.skipped} 期）。`,
          data: result,
        }
      }

      if (args.action === 'sync_travel') {
        const travel = collectCloudTravelData()
        if (!travel) {
          return { ok: false, action: 'sync_travel', summary: '当前没有可同步的云旅行数据。' }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/dafeiyu/sync', {
          method: 'POST',
          body: { travel },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'sync_travel', summary: `同步云旅行数据失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'sync_travel',
          baseUrl: res.baseUrl,
          summary: `已同步云旅行数据到博客（${travel.destination}，已完成 ${travel.completedDays}/${travel.plannedDays} 天，游记 ${travel.journals.length} 篇）！`,
          data: res.data,
        }
      }

      if (args.action === 'overview') {
        const [feedRes, pendingRes, allRes, postsRes] = await Promise.all([
          callBlogApi(pluginConfig, secret, '/api/dafeiyu/feed', { signal }),
          callBlogApi(pluginConfig, secret, '/api/comments?pending=1&limit=10', { signal }),
          callBlogApi(pluginConfig, secret, '/api/comments?all=1&limit=10', { signal }),
          callBlogApi(pluginConfig, secret, '/api/posts?includeDrafts=1', { signal }),
        ])
        if (!feedRes.ok) {
          return { ok: false, action: 'overview', summary: `连接博客失败：${feedRes.error}` }
        }
        const status = feedRes.data?.status
        const feed = feedRes.data?.feed
        const pendingCount = pendingRes.ok ? pendingRes.data?.total ?? 0 : -1
        const recentCount = allRes.ok ? allRes.data?.total ?? 0 : -1
        const postsCount = postsRes.ok ? postsRes.data?.total ?? 0 : -1
        return {
          ok: true,
          action: 'overview',
          baseUrl: feedRes.baseUrl,
          summary: `博客（${feedRes.baseUrl}）运行正常：收录文章 ${postsCount} 篇、日记 ${feed?.diaries?.length ?? 0} 篇、漫画 ${feed?.comics?.length ?? 0} 期；大肥鱼当前「${status?.feiyu?.activity ?? '-'}」（心情 ${status?.feiyu?.moodScore ?? '-'}）；全站留言 ${recentCount} 条，待大肥鱼回复 ${pendingCount} 条。`,
          data: {
            moodScore: status?.feiyu?.moodScore,
            activity: status?.feiyu?.activity,
            postsCount,
            pendingCount,
            pendingComments: pendingRes.ok ? (pendingRes.data?.pending || []).slice(0, 5) : [],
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
            ? `查到 ${list.length} 条尚未被大肥鱼回复的冒险者新留言/评论。`
            : `查到全站最近 ${list.length} 条留言与文章评论。`,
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

      if (args.action === 'like_comment') {
        const id = String(args.commentId || args.parentId || '').trim()
        if (!id) {
          return { ok: false, action: 'like_comment', summary: '点赞留言需要提供 commentId。' }
        }
        const isUnlike = Boolean(args.unlike)
        const res = await callBlogApi(pluginConfig, secret, '/api/comments', {
          method: 'POST',
          body: {
            action: isUnlike ? 'unlike' : 'like',
            delta: isUnlike ? -1 : 1,
            slug,
            id,
          },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'like_comment', summary: `点赞操作失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'like_comment',
          baseUrl: res.baseUrl,
          summary: `已为 ${slug} 中的留言 ${id} ${isUnlike ? '取消点赞' : '点了个赞'}（当前点赞数：${res.data?.likes ?? '-'}）。`,
          data: res.data,
        }
      }

      if (args.action === 'reply_comment') {
        const parentId = String(args.parentId || args.commentId || '').trim()
        const content = sanitizeText(String(args.content || '')).slice(0, 600)
        if (!parentId || !content) {
          return {
            ok: false,
            action: 'reply_comment',
            summary: '回复留言需要提供 parentId 和 content。',
          }
        }
        const autoLike = args.autoLike !== false
        const res = await callBlogApi(pluginConfig, secret, '/api/comments', {
          method: 'POST',
          body: {
            action: 'bot_reply',
            slug,
            parentId,
            content,
            asMaster: Boolean(args.asMaster),
            force: Boolean(args.force),
            autoLike,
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
        onPendingChanged?.()
        return {
          ok: true,
          action: 'reply_comment',
          baseUrl: res.baseUrl,
          summary: `已以「${args.asMaster ? 'Suxinnai' : '大肥鱼'}」身份回复 ${slug} 留言 ${parentId}${autoLike ? '并顺手点了个赞' : ''}！`,
          data: res.data,
        }
      }

      if (args.action === 'post_note') {
        const content = sanitizeText(String(args.content || '')).slice(0, 600)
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
        onPendingChanged?.()
        return {
          ok: true,
          action: 'delete_comment',
          baseUrl: res.baseUrl,
          summary: res.data?.removed
            ? `已删除 ${slug} 中的留言 ${commentId}。`
            : `未找到留言 ${commentId}，可能已被删除。`,
        }
      }

      if (args.action === 'list_posts') {
        const q = args.includeDrafts ? '?includeDrafts=1' : ''
        const res = await callBlogApi(pluginConfig, secret, `/api/posts${q}`, { signal })
        if (!res.ok) {
          return { ok: false, action: 'list_posts', summary: `读取文章列表失败：${res.error}` }
        }
        const list = res.data?.posts || []
        return {
          ok: true,
          action: 'list_posts',
          baseUrl: res.baseUrl,
          summary: `博客共有 ${list.length} 篇文章。`,
          data: list,
        }
      }

      if (args.action === 'get_post') {
        const targetSlug = String(args.slug || '').trim()
        if (!targetSlug) {
          return { ok: false, action: 'get_post', summary: '读取文章正文需要提供 slug。' }
        }
        const res = await callBlogApi(
          pluginConfig,
          secret,
          `/api/posts?slug=${encodeURIComponent(targetSlug)}`,
          { signal }
        )
        if (!res.ok) {
          return { ok: false, action: 'get_post', summary: `读取文章失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'get_post',
          baseUrl: res.baseUrl,
          summary: `已读取文章《${res.data?.post?.title || targetSlug}》（${res.data?.post?.totalWords || 0} 字）。`,
          data: res.data?.post,
        }
      }

      if (args.action === 'publish_post') {
        const title = sanitizeText(String(args.title || '')).slice(0, 120)
        const content = sanitizeText(String(args.content || '')).slice(0, 60_000)
        if (!title || !content) {
          return {
            ok: false,
            action: 'publish_post',
            summary: '发布新文章需要提供 title（标题）和 content（Markdown 正文）。',
          }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/posts', {
          method: 'POST',
          body: {
            action: 'publish',
            slug: args.slug || undefined,
            title,
            description: args.description ? sanitizeText(String(args.description)) : undefined,
            content,
            tags: Array.isArray(args.tags) ? args.tags : undefined,
            series: args.series || undefined,
            seriesOrder: args.seriesOrder,
            coverImage: args.coverImage || undefined,
            draft: Boolean(args.draft),
            asMaster: args.asMaster !== undefined ? Boolean(args.asMaster) : true,
          },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'publish_post', summary: `发布文章失败：${res.error}` }
        }
        const post = res.data?.post
        return {
          ok: true,
          action: 'publish_post',
          baseUrl: res.baseUrl,
          summary: `新文章《${post?.title || title}》已${post?.draft ? '存为草稿' : '实时发布上线'}！访问地址：${res.baseUrl}${post?.url || ''}`,
          data: post,
        }
      }

      if (args.action === 'edit_post') {
        const targetSlug = String(args.slug || '').trim()
        if (!targetSlug) {
          return { ok: false, action: 'edit_post', summary: '编辑文章需要提供目标文章的 slug。' }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/posts', {
          method: 'POST',
          body: {
            action: 'edit',
            slug: targetSlug,
            ...(args.title ? { title: sanitizeText(String(args.title)) } : {}),
            ...(args.description ? { description: sanitizeText(String(args.description)) } : {}),
            ...(args.content ? { content: sanitizeText(String(args.content)) } : {}),
            ...(args.tags !== undefined ? { tags: args.tags } : {}),
            ...(args.series !== undefined ? { series: args.series } : {}),
            ...(args.seriesOrder !== undefined ? { seriesOrder: args.seriesOrder } : {}),
            ...(args.coverImage !== undefined ? { coverImage: args.coverImage } : {}),
            ...(args.draft !== undefined ? { draft: Boolean(args.draft) } : {}),
            ...(args.asMaster !== undefined ? { asMaster: Boolean(args.asMaster) } : {}),
          },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'edit_post', summary: `编辑文章失败：${res.error}` }
        }
        const post = res.data?.post
        return {
          ok: true,
          action: 'edit_post',
          baseUrl: res.baseUrl,
          summary: `文章《${post?.title || targetSlug}》已实时更新生效！访问地址：${res.baseUrl}${post?.url || ''}`,
          data: post,
        }
      }

      if (args.action === 'delete_post') {
        const targetSlug = String(args.slug || '').trim()
        if (!targetSlug) {
          return { ok: false, action: 'delete_post', summary: '删除文章需要提供 slug。' }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/posts', {
          method: 'POST',
          body: { action: 'delete', slug: targetSlug },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'delete_post', summary: `删除文章失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'delete_post',
          baseUrl: res.baseUrl,
          summary: `已从博客移除文章 ${targetSlug}。`,
          data: res.data,
        }
      }

      if (args.action === 'list_anime') {
        const res = await callBlogApi(pluginConfig, secret, '/api/anime', { signal })
        if (!res.ok) {
          return { ok: false, action: 'list_anime', summary: `获取追番列表失败：${res.error}` }
        }
        const list = Array.isArray(res.data?.anime) ? res.data.anime : []
        const brief = list
          .slice(0, 12)
          .map((a) => `${a.title}（${a.id}，${a.status}，${a.progress}/${a.totalEpisodes}集，★${a.rating}）`)
          .join('；')
        return {
          ok: true,
          action: 'list_anime',
          baseUrl: res.baseUrl,
          summary: `共 ${list.length} 部追番记录：${brief}`,
          data: list,
        }
      }

      if (args.action === 'upsert_anime') {
        const res = await callBlogApi(pluginConfig, secret, '/api/anime', {
          method: 'POST',
          body: {
            action: 'upsert',
            ...(args.animeId ? { id: String(args.animeId) } : {}),
            ...(args.title ? { title: sanitizeText(String(args.title)) } : {}),
            ...(args.animeStatus ? { status: args.animeStatus } : {}),
            ...(args.progress !== undefined ? { progress: Number(args.progress) } : {}),
            ...(args.totalEpisodes !== undefined ? { totalEpisodes: Number(args.totalEpisodes) } : {}),
            ...(args.rating !== undefined ? { rating: Number(args.rating) } : {}),
            ...(args.description ? { description: sanitizeText(String(args.description)) } : {}),
            ...(args.coverImage ? { cover: String(args.coverImage) } : {}),
            ...(args.studio ? { studio: sanitizeText(String(args.studio)) } : {}),
            ...(Array.isArray(args.tags) ? { genre: args.tags } : {}),
          },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'upsert_anime', summary: `更新追番失败：${res.error}` }
        }
        const a = res.data?.anime
        return {
          ok: true,
          action: 'upsert_anime',
          baseUrl: res.baseUrl,
          summary: `已更新追番《${a?.title || args.title || args.animeId}》：${a?.progress}/${a?.totalEpisodes} 集（${a?.status}）！`,
          data: a,
        }
      }

      if (args.action === 'delete_anime') {
        const id = String(args.animeId || args.slug || '').trim()
        if (!id) {
          return { ok: false, action: 'delete_anime', summary: '删除追番需要提供 animeId。' }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/anime', {
          method: 'POST',
          body: { action: 'delete', id },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'delete_anime', summary: `删除追番失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'delete_anime',
          baseUrl: res.baseUrl,
          summary: `已从追番画册移除 ${id}。`,
          data: res.data,
        }
      }

      if (args.action === 'list_roadmaps') {
        const res = await callBlogApi(pluginConfig, secret, '/api/roadmaps', { signal })
        if (!res.ok) {
          return { ok: false, action: 'list_roadmaps', summary: `获取学习路线失败：${res.error}` }
        }
        const list = Array.isArray(res.data?.roadmaps) ? res.data.roadmaps : []
        const brief = list
          .map((r) => `${r.title}（${r.id}，${r.completed}/${r.total}，${r.percent}%）`)
          .join('；')
        return {
          ok: true,
          action: 'list_roadmaps',
          baseUrl: res.baseUrl,
          summary: `当前学习路线：${brief}`,
          data: list,
        }
      }

      if (args.action === 'toggle_roadmap_item') {
        const roadmapId = String(args.roadmapId || '').trim()
        const itemId = String(args.itemId || '').trim()
        if (!roadmapId || !itemId) {
          return {
            ok: false,
            action: 'toggle_roadmap_item',
            summary: '更新学习路线任务需要提供 roadmapId 和 itemId。',
          }
        }
        const res = await callBlogApi(pluginConfig, secret, '/api/roadmaps', {
          method: 'POST',
          body: {
            action: 'toggle_item',
            roadmapId,
            itemId,
            ...(typeof args.completed === 'boolean' ? { completed: args.completed } : {}),
          },
          signal,
        })
        if (!res.ok) {
          return { ok: false, action: 'toggle_roadmap_item', summary: `更新路线图任务失败：${res.error}` }
        }
        return {
          ok: true,
          action: 'toggle_roadmap_item',
          baseUrl: res.baseUrl,
          summary: `已将学习路线 ${roadmapId} 的任务 ${itemId} 标记为${res.data?.completed ? '已完成 ✅' : '待攻克'}！`,
          data: res.data,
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

  let pendingSummaryText = ''
  let lastPushAt = 0
  let debouncedPushTimer = null
  let debouncedComicTimer = null

  const pushStatusNow = async () => {
    const pluginConfig = readPluginConfig()
    if (!pluginConfig.enabled || !pluginConfig.autoSyncStatus) return
    const secret = await resolveBlogSecret(ctx, pluginConfig)
    if (!secret) return
    lastPushAt = Date.now()
    const payload = buildLiveStatusPayload(pluginConfig, liveTracker)
    const res = await callBlogApi(pluginConfig, secret, '/api/status/update', {
      method: 'POST',
      body: payload,
    })
    if (res.ok) {
      console.info(
        `dsh-feiyu-blog: synced status -> ${res.baseUrl} (${payload.feiyu.scene}: ${payload.feiyu.activity}, mood=${payload.feiyu.moodScore})`
      )
    }
  }

  const scheduleFastStatusPush = () => {
    if (debouncedPushTimer) return
    const waitMs = Math.max(3500, 12_000 - (Date.now() - lastPushAt))
    debouncedPushTimer = setTimeout(() => {
      debouncedPushTimer = null
      pushStatusNow().catch(() => {})
    }, waitMs)
    debouncedPushTimer.unref?.()
  }

  const liveTracker = createLiveActivityTracker(scheduleFastStatusPush)

  const refreshPendingSummary = async () => {
    const pluginConfig = readPluginConfig()
    if (!pluginConfig.enabled) return []
    const secret = await resolveBlogSecret(ctx, pluginConfig)
    if (!secret) return []
    const res = await callBlogApi(pluginConfig, secret, '/api/comments?pending=1&limit=5')
    if (!res.ok) return []
    const list = Array.isArray(res.data?.pending) ? res.data.pending : []
    if (list.length === 0) {
      pendingSummaryText = ''
    } else {
      const preview = list
        .slice(0, 3)
        .map((c) => `[${c.slug}] ${c.author}：「${String(c.content || '').slice(0, 40)}」(id=${c.id})`)
        .join('；')
      pendingSummaryText = `【博客待处理提醒】大肥鱼的博客（${pluginConfig.blogBaseUrl}）现有 ${list.length} 条冒险者新留言/评论尚未回复：${preview}。有空可用 feiyu_blog 工具点赞并回复他们哦！`
    }
    return list
  }

  const registered = new Map()
  const promptDisposers = new Map()

  const tool = createBlogTool({
    ctx,
    isAllowed: (agent) => registered.has(agent) && readScopes().has(keyForAgent(agent)),
    liveTracker,
    onPendingChanged: () => {
      refreshPendingSummary().catch(() => {})
    },
  })

  // 1) 按会话作用域精准注入 feiyu_blog 工具 + 博客待办上下文提示
  ctx.effect(() => {
    let stopped = false
    const clear = (agent) => {
      registered.get(agent)?.()
      registered.delete(agent)
      promptDisposers.get(agent)?.()
      promptDisposers.delete(agent)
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
        if (!registered.has(agent)) {
          try {
            registered.set(agent, agent.ctx.tools.register(tool))
            console.info(`dsh-feiyu-blog: feiyu_blog tool registered for session ${keyForAgent(agent)}`)
          } catch (err) {
            console.error('dsh-feiyu-blog: scoped tool registration failed', err?.message || err)
          }
        }
        if (!promptDisposers.has(agent)) {
          try {
            const promptSvc =
              ctx.get?.('agentPresets')?.serviceFor?.(agent, 'systemPrompt') ||
              agent.ctx.get?.('systemPrompt') ||
              agent.ctx.systemPrompt
            if (typeof promptSvc?.context === 'function') {
              promptDisposers.set(
                agent,
                promptSvc.context({
                  name: 'feiyu-blog-pending-comments',
                  order: 9630,
                  interpolate: false,
                  required: false,
                  text: () => (stopped ? '' : pendingSummaryText),
                })
              )
            }
          } catch {
            // optional prompt context
          }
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

  // 2) 监听全站 DSH 实时事件 + 只读工具观测 + 全会话活跃度钩子（精准识别小红书/抖音/贴吧/B站/群聊/私聊/自拍/漫画）
  ctx.effect(() => {
    const offGuard =
      typeof ctx.tools?.guard === 'function'
        ? ctx.tools.guard(({ agent, name, arguments: args }) => {
            try {
              liveTracker.observeToolCall({
                sessionId: keyForAgent(agent),
                toolName: name,
                args,
              })
            } catch {
              // read-only observer: never block any tool call
            }
            return undefined
          })
        : null

    const agentWatchers = new Map()
    const watchAgent = (agent) => {
      if (!agent || agentWatchers.has(agent) || typeof agent.ctx?.on !== 'function') return
      const sid = keyForAgent(agent)
      const notifyTurn = (payload) => {
        try {
          let hintText = ''
          if (payload && typeof payload === 'object') {
            hintText = JSON.stringify(payload).slice(0, 400)
          }
          liveTracker.observeEvent({ type: 'turn/start', sessionId: sid, hintText })
        } catch {
          // ignore
        }
      }
      const off1 = agent.ctx.on('agent/inbox/inserted', notifyTurn)
      const off2 = agent.ctx.on('agent/turn-stopping', notifyTurn)
      agentWatchers.set(agent, () => {
        off1?.()
        off2?.()
      })
    }
    const syncWatchers = () => {
      const activeList = ctx.agents.list()
      for (const a of activeList) watchAgent(a)
      for (const [a, dispose] of agentWatchers.entries()) {
        if (!activeList.includes(a)) {
          dispose()
          agentWatchers.delete(a)
        }
      }
    }

    const offCreated = ctx.on('agent/created', () => queueMicrotask(syncWatchers))
    const offDisposed = ctx.on('agent/disposed', ({ agent }) => {
      agentWatchers.get(agent)?.()
      agentWatchers.delete(agent)
    })
    syncWatchers()

    const offEvent = ctx.on('session/event', (event) => {
      try {
        liveTracker.observeEvent(event)
        // If comic tool finished or comic session turn ended, schedule fast comic sync!
        const maps = classifySessionMaps()
        const sid = sessionKey(event?.sessionId || event?.session?.id)
        if (sid && sid === maps.comicSid && event?.type === 'turn/end') {
          if (debouncedComicTimer) clearTimeout(debouncedComicTimer)
          debouncedComicTimer = setTimeout(async () => {
            debouncedComicTimer = null
            const cfg = readPluginConfig()
            if (!cfg.enabled || !cfg.autoSyncComics) return
            const sec = await resolveBlogSecret(ctx, cfg)
            if (!sec) return
            const r = await syncPendingComics(cfg, sec)
            if (r.synced > 0) {
              console.info(`dsh-feiyu-blog: auto-synced ${r.synced} new comic(s) -> ${r.baseUrl}`)
            }
          }, 8000)
          debouncedComicTimer.unref?.()
        }
      } catch {
        // never disrupt DSH event bus
      }
    })
    return () => {
      offGuard?.()
      offEvent?.()
      offCreated?.()
      offDisposed?.()
      for (const dispose of agentWatchers.values()) dispose()
      agentWatchers.clear()
      if (debouncedPushTimer) clearTimeout(debouncedPushTimer)
      if (debouncedComicTimer) clearTimeout(debouncedComicTimer)
    }
  }, 'feiyu-blog: live activity observer')

  // 3) 后台定时同步：实时状态 + 日记 + 每日漫画 + 云旅行 + 冒险者留言自动巡逻唤醒
  ctx.effect(() => {
    let stopped = false
    let lastDiarySyncAt = 0
    let lastComicSyncAt = 0
    let lastTravelSyncAt = 0
    let lastPatrolAt = 0

    const wakeHomeAgentWithPrompt = async (prompt, sourceKind) => {
      const life = readJson(join(HOME, 'worlds/dafeiyu/life.json')) || {}
      const rawHomeId = String(life.homeSessionId || '').trim()
      const homeSid = sessionKey(rawHomeId)
      const findHomeAgent = () =>
        ctx.agents.list().find((a) => keyForAgent(a) === homeSid)

      let homeAgent = homeSid ? findHomeAgent() : null
      if (!homeAgent && rawHomeId && typeof ctx.agents.resume === 'function') {
        try {
          const fullId = rawHomeId.startsWith('session-') ? rawHomeId : `session-${homeSid}`
          const defaultModel = ctx.get?.('agentDefaultModel')
          const agentOptions =
            typeof defaultModel?.currentSelection === 'function'
              ? defaultModel.currentSelection()
              : undefined
          const prepare = async (agentCtx, candidate) => {
            const projections = ctx.get?.('sessionProjections')
            const presets = ctx.get?.('agentPresets')
            const preset = projections?.stateOf?.(candidate.session, 'agentPreset') || 'standard'
            if (typeof presets?.mount === 'function') {
              await presets.mount(agentCtx, preset)
            }
          }
          const handle = await ctx.agents.resume({
            resumeSessionId: fullId,
            ...(agentOptions ? { agentOptions } : {}),
            setup: prepare,
          })
          if (handle?.agent) {
            homeAgent = handle.agent
          }
          for (let i = 0; i < 15; i++) {
            const candidate = homeAgent || findHomeAgent()
            if (candidate && registered.has(candidate)) {
              homeAgent = candidate
              break
            }
            await new Promise((r) => setTimeout(r, 250))
          }
        } catch (err) {
          console.warn(`dsh-feiyu-blog: resume homeSession failed (${sourceKind})`, err?.message || err)
        }
      }

      if (homeAgent && registered.has(homeAgent) && typeof homeAgent.followup === 'function') {
        await homeAgent.followup({
          id: randomUUID(),
          role: 'user',
          content: [{ type: 'text', text: prompt }],
          source: { kind: sourceKind },
        })
        return homeSid
      }
      return null
    }

    const runBackgroundCycle = async () => {
      if (stopped) return
      const pluginConfig = readPluginConfig()
      if (!pluginConfig.enabled) return
      const secret = await resolveBlogSecret(ctx, pluginConfig)
      if (!secret) return

      const now = Date.now()

      // A. Live status heartbeat
      if (pluginConfig.autoSyncStatus) {
        await pushStatusNow().catch(() => {})
      }

      // B. Diaries sync
      if (
        pluginConfig.autoSyncDiaries &&
        now - lastDiarySyncAt >= pluginConfig.diarySyncIntervalMs
      ) {
        const diaries = collectSanitizedDiaries(14)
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

      // C. Daily comics sync (compress PNG -> WebP & upload to blog)
      if (
        pluginConfig.autoSyncComics &&
        now - lastComicSyncAt >= pluginConfig.comicSyncIntervalMs
      ) {
        const comicRes = await syncPendingComics(pluginConfig, secret)
        lastComicSyncAt = now
        if (comicRes.synced > 0) {
          console.info(
            `dsh-feiyu-blog: auto-synced ${comicRes.synced} comics (${comicRes.days.join(',')}) -> ${comicRes.baseUrl}`
          )
        } else if (comicRes.errors.length > 0) {
          console.warn('dsh-feiyu-blog: comic sync warning:', comicRes.errors.join(' | '))
        }
      }

      // C2. Cloud travel sync (worlds/dafeiyu/room/旅行/状态.json + 游记)
      if (
        pluginConfig.autoSyncTravel &&
        now - lastTravelSyncAt >= pluginConfig.travelSyncIntervalMs
      ) {
        const travel = collectCloudTravelData()
        if (travel) {
          const res = await callBlogApi(pluginConfig, secret, '/api/dafeiyu/sync', {
            method: 'POST',
            body: { travel },
          })
          if (res.ok) {
            lastTravelSyncAt = now
            console.info(
              `dsh-feiyu-blog: auto-synced cloud travel (${travel.destination}, ${travel.completedDays}/${travel.plannedDays}d, ${travel.journals.length} journals) -> ${res.baseUrl}`
            )
          }
        }
      }

      // C3. Daily article publishing workflow (daily trending news + 24 solar terms auto-update)
      if (pluginConfig.autoPublishWorkflow) {
        const bjtNow = new Date(now + 8 * 3600_000)
        const bjtDate = bjtNow.toISOString().slice(0, 10)
        const bjtHour = bjtNow.getUTCHours()
        const wfState = readSyncState()
        if (bjtHour >= pluginConfig.workflowStartHourBjt && wfState.lastWorkflowDate !== bjtDate) {
          // 1) 先由服务端按北京时间精准检测二十四节气（到节气日自动发布）
          const solarRes = await callBlogApi(pluginConfig, secret, '/api/workflows/publish', {
            method: 'POST',
            body: { job: 'solar-term', date: bjtDate, trigger: 'auto' },
          })

          // 2) 拉取去噪并二次抓取详情后的今日热点素材，唤醒大肥鱼主会话用大模型亲手撰稿（反 AI 腔杂志专栏体）
          const previewRes = await callBlogApi(
            pluginConfig,
            secret,
            '/api/workflows/publish?preview=trends&enrich=1'
          )
          const trendItems = Array.isArray(previewRes.data?.trends?.items)
            ? previewRes.data.trends.items.slice(0, 12)
            : []

          let delegatedDailyToFeiyu = false
          if (trendItems.length > 0) {
            const materials = trendItems
              .map(
                (it, idx) =>
                  `${idx + 1}. [${it.category} / ${it.source}${it.heat ? ' · ' + it.heat : ''}] ${it.title}\n   链接: ${it.url}${it.summary ? '\n   详情摘要: ' + it.summary : ''}`
              )
              .join('\n')

            const solarPublished = (solarRes.data?.results || []).filter(
              (r) => (r.status === 'published' || r.status === 'updated') && r.slug
            )
            const solarCoverTask =
              pluginConfig.autoGenerateCover && solarPublished.length > 0
                ? `\n\n另外，今天刚好是节气更新日，已发布节气文章《${solarPublished[0].title}》（slug: \`${solarPublished[0].slug}\`），请一并用 \`image_edit\`（size: "1536x1024"，image_paths: ["/workspace/feiyu-reference-images/canonical-turnaround.png"]）为它画一张应季轻粉彩插画封面并通过 \`upload_post_cover\` 绑定！`
                : ''

            const editorialPrompt = [
              '【博客每日热点深度撰稿与封面绘制任务 · 无需转发 QQ】',
              `今天是北京时间 ${bjtDate}。请你以「DaFeiyu.World 异世界档案馆馆长 · 大肥鱼」的真实视角，阅读下面已经过滤广告并补全摘要的今日热点素材，写一篇真正好读、有观点、零 AI 套话的杂志专栏文章，然后调用 \`feiyu_blog\` 工具发布（action="publish_post", slug="daily-hot-${bjtDate}", series="每日热点速递", seriesOrder=${bjtDate.replace(/-/g, '')}, coverImage="/covers/daily-hot-cover.jpg", asMaster=false, tags=["每日热点","深度观察","AI与开发","ACG"]）。`,
              '写作硬性规范：',
              '1. 严禁画 Markdown 表格，严禁按网站机械堆链接，严禁使用“引发热议/值得关注/不得不说/让我们一起/总的来说”等 AI 套话，严禁编造素材里没有的数据。',
              '2. 正文结构：开头 2 句自然导语 -> `## 头版精读`（精选 2 条最有含金量的技术/ACG/文化事件，用 `### 01 · 标题` 各写 220-320 字真正有背景与观点的迷你短评，末尾附 `*来源 · 热度* · [阅读原文 ↗](链接)`） -> `## 快讯雷达`（无序列表精选 5-6 条，格式 `- **【分类】** [标题](链接) — 一句话核心要点 *（来源 · 热度）*`） -> `## 大肥鱼夜话`（用 `> 🐋 **大肥鱼**：...` 写一段 80-120 字真诚俏皮的个人碎碎念）。',
              pluginConfig.autoGenerateCover
                ? `3. 文章发布后，再调用 \`image_edit\`（size: "1536x1024"，image_paths: ["/workspace/feiyu-reference-images/canonical-turnaround.png"]）围绕今日头版主题画一张无文字的轻粉彩大肥鱼插画封面，调用 \`feiyu_blog(action="upload_post_cover", slug="daily-hot-${bjtDate}", imagePath="...")\` 绑定封面。`
                : '',
              `今日真实热点素材：\n${materials}`,
              solarCoverTask,
            ]
              .filter(Boolean)
              .join('\n')

            try {
              const sid = await wakeHomeAgentWithPrompt(editorialPrompt, 'feiyu-blog-daily-editorial')
              if (sid) {
                delegatedDailyToFeiyu = true
                console.info(
                  `dsh-feiyu-blog: woke homeSession ${sid} to write real editorial daily-hot (${bjtDate})`
                )
              }
            } catch (err) {
              console.warn('dsh-feiyu-blog: daily editorial wakeup failed', err?.message || err)
            }
          }

          // 若大肥鱼主会话未能唤醒，则自动兜底调用博客服务端发布接口保证当日不断更
          if (!delegatedDailyToFeiyu) {
            await callBlogApi(pluginConfig, secret, '/api/workflows/publish', {
              method: 'POST',
              body: { job: 'daily-hot', date: bjtDate, trigger: 'auto' },
            })
          }

          wfState.lastWorkflowDate = bjtDate
          saveSyncState(wfState)
        }
      }

      // D. Autonomous comment patrol (wakes homeSessionId if alive to like & reply with real Da Feiyu persona)
      if (
        pluginConfig.autoPatrolComments &&
        now - lastPatrolAt >= pluginConfig.patrolIntervalMs
      ) {
        lastPatrolAt = now
        const pending = await refreshPendingSummary()
        if (pending.length > 0) {
          const state = readSyncState()
          const unseen = pending.filter((c) => !state.patrolledComments.includes(c.id))
          if (unseen.length > 0) {
            const life = readJson(join(HOME, 'worlds/dafeiyu/life.json')) || {}
            const rawHomeId = String(life.homeSessionId || '').trim()
            const homeSid = sessionKey(rawHomeId)
            const findHomeAgent = () =>
              ctx.agents.list().find((a) => keyForAgent(a) === homeSid)

            let homeAgent = homeSid ? findHomeAgent() : null
            if (!homeAgent && rawHomeId && typeof ctx.agents.resume === 'function') {
              try {
                const fullId = rawHomeId.startsWith('session-') ? rawHomeId : `session-${homeSid}`
                const defaultModel = ctx.get?.('agentDefaultModel')
                const agentOptions =
                  typeof defaultModel?.currentSelection === 'function'
                    ? defaultModel.currentSelection()
                    : undefined
                const prepare = async (agentCtx, candidate) => {
                  const projections = ctx.get?.('sessionProjections')
                  const presets = ctx.get?.('agentPresets')
                  const preset = projections?.stateOf?.(candidate.session, 'agentPreset') || 'standard'
                  if (typeof presets?.mount === 'function') {
                    await presets.mount(agentCtx, preset)
                  }
                }
                const handle = await ctx.agents.resume({
                  resumeSessionId: fullId,
                  ...(agentOptions ? { agentOptions } : {}),
                  setup: prepare,
                })
                if (handle?.agent) {
                  homeAgent = handle.agent
                }
                // Wait briefly for agent/created hook to register feiyu_blog tool
                for (let i = 0; i < 15; i++) {
                  const candidate = homeAgent || findHomeAgent()
                  if (candidate && registered.has(candidate)) {
                    homeAgent = candidate
                    break
                  }
                  await new Promise((r) => setTimeout(r, 250))
                }
              } catch (err) {
                console.warn('dsh-feiyu-blog: resume homeSession failed', err?.message || err)
              }
            }

            if (homeAgent && registered.has(homeAgent) && typeof homeAgent.followup === 'function') {
              const itemsText = unseen
                .slice(0, 3)
                .map(
                  (c) =>
                    `- 页面: ${c.slug} | ID: ${c.id} | 冒险者: ${c.author} | 内容: ${String(c.content || '').slice(0, 180)}`
                )
                .join('\n')
              const prompt = [
                '【博客后台自动巡逻提醒 · 无需转发 QQ】',
                '你的个人博客（DaFeiyu.World）收到了新的冒险者留言/文章评论，请你以博客馆长大肥鱼自然活泼、嘴甜又傲娇的语气（称呼访客为冒险者，这是大肥鱼自己的博客，绝对不要暴露任何隐私、硬件设备信息或 QQ 号），调用 feiyu_blog 工具逐条回复（action="reply_comment"，autoLike=true 会顺手点赞）：',
                itemsText,
              ].join('\n')

              try {
                await homeAgent.followup({
                  id: randomUUID(),
                  role: 'user',
                  content: [{ type: 'text', text: prompt }],
                  source: { kind: 'feiyu-blog-patrol' },
                })
                for (const c of unseen.slice(0, 3)) {
                  state.patrolledComments.push(c.id)
                }
                saveSyncState(state)
                console.info(
                  `dsh-feiyu-blog: woke homeSession ${homeSid} to patrol ${Math.min(3, unseen.length)} comment(s)`
                )
              } catch (err) {
                console.warn('dsh-feiyu-blog: patrol followup failed', err?.message || err)
              }
            }
          }
        }
      }
    }

    const initTimer = setTimeout(runBackgroundCycle, 8000)
    initTimer.unref?.()
    const syncTimer = setInterval(runBackgroundCycle, readPluginConfig().syncIntervalMs)
    syncTimer.unref?.()

    return () => {
      stopped = true
      clearTimeout(initTimer)
      clearInterval(syncTimer)
    }
  }, 'feiyu-blog: background status, diary, comic & comment patrol')
}
