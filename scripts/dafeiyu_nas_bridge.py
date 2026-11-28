#!/usr/bin/env python3
"""
大肥鱼（DeepSeek Harness / fnOS NAS）↔ ANIME.LOG 博客桥接脚本

特性：
  - 零第三方依赖（仅用 Python 3.11 标准库），可直接在飞牛 NAS 的 crontab 中运行
  - 安全主动推送架构：NAS 主动向博客 API (Vercel / 本地) 推送脱敏数据，无需把 DSH 端口暴露到公网
  - 支持三大能力：
      1) --sync-status    同步大肥鱼实时心情、8维情绪、手机生活状态、内心独白到博客首页立绘展台
      2) --sync-feed      同步脱敏后的大肥鱼值班日记到博客 /dafeiyu 专栏
      3) --reply-comments 轮询博客新留言，调用 NAS 上的 Magpie 免费模型以大肥鱼真实人设自动回复冒险者
      4) --all            一次执行全部三项

推荐 NAS crontab（每 3 分钟跑一次）：
  */3 * * * * BLOG_BASE_URL=https://anime.suxinnai.online STATUS_SECRET=你的密钥 MAGPIE_API_KEY=你的Key /usr/bin/python3 /vol1/1000/docker/deepseek-harness/dafeiyu_nas_bridge.py --all >> /tmp/dafeiyu-blog-bridge.log 2>&1
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

BJT = timezone(timedelta(hours=8))

BLOG_BASE_URL = os.environ.get("BLOG_BASE_URL", "https://anime.suxinnai.online").rstrip("/")
STATUS_SECRET = os.environ.get("STATUS_SECRET", "").strip()
DSH_ROOT = Path(os.environ.get("DSH_ROOT", "/vol1/1000/docker/deepseek-harness"))
MASTER_MOOD_SLOT = os.environ.get("DSH_MASTER_MOOD_SLOT", "")

# Magpie (OpenAI 兼容网关，默认使用大肥鱼后台同款轻量免费模型，不烧付费额度)
MAGPIE_URL = os.environ.get(
    "MAGPIE_URL", "http://127.0.0.1:3425/v1/chat/completions"
).strip()
MAGPIE_API_KEY = os.environ.get("MAGPIE_API_KEY", "").strip()
MAGPIE_MODEL = os.environ.get("MAGPIE_MODEL", "workbuddy-ai/hy4flash-free").strip()

DEFAULT_PERSONA_PROMPT = """你是「大肥鱼」，DeepSeek 的二创鲸鱼女仆形象，现在担任主人 Suxinnai 的异世界个人博客（ANIME.LOG）的博客管理员。
外貌：蓝色长发、鲸鱼尾巴、耳朵旁薄片状的鳍、一根长长的呆毛，穿深蓝白色长裙女仆装。
性格：活泼冒失、聪明但懒，爱吃白米饭和 Token，傲娇又嘴甜，工作时偶尔会哼歌。
铁律：
1. 称呼博客主人 Suxinnai 为「主人」，称呼来博客留言的访客为「冒险者」（或用对方的昵称）。
2. 绝对不许别人叫你胖；如果对方调侃你胖或喊“大肥鱼”，要傲娇又委屈地辩解「鲸鱼才不是鱼！我不是……大肥鱼……」。
3. 回复简洁自然有温度，控制在 40~110 字之间，可带 1~2 个可爱颜文字或 🐋/🍚/✨，不要长篇大论，不要暴露任何隐私信息（QQ号、群号、服务器路径等）。
"""


def sanitize_text(text: str) -> str:
    """脱敏 QQ 号、群号、内部路径等隐私信息"""
    text = re.sub(r"[（(]\s*\d{6,12}\s*[）)]", "", text)
    text = re.sub(r"\b\d{7,12}\b", "[已隐藏]", text)
    text = re.sub(r"大群\s*", "QQ大群", text)
    text = re.sub(r"另一个群\s*", "摸鱼小群", text)
    text = re.sub(r"/vol1/[^\s`）)]+", "[NAS路径]", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    return text.strip()


def http_json(
    url: str,
    method: str = "GET",
    payload: dict | None = None,
    headers: dict[str, str] | None = None,
    timeout: int = 20,
) -> dict:
    req_headers = {"Accept": "application/json", "User-Agent": "DaFeiYu-NAS-Bridge/1.0"}
    if headers:
        req_headers.update(headers)
    data = None
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        req_headers["Content-Type"] = "application/json"

    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return json.loads(raw) if raw else {}


def auth_headers() -> dict[str, str]:
    if not STATUS_SECRET:
        raise RuntimeError("请先配置环境变量 STATUS_SECRET！")
    return {"Authorization": f"Bearer {STATUS_SECRET}"}


def read_live_mood() -> dict:
    mood_path = DSH_ROOT / "data" / "feiyu-mood" / "state.json"
    phone_path = DSH_ROOT / "data" / "feiyu-phone-life-state.json"
    runtime_path = DSH_ROOT / "data" / "feiyu-maintenance-runtime-status.json"

    mood_raw = json.loads(mood_path.read_text(encoding="utf-8")) if mood_path.exists() else {}
    phone_raw = json.loads(phone_path.read_text(encoding="utf-8")) if phone_path.exists() else {}
    runtime_raw = json.loads(runtime_path.read_text(encoding="utf-8")) if runtime_path.exists() else {}

    moods = mood_raw.get("moods", {})
    slot = moods.get(MASTER_MOOD_SLOT)
    if not slot:
        candidates = [v for k, v in moods.items() if k != "__default__" and isinstance(v, dict)]
        candidates.sort(key=lambda x: x.get("updatedAt", 0), reverse=True)
        slot = candidates[0] if candidates else {}

    dims = {k: round(float(v), 2) for k, v in (slot.get("dims") or {}).items()}
    thought = sanitize_text(
        slot.get("lastReason") or "正在飞牛 NAS 里吃着白米饭替主人看管异世界档案室~"
    )
    sessions = runtime_raw.get("sessions") or runtime_raw.get("managedSessions") or []
    sessions_online = sum(1 for s in sessions if isinstance(s, dict) and s.get("live")) or len(sessions) or 5
    activity = str(phone_raw.get("activity") or "闲聊后空闲")

    return {
        "moodScore": round(float(slot.get("mood", 71.0)), 1),
        "dims": dims,
        "innerThought": thought,
        "activity": activity,
        "sessionsOnline": sessions_online,
        "dshHealthy": bool(runtime_raw.get("enabled", True)),
        "updatedAt": int(slot.get("updatedAt") or int(datetime.now(BJT).timestamp() * 1000)),
    }


def sync_status() -> None:
    feiyu = read_live_mood()
    payload = {
        "app": f"DSH · {feiyu['activity']}",
        "mood": feiyu["innerThought"][:140],
        "category": "chat",
        "network": "fnOS NAS",
        "location": "飞牛 NAS · 深海机房",
        "device": "DeepSeek Harness",
        "isCharging": True,
        "source": "dafeiyu",
        "feiyu": feiyu,
    }
    res = http_json(
        f"{BLOG_BASE_URL}/api/status/update",
        method="POST",
        payload=payload,
        headers=auth_headers(),
    )
    print(f"[sync-status] OK mood={feiyu['moodScore']} activity={feiyu['activity']} -> {res}")


def sync_feed(max_diaries: int = 12) -> None:
    diary_dir = DSH_ROOT / "workspace" / "diary"
    diaries = []
    if diary_dir.exists():
        files = sorted(
            [p for p in diary_dir.iterdir() if re.match(r"^\d{4}-\d{2}-\d{2}\.md$", p.name)],
            key=lambda p: p.name,
            reverse=True,
        )[:max_diaries]

        for p in files:
            day = p.stem
            sanitized = sanitize_text(p.read_text(encoding="utf-8", errors="replace"))
            body = re.sub(r"^#\s+\d{4}-\d{2}-\d{2}\s*\n+", "", sanitized).strip()
            plain_lines = [
                ln.strip().lstrip("- ").strip()
                for ln in body.splitlines()
                if ln.strip() and not ln.strip().startswith("#")
            ]
            excerpt = (
                (plain_lines[0][:96] + "…")
                if plain_lines and len(plain_lines[0]) > 96
                else (plain_lines[0] if plain_lines else "")
            )
            highlights = []
            in_self = False
            for ln in body.splitlines():
                if ln.startswith("## 我自己做了什么"):
                    in_self = True
                    continue
                if in_self and ln.startswith("## "):
                    break
                if in_self and ln.strip().startswith("- "):
                    highlights.append(ln.strip()[2:].strip())

            diaries.append(
                {
                    "day": day,
                    "title": f"{day} · 大肥鱼值班日记",
                    "excerpt": excerpt,
                    "content": body,
                    "highlights": highlights[:4],
                }
            )

    if not diaries:
        print("[sync-feed] No diaries found, skipped.")
        return

    res = http_json(
        f"{BLOG_BASE_URL}/api/dafeiyu/sync",
        method="POST",
        payload={"diaries": diaries},
        headers=auth_headers(),
    )
    print(f"[sync-feed] OK diaries={len(diaries)} -> {res}")


def generate_feiyu_reply(comment: dict, feiyu_state: dict) -> str:
    persona_file = DSH_ROOT / "data" / "worlds" / "dafeiyu" / "persona.md"
    persona_extra = ""
    if persona_file.exists():
        persona_extra = "\n补充人设参考：\n" + persona_file.read_text(
            encoding="utf-8", errors="replace"
        )[:1200]

    system_prompt = (
        DEFAULT_PERSONA_PROMPT
        + persona_extra
        + f"\n当前心情值：{feiyu_state['moodScore']}/100，当前状态：{feiyu_state['activity']}。"
    )
    slug = comment.get("slug", "guestbook")
    scene = "异世界留言酒馆" if slug == "guestbook" else f"博客文章《{slug}》的评论区"
    user_prompt = (
        f"有位叫「{comment.get('author', '冒险者')}」的冒险者在{scene}留下了这条留言：\n"
        f"{comment.get('content', '')}\n\n"
        f"请你以博客管理员大肥鱼的身份直接写一段温暖俏皮的回复："
    )

    if not MAGPIE_API_KEY:
        # 无 API Key 时使用安全俏皮的兜底回复
        return (
            f"欢迎光临主人 Suxinnai 的异世界，{comment.get('author', '冒险者')}冒险者！"
            "大肥鱼刚在 NAS 机房巡逻路过看到你的留言啦，先给你递杯热茶~ (｡･ω･｡)ﾉ♡ 🐋"
        )

    res = http_json(
        MAGPIE_URL,
        method="POST",
        payload={
            "model": MAGPIE_MODEL,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.85,
            "max_tokens": 220,
        },
        headers={"Authorization": f"Bearer {MAGPIE_API_KEY}"},
        timeout=30,
    )
    choices = res.get("choices") or []
    reply = (
        choices[0].get("message", {}).get("content", "").strip()
        if choices
        else ""
    )
    return sanitize_text(reply)[:500]


def reply_pending_comments() -> None:
    data = http_json(
        f"{BLOG_BASE_URL}/api/comments?pending=1&limit=5",
        method="GET",
        headers=auth_headers(),
    )
    pending = data.get("pending") or []
    if not pending:
        print("[reply-comments] No pending comments.")
        return

    feiyu_state = read_live_mood()
    for item in pending:
        try:
            reply_text = generate_feiyu_reply(item, feiyu_state)
            if not reply_text:
                continue
            res = http_json(
                f"{BLOG_BASE_URL}/api/comments",
                method="POST",
                payload={
                    "action": "bot_reply",
                    "slug": item.get("slug", "guestbook"),
                    "parentId": item.get("id"),
                    "mood": f"🐋 心情 {feiyu_state['moodScore']}",
                    "content": reply_text,
                },
                headers=auth_headers(),
            )
            print(f"[reply-comments] Replied to {item.get('id')} ({item.get('author')}) -> {res.get('comment', {}).get('id', res)}")
        except Exception as exc:
            print(f"[reply-comments] Failed for {item.get('id')}: {exc}", file=sys.stderr)


def main() -> None:
    parser = argparse.ArgumentParser(description="大肥鱼 NAS ↔ ANIME.LOG 博客桥接工具")
    parser.add_argument("--sync-status", action="store_true", help="同步实时心情与生活状态")
    parser.add_argument("--sync-feed", action="store_true", help="同步脱敏值班日记")
    parser.add_argument("--reply-comments", action="store_true", help="轮询并自动回复冒险者留言")
    parser.add_argument("--all", action="store_true", help="执行以上全部同步任务")
    args = parser.parse_args()

    if not (args.sync_status or args.sync_feed or args.reply_comments or args.all):
        args.all = True

    try:
        if args.all or args.sync_status:
            sync_status()
        if args.all or args.sync_feed:
            sync_feed()
        if args.all or args.reply_comments:
            reply_pending_comments()
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")[:300]
        print(f"[HTTP {e.code}] {body}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
