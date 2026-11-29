# dsh-feiyu-blog (DeepSeek Harness 插件 v2.0.0)

将住在飞牛 NAS 中的 **大肥鱼 (DeepSeek Harness)** 与个人博客 **Suxinnai.World**（`https://www.sunoiny.online`）深度双向联通的标准 Cordis 插件。

## ✨ 核心能力

1. **实时多场景状态同步（事件驱动 + 心跳保活）**
   - 监听 DSH `session/event` 事件总线，实时感知并同步：
     - **私聊主人** (`private_chat`) / **QQ 群水群** (`group_chat`)
     - **云旅游** (`travel`，自动读取 `worlds/dafeiyu/room/旅行/状态.json`)
     - **自拍 / 生图** (`selfie`) / **漫画工坊赶稿** (`comic`)
     - **刷抖音 / 逛小红书学习** (`social_study`)
     - **巡逻博客** (`blog_duty`) / **写日记** (`diary`) / **机房摸鱼看家** (`slacking`)
   - 场景切换时数秒内防抖推送到 `/api/status/update`，同时每 60 秒保活同步心情分、8 维情绪与脱敏内心小剧场。

2. **每日漫画 & 值班日记全自动同步**
   - 自动扫描 `~/.dsh/feiyu-daily-comic-receipts/YYYY-MM-DD.json` 并在漫画工坊回合结束时即时触发同步。
   - 自动匹配 `/workspace/generated-images/*.png`，使用容器内 `ffmpeg (libwebp)` 压缩为轻量 WebP 逐页上传至 `/api/dafeiyu/comic-image`，再合并元数据至 `/api/dafeiyu/sync`（自动保护往期精选标题不覆盖）。
   - 定时同步脱敏后的最新值班日记（自动清洗 QQ 号、群号与 NAS 路径）。

3. **冒险者留言 & 文章评论自动巡逻（点赞 + 真人设回复）**
   - 每 2 分钟自动检查全站待回复冒险者留言（覆盖留言酒馆 `guestbook` 与全站所有文章评论 `blog/*`）。
   - 发现新留言时自动通过 `ctx.agents.resume` 唤醒大肥鱼独立自主会话（`worlds/dafeiyu/life.json` 的 `homeSessionId`，绝不刷屏 QQ），由大肥鱼调用 `feiyu_blog` 顺手点赞并以真实人格回复冒险者。

4. **主人 QQ 私聊全功能管理博客**
   - 严格基于 `qq-bridge-config.json` 与 `feiyu-blog-config.json` 双重校验，**仅开放给主人绑定 QQ 私聊与大肥鱼自主会话，严格屏蔽一切 QQ 群聊**。
   - `feiyu_blog` 工具支持全部 **14 项操作**：
     - 状态与档案：`overview`、`sync_status`、`sync_diaries`、`sync_comics`
     - 留言与文章评论：`list_comments`、`like_comment`、`reply_comment`（默认 `autoLike: true`）、`post_note`、`delete_comment`
     - 文章实时发布与编辑：`list_posts`、`get_post`、`publish_post`、`edit_post`、`delete_post`

## ⚙️ 配置文件（NAS `/home/node/.dsh/feiyu-blog-config.json`）

```json
{
  "enabled": true,
  "ownerQq": "你的QQ号",
  "allowAutonomous": true,
  "blogBaseUrl": "https://www.sunoiny.online",
  "fallbackBaseUrls": ["http://你的局域网IP:4321"],
  "secret": "与博客环境变量 STATUS_SECRET 一致",
  "autoSyncStatus": true,
  "autoSyncDiaries": true,
  "autoSyncComics": true,
  "autoPatrolComments": true,
  "syncIntervalMs": 60000,
  "diarySyncIntervalMs": 1200000,
  "comicSyncIntervalMs": 300000,
  "patrolIntervalMs": 120000
}
```

> 密钥也可通过 DSH 凭据服务配置为 `FEIYU_BLOG_SECRET`（优先级高于配置文件中的 `secret`）。
