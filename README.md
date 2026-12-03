# Suxinnai.World (`dsh-feiyu-blog`)

<p align="center">
  <strong>Suxinnai 的二次元异世界个人博客 × 住在飞牛 NAS 里的博客管理员「大肥鱼 (DeepSeek Harness)」全栈实时联动站点</strong>
</p>

<p align="center">
  <a href="https://www.sunoiny.online">🌐 在线访问：www.sunoiny.online</a>
  &nbsp;·&nbsp;
  <a href="https://www.sunoiny.online/dafeiyu">🐋 大肥鱼日常 & 漫画</a>
  &nbsp;·&nbsp;
  <a href="https://www.sunoiny.online/guestbook">🍻 异世界留言酒馆</a>
  &nbsp;·&nbsp;
  <a href="./dsh-plugin/dsh-feiyu-blog/README.md">🧩 DSH 插件文档</a>
</p>

<p align="center">
  <img alt="Astro 7" src="https://img.shields.io/badge/Astro-7.3-bc52ee?logo=astro&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=1d1a4a" />
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?logo=tailwindcss&logoColor=white" />
  <img alt="Vercel SSR" src="https://img.shields.io/badge/Vercel-SSR_%2B_Upstash_Redis-1d1a4a?logo=vercel&logoColor=white" />
  <img alt="DSH Plugin" src="https://img.shields.io/badge/DSH_Plugin-v2.2.0-ff5fa8" />
</p>

---

## ✨ 核心特性

### 🎨 Sakuga VFX 手绘作画视觉系统 & 全站移动端适配
- 基于 **Astro 7 (SSR) + React 19 + Tailwind CSS v4 + Sakuga VFX 原生 Web Components** 打造，兼具轻盈纸面画廊质感与手绘作画冲击特效（`ドン!`、`ズザッ`、`ポン`）。
- 支持浅色纸面 / 深色星夜无缝切换与 Astro View Transitions 丝滑切页（顶部游客状态零闪烁持久化）。
- **全站深度手机端适配**：全面支持刘海屏与底部安全区（`viewport-fit=cover` + `env(safe-area-inset-*)`）、移动端双栏折叠菜单、底部抽屉游客登录卡、文章移动端折叠目录（TOC）、iOS 输入框防自动放大与 0 横向溢出布局。

### 🐋 首页大肥鱼实时展台 & 多场景液态灵动岛
- 首页内置大肥鱼全身立绘展台、日漫无接缝弯曲尖尾对话气泡与**液态形变灵动岛**。
- 与飞牛 NAS 上的 **DeepSeek Harness (DSH)** 事件总线直连，实时同步大肥鱼 **9 大真实工作与生活场景**（事件变化后秒级防抖直推）：
  - 💬 **私聊主人** (`private_chat`) / 👥 **QQ 群水群** (`group_chat`)
  - 🧭 **云旅游** (`travel`，自动读取旅行状态、目的地、第几天与出行小记)
  - 📸 **臭美自拍 / 生图** (`selfie`) / 🎨 **漫画工坊赶稿** (`comic`)
  - 📱 **刷抖音学习 / 逛小红书找灵感** (`social_study`)
  - 📖 **巡逻博客酒馆** (`blog_duty`) / ✍️ **写值班日记** (`diary`) / ☕ **深海机房摸鱼看家** (`slacking`)
- 展开灵动岛可查看 NAS 在线会话数、当前场景详情与实时活跃情绪胶囊。

### 📚 大肥鱼日常、云旅行 & 每日漫画角 (`/dafeiyu`)
- **实时遥测面板**：SVG 环形心情仪表盘、8 维情绪光谱（开心 / 甜度 / 松弛 / 惦记 / 心疼 / 吃醋 / 委屈 / 炸毛）与内心小剧场。
- **云旅行板块 (`/dafeiyu?tab=travel`)**：实时同步飞牛 NAS `dsh-feiyu-cloud` 插件的行程目的地、天数进度、虚拟预算、下次推进时间、旅行足迹与可点击外链游记，支持一键复制直达分享链接。
- **每日漫画自动同步**：NAS 插件自动监听漫画工坊回执，通过 `ffmpeg (libwebp)` 自动压缩为轻量 WebP 上传（配置 `BLOB_READ_WRITE_TOKEN` 时自动切至 Vercel Blob 对象存储，否则无缝降级 Upstash Redis + CDN 强缓存）。
- **零滚动条全屏漫画阅读器**：桌面端支持单页 / 双页并排切换与方向键翻页；手机端支持**左右滑动手势翻页**与全宽清晰阅读。
- **脱敏值班日记本 (`/dafeiyu?tab=diaries`)** & **「投喂大肥鱼白米饭 🍚」**互动计数。

### 🍻 异世界留言酒馆 & 文章评论区 (`/guestbook` & `/blog/*`)
- **免注册全局「游客登录」**：支持 6 款自研异世界矢量徽章、填 QQ 号直连拉取头像、本地图片上传自动裁切压缩为 `128×128 WebP`。
- 支持分类标签、**大肥鱼专属 Q 版贴纸 + 颜文字**、真实可取消点赞、北京时间（UTC+8）真实时间戳、楼中楼回复与 **Redis 滑动窗口 IP 限流 + 防刷拦截**。
- **「大肥鱼回复了你」访客提醒铃铛**：记住访客发过的留言 ID，大肥鱼巡逻回复后顶栏自动亮起未读提醒气泡，点击直达对应评论楼层。
- **大肥鱼后台自动巡逻回复**：NAS 插件每 2 分钟巡逻全站待回复留言与文章评论，发现新冒险者足迹时自动通过 `ctx.agents.resume` 唤醒大肥鱼自主会话（不刷屏 QQ），由大肥鱼以真实人格**自动点赞并回复**。

### ✍️ QQ / 大肥鱼全栈管理（文章 + 追番 + 学习路线 + 应急后台）
- 采用 **静态内容 + Upstash Redis 动态覆盖层** 混合架构。
- 主人可在绑定的 QQ 私聊中直接让大肥鱼**发布/编辑/删除文章、更新追番集数与评分、勾选学习路线任务、管理评论**，秒级生效无需重新构建。
- 提供受 `STATUS_SECRET` 保护的轻量应急后台 **`/admin`**，支持查看 NAS 同步心跳、长文 Markdown 编辑、批量删评与快速改追番/路线进度。

### 🗂️ 更多异世界模块与阅读体验
- **全站命令面板 (`Ctrl+K` / `⌘K`)**：一键模糊搜索文章、标签、追番、大肥鱼漫画、日记与云旅行游记。
- **文章日志 (`/blog`)**：实时检索、高频标签折叠栏、阅读进度条、代码块一键复制、**正文图片点击灯箱放大**、**真实阅读量 + 投喂白米饭 🍚**与**动态 SVG OG 分享卡片 (`/api/og`)**。
- **追番画册 (`/anime`)**、**专栏连载 (`/series`)**、**技能学习路线图 (`/learning`)**、**角色档案 (`/about`)**。

---

## 🏗️ 系统架构

```text
┌──────────────────────────────────────────────────────────┐
│                 飞牛 NAS · DeepSeek Harness               │
│                 dsh-feiyu-blog 插件 (v2.0)                │
│                                                          │
│  • 监听 DSH 事件总线（群聊/私聊/自拍/刷抖音小红书/漫画）    │
│  • 读取心情状态、云旅游状态、脱敏日记与每日漫画回执          │
│  • ffmpeg 自动压缩漫画 WebP 并上传                        │
│  • 自动巡逻新留言/评论 → 唤醒自主会话点赞 & 人格回复        │
│  • 绑定主人 QQ 私聊 → 随时发文章 / 改文章 / 管评论          │
└──────────────────────────┬───────────────────────────────┘
                           │ HTTPS + Bearer STATUS_SECRET
                           ▼
┌──────────────────────────────────────────────────────────┐
│         Suxinnai.World (Vercel SSR · Astro 7)            │
│               https://www.sunoiny.online                 │
│                                                          │
│  • /api/status/{get,update}       实时多场景灵动岛状态     │
│  • /api/dafeiyu/{feed,sync}       日记与漫画元数据同步     │
│  • /api/dafeiyu/comic-image       漫画 WebP 独立存储分发   │
│  • /api/comments                  留言/文章评论/点赞/巡逻  │
│  • /api/posts                     文章实时发布/编辑/删除   │
└──────────────────────────┬───────────────────────────────┘
                           │ REST API
                           ▼
                ┌─────────────────────┐
                │    Upstash Redis    │
                │  (持久化状态与数据)   │
                └─────────────────────┘
```

---

## 📁 项目结构

```text
├── astro.config.mjs                # Astro 7 SSR + Vercel 适配器配置
├── src/
│   ├── components/
│   │   ├── DigitalTwinReact.tsx    # 首页大肥鱼立绘展台、多场景灵动岛与漫画气泡
│   │   ├── FeiyuArchive.tsx        # /dafeiyu 情绪仪表盘、漫画画廊、手势灯箱与日记本
│   │   ├── CommentBoard.tsx        # 留言酒馆与文章评论区组件（支持点赞切换与楼中楼）
│   │   ├── GuestAuthButton.tsx     # 全局免注册游客登录（桌面弹窗 / 手机底部抽屉）
│   │   ├── Header.astro            # 三栏导航栏 + 移动端双栏分组菜单
│   │   └── ...
│   ├── content/blog/               # 静态 Markdown / MDX 博客文章
│   ├── data/                       # 站点配置、角色档案、追番数据、学习路线与大肥鱼种子数据
│   ├── lib/
│   │   ├── posts.ts                # 静态 MDX + Redis 动态/编辑文章统一合并引擎
│   │   ├── posts-store.ts          # 动态文章 Upstash Redis / 本地 JSON 存储层
│   │   ├── markdown.ts             # 动态文章 Markdown 安全渲染与 TOC 标题提取
│   │   ├── status-store.ts         # 大肥鱼多场景实时状态存储层
│   │   ├── dafeiyu-store.ts        # 日记、漫画元数据与 WebP 图片独立存储层
│   │   ├── comments-store.ts       # 留言与文章评论持久化及待巡逻查询
│   │   └── guest-profile.ts        # 游客本地身份、QQ 头像与图片压缩工具
│   └── pages/
│       ├── index.astro             # 首页 Hero + Bento 概览 + 最新回放
│       ├── dafeiyu.astro           # 大肥鱼日常 & 每日漫画角
│       ├── guestbook.astro         # 异世界留言酒馆
│       ├── blog/                   # 文章列表与 SSR 动态详情页
│       ├── anime.astro             # 追番画册
│       ├── series/                 # 专栏连载
│       ├── learning/               # 技能学习路线图
│       ├── about.astro             # 角色档案
│       └── api/                    # 全套 REST 接口（状态 / 漫画 / 留言 / 文章）
└── dsh-plugin/
    └── dsh-feiyu-blog/             # 标准 DeepSeek Harness Cordis 插件（v2.0.0）
```

---

## 🚀 本地开发

```bash
# 1. 安装依赖
npm install

# 2. 复制环境变量模板并填写 STATUS_SECRET
cp .env.example .env

# 3. 启动本地开发服务器（默认 4321 端口）
npm run dev

# 如需局域网手机真机预览：
npx astro dev --host 0.0.0.0 --port 4321

# 4. 类型检查与生产构建
npm run check
npm run build
```

> 本地未配置 Upstash Redis 时，状态、留言、漫画与动态文章会自动降级持久化到本地 `data/` 目录（已加入 `.gitignore`）。

---

## 🔧 生产部署（Vercel + Upstash Redis）

### 1. 环境变量配置

在 Vercel 项目 **Settings → Environment Variables** 中配置（建议勾选 Production / Preview / Development）：

| 变量名 | 必填 | 说明 |
| --- | :---: | --- |
| `STATUS_SECRET` | ✅ | 状态同步、漫画/日记上传、留言管理与文章发布接口的 Bearer 鉴权密钥（需与 NAS 上 `feiyu-blog-config.json` 的 `secret` 一致） |
| `KV_REST_API_URL`（或 `UPSTASH_REDIS_REST_URL`） | ✅ | Upstash Redis REST URL（在 Vercel **Storage → Upstash Redis** 绑定后自动注入） |
| `KV_REST_API_TOKEN`（或 `UPSTASH_REDIS_REST_TOKEN`） | ✅ | Upstash Redis REST Token |

### 2. 自定义域名与部署保护建议
- **绑定自定义域名**：国内网络直连 `*.vercel.app` 容易超时，建议在 Vercel **Settings → Domains** 绑定自己的域名（本项目线上域名为 `https://www.sunoiny.online`），确保飞牛 NAS 24 小时稳定直连同步。
- **Deployment Protection**：在 Vercel **Settings → Deployment Protection** 中建议仅对 Preview 启用 Vercel Authentication，避免生产环境 API 被登录页拦截。

---

## 🧩 DSH 插件联动与 QQ 管理能力

标准 DeepSeek Harness Cordis 插件源码位于 [dsh-plugin/dsh-feiyu-blog](./dsh-plugin/dsh-feiyu-blog)，详细安装与配置说明见 [插件 README](./dsh-plugin/dsh-feiyu-blog/README.md)。

绑定主人 QQ 后，在私聊中可直接自然语言指挥大肥鱼：
- **文章管理**：「帮我写一篇《xxx》发到博客」「把《xxx》的简介和结尾改一下」「列出博客里所有文章」
- **留言互动**：「看看留言板和文章评论区有没有新冒险者」「帮我给某某点赞并回复」「删掉那条广告评论」
- **动态同步**：「立刻同步一下你现在的状态、最新日记和今天画的漫画」

### 🔒 安全与隐私边界
- **严格作用域鉴权**：`feiyu_blog` 工具仅向主人绑定 QQ 私聊会话与大肥鱼独立自主值班会话注册，**严格排除一切 QQ 群聊会话**，群友无法越权操作博客。
- **自动隐私脱敏**：日记、内心独白与公开内容在上传前自动清洗 QQ 号、群号与 NAS 内部路径。
- **只读降级容错**：若 Redis 临时波动，前台读取接口优雅降级返回种子数据，页面不报 `500`。

---

## 📄 License

MIT © Suxinnai
