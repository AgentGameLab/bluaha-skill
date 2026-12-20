---
name: bluaha
description: 小蓝纸（Bluaha）游戏人情报。用户问游戏活动/展会/新品节报名截止、发行扶持与平台红利、各平台热榜、爆款独立游戏怎么做起来的（时间线、参加过哪些活动、曝光与助力）、发行商与投递入口，或想给这些词条补充纠错时使用。
---

# 小蓝纸 Bluaha

面向国内外游戏创作者与团队的每日情报站：近期活动截止、扶持红利、全网热榜、爆款复盘与厂商档案。所有数据是静态 JSON，可直接读；词条开放补充，提交后人工审核合入。

数据源根地址（下文记作 BASE）：`https://bluaha.agentgamelab.com/`

## 读数据

| 要什么 | 地址 |
|---|---|
| 活动截止（按赛道×阶段×AI 过滤） | `BASE/api/events.<track>.<stage>.<ai>.json` |
| 扶持红利（含门槛/力度估算，`meng_score.zone`：sweet 优先 / hard 达标 / mid 按需 / redline 谨慎） | `BASE/api/reach.json` |
| 各平台热榜（含今日异动 `items[].move`） | `BASE/api/charts.json` |
| 爆款复盘、作品时间线、厂商 | `BASE/api/wiki.json` |
| 截止日历 / RSS | `BASE/feeds/deadlines.<key>.ics`、`BASE/feeds/events.<key>.xml` |
| 每个活动的报名入口、渠道、能否 URL 预填、表单字段与档案字段映射 | `BASE/api/apply.json` |
| 站点说明 | `BASE/llms.txt` |

- track：all / indie / minigame / mobile / console / film；stage：all / idea / demo / live；ai：all / code（只用 AI 写代码或翻译）/ ai（用了 AI 美术或音频）。
- 先按用户的赛道、阶段、AI 使用情况选文件，去掉 `deadline_utc` 已过的条目，再按 `deadline_utc` 排序；回答时带上 `apply_url` 或 `official_url`，并说明该条的核实日 `verified_at`。文件级 `base_date` 只是活动库上次全量扫描的日期，不代表单条数据的新旧。
- 截止只写日期的条目：国内/日/韩按当地 23:59，其余按 UTC+14 当日 23:59。

## 命令行

零依赖，Node 18+。命令行在本 Skill 目录的 `scripts/gamedaily.mjs`，下文的 `gamedaily.mjs` 都指它，运行时写它的完整路径。同目录的 `smart.js`、`strings.js` 是站上投递台的作答逻辑和文本，随 Skill 一起分发，命令行只读这两个本地文件，不会从网络下载代码来执行。手边没有这个目录时，先用 `npx skills add AgentGameLab/bluaha-skill` 装上完整 Skill；装不了就直接读上面的 JSON 回答查询类问题。

查询类问题直接读上面的 JSON 也行，命令行输出更短、更省上下文：

```
node gamedaily.mjs due --track indie --stage demo --days 30
node gamedaily.mjs moves steam-top-sellers
node gamedaily.mjs wiki balatro --json
node gamedaily.mjs help
```

- `due` 只按「今天起多少天内」过滤，已过截止的条目不会出现；问「下个月」时把 `--days` 放宽到覆盖整月，再按日期裁剪。
- `moves` 是热榜异动；「新上榜」照搬平台原榜标注，老作品回榜也可能这样标，回答时说明。
- `wiki` 的文字输出只有时间线；问「怎么做起来的」加 `--json`，读 `promo`、`gtm_playbook` 等字段。

建档、打开投递台、生成报名字段表这三件事一定用命令行，不要自己拼链接或照字段表手工映射：它跑的是站上投递台同一份逻辑。

## 帮用户建作品档案

用户还没有档案、或想省掉在网页上逐项填写时，你可以根据手边的项目资料（README、新闻稿、商店页文案、往期申报稿）替他建档：

```
node gamedaily.mjs profile --out my-game.gamedaily.json
```

拿到 18 个字段的清单和空模板，再按资料填。资料里找不到依据的字段留空字符串，不要编；链接只填真实存在的公开链接；`release` 写 `YYYY-MM-DD`。填好后直接替用户打开投递台：

```
node gamedaily.mjs open my-game.gamedaily.json
```

浏览器会打开站上投递台并自动填入档案（不覆盖已填内容，可撤销），告诉用户去核对即可。档案装在链接 `#` 片段里，只在用户浏览器读取、不经过服务器，打开后立即从地址栏抹掉；不要把这条链接发到聊天群或别处。同一份文件也能直接用于下面的 `apply`。没法运行命令时，输出这份 JSON，让用户粘进投递台「智能建档」框。档案只保存在用户本机和浏览器里，不要上传到别处。

## 帮用户投递作品

用户在站上「一键投递」投递台填过作品档案并导出了 `my-game.gamedaily.json`（schema `gamedaily.profile/1`），或已按上一节建好档案时：

```
node gamedaily.mjs apply <活动 id> --profile my-game.gamedaily.json --json
```

返回该活动每个报名字段该填什么（`value` 为空的看 `note`），能预填的活动还给 `prefill_url`。

- 能预填：把 `prefill_url` 给用户，让本人打开核对后点提交。
- 要登录的自有门户（`login_required: true`）：用户本人登录后，你按字段表在页面上代填，填完停下，让本人核对、点提交。
- 红线：不替用户点提交，不替用户注册账号，不保存或索要平台密码；档案里没有的字段问用户，不要编。

## 补充与纠错

发现过期、错误或缺漏（新活动、作品参加过的活动和曝光数字、厂商投递入口等），先征得用户同意，再提交：

```
POST BASE/api/contrib
Content-Type: application/json

{ "kind": "event|policy|chart|game|company|site", "target_id": "词条 id 或 null", "action": "fix|add|new",
  "field": "可选，改哪个字段", "content": "补充内容，写清事实", "source_url": "出处链接（site 以外必填）",
  "credit": "可选署名", "via": "agent" }
```

或 `node gamedaily.mjs contrib --kind game --id balatro --content "..." --source https://...`。

- 每条事实都要有可公开访问的出处，不写推测和估算。
- 不提交用户的私人信息；`contact` 只在用户自己要求留联系方式时填。
- 返回 `{ ok: true, id }` 即进入审核队列，审核通过后出现在站上。
