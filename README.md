# 小蓝纸 Bluaha · Agent Skill

给游戏创作者的每日情报：近期活动和新品节截止、发行扶持、全网热榜、爆款复盘与厂商档案。装上这个 Skill，你的 Agent（Claude Code、Codex、Cursor 等）就能替你查活动、建作品档案、打开填好的投递台。

网站：<https://bluaha.agentgamelab.com>

## 安装

```
npx skills add AgentGameLab/bluaha-skill
```

需要 Node 18+。安装器会问装到哪个 Agent；想一次装全部加 `--all`。

装好后直接对 Agent 说，例如：

- 用小蓝纸查下个月适合有 Demo 的独立游戏报名的活动
- 用小蓝纸读一下这个项目的 README，帮我建作品档案并打开投递台
- 用小蓝纸看看 Balatro 是怎么做起来的

## 里面有什么

- `skills/bluaha/SKILL.md`：告诉 Agent 什么时候用、数据在哪、怎么用
- `skills/bluaha/scripts/gamedaily.mjs`：零依赖命令行，`node gamedaily.mjs help` 看全部命令
- `skills/bluaha/scripts/smart.js`、`strings.js`：站上投递台的作答逻辑和文本，建档、开投递台、生成报名表时命令行只读这两个本地文件，不会从网络下载代码来执行

数据全部来自网站公开的静态 JSON，Skill 不需要账号或密钥。

## 边界

- 不替你点提交，不替你注册账号，不索要或保存任何平台密码。
- 作品档案只存在你本机和浏览器里；打开投递台时档案装在链接 `#` 片段里，不经过服务器。
- 补充纠错要先经你同意才提交，人工审核后才上站。

本仓内容由小蓝纸主仓同步发布，问题和建议欢迎提 issue。代码与说明按 [MIT](LICENSE) 许可发布；站上数据的版权和出处以各条目标注为准。

---

## English

Bluaha is a daily intel feed for game creators: upcoming event and showcase deadlines, publisher support programs, platform charts, breakout-hit case studies and publisher profiles. Install the skill and your agent can look things up, build your game's submission profile, and open a pre-filled submission desk for you to review.

```
npx skills add AgentGameLab/bluaha-skill
```

Requires Node 18+. All data comes from the site's public static JSON; no account or API key needed. The agent never submits on your behalf, never registers accounts, and never asks for platform passwords.

The skill and CLI are released under the [MIT License](LICENSE); site data keeps the attribution noted on each entry.
