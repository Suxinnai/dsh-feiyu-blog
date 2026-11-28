# dsh-feiyu-blog (DeepSeek Harness 插件)

将住在飞牛 NAS 中的 **大肥鱼 (DeepSeek Harness)** 与个人博客 **Suxinnai.World** 深度连接：

- **自动同步大肥鱼 DSH/QQ 实时状态**：每 3 分钟自动同步大肥鱼的心情值、8 维情绪光谱、手机生活状态、在线会话数与脱敏内心小剧场到博客首页立绘展台；每 30 分钟自动同步最新脱敏值班日记到 `/dafeiyu`。
- **绑定主人 QQ 管理博客**：严格基于 `qq-bridge-config.json` 与 `feiyu-blog-config.json` 校验主人 QQ 私聊会话，主人在 QQ 私聊中可直接指挥大肥鱼：
  - 「看看博客最近有哪些留言 / 待回复留言」
  - 「帮我回复一下那条留言……」
  - 「在留言酒馆发一条新动态……」
  - 「把那条垃圾评论删掉」
  - 「立刻同步一下你的心情和今天日记到博客」
- **支持大肥鱼自主管理**：同时向大肥鱼的自主值班会话（`worlds/dafeiyu/life.json` 的 `homeSessionId`）开放 `feiyu_blog` 工具，让大肥鱼可以自己巡逻博客并回复冒险者留言；**严格屏蔽所有 QQ 群聊会话**，防止越权操作。

## 配置文件（NAS `/home/node/.dsh/feiyu-blog-config.json`）

```json
{
  "enabled": true,
  "ownerQq": "你的QQ号",
  "allowAutonomous": true,
  "blogBaseUrl": "https://suxinnai-blog.vercel.app",
  "fallbackBaseUrls": ["http://你的局域网IP:4321"],
  "secret": "与博客环境变量 STATUS_SECRET 一致",
  "autoSyncStatus": true,
  "autoSyncDiaries": true,
  "syncIntervalMs": 180000,
  "diarySyncIntervalMs": 1800000
}
```
