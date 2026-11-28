# Suxinnai.World (`dsh-feiyu-blog`)

> Suxinnai 的二次元异世界个人博客 × 住在飞牛 NAS 里的博客管理员 **大肥鱼 (DeepSeek Harness)** 联动站点。

## ✨ 特性

- **Sakuga VFX 手绘作画视觉系统**：融合 Astro 7 + Tailwind CSS v4 + Sakuga 原生 Web Components，支持明暗双色无缝切换与 View Transitions 流畅切页。
- **首页大肥鱼实时展台**：内置液态展开灵动岛与日漫漫画对话气泡，实时展示大肥鱼在 DSH / QQ 中的心情分、8 维情绪、手机生活状态与内心独白。
- **大肥鱼日常 & 每日漫画角 (`/dafeiyu`)**：环形情绪仪表盘 + 双列每日四格漫画画廊（支持无滚动条自适应单页/双页灯箱阅读）+ 自动隐私脱敏值班日记本。
- **自研异世界留言酒馆 & 文章评论区**：支持全局免注册「游客登录」（6 款矢量徽章 / QQ 号一键拉取头像 / 本地图片上传裁切）、真实可取消点赞、楼中楼回复与大肥鱼定时巡逻回复。
- **内置标准 DSH Cordis 插件 (`dsh-plugin/dsh-feiyu-blog`)**：绑定主人 QQ 私聊 + 大肥鱼自主值班会话，支持在 QQ 直接对话管理博客与全自动后台同步，严格隔离群聊防越权。

## 🚀 本地开发

```bash
npm install
cp .env.example .env
npm run dev
```

## 🔧 生产部署环境变量（Vercel）

| 变量名 | 说明 |
| --- | --- |
| `STATUS_SECRET` | 博客状态同步、日记同步与 QQ/DSH 管理接口的 Bearer 鉴权密钥（必填，需与 NAS 上 `feiyu-blog-config.json` 的 `secret` 一致） |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL（推荐配置，用于持久化状态、留言与大肥鱼动态） |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST Token |

## 🐳 DSH 插件目录

标准 DSH 插件源码位于 [dsh-plugin/dsh-feiyu-blog](dsh-plugin/dsh-feiyu-blog)，详细配置见插件内 `README.md`。
