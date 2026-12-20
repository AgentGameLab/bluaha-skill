#!/usr/bin/env node
// 小蓝纸 Bluaha 命令行：零依赖，Node 18+。读站点静态机读源，也能提交补充/纠错。
// 用法：node gamedaily.mjs help
const BASE = (process.env.GAMEDAILY_BASE || 'https://bluaha.agentgamelab.com/').replace(/\/?$/, '/');
const argv = process.argv.slice(2);
const cmd = argv[0] || 'help';
const opt = {}; const pos = [];
for (let i = 1; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; opt[k] = v; } else pos.push(a); }
const JSON_OUT = !!opt.json;
const get = async p => { const r = await fetch(BASE + p); if (!r.ok) throw new Error(`${r.status} ${BASE + p}`); return r.json(); };
const out = (data, text) => console.log(JSON_OUT ? JSON.stringify(data, null, 1) : text());
const day = s => (s || '').slice(0, 10);
const left = iso => { const d = Math.ceil((Date.parse(iso) - Date.now()) / 864e5); return d <= 0 ? '今天' : d + ' 天'; };
const zh = n => (n && (n.zh || n.en)) || n || '';
const AI = { all: 'all', none: 'all', code: 'code', ai: 'ai', art: 'ai' };

const HELP = `小蓝纸 Bluaha CLI  数据源 ${BASE}

  due      [--track all|indie|minigame|mobile|console|film] [--stage all|idea|demo|live] [--ai all|code|ai] [--days 30]
           近期活动截止，按截止时间排序
  reach    [--zone sweet|hard|mid|redline] [--limit 15]   扶持红利（含门槛/力度估算）
  charts   [榜单 id] [--limit 10]                          热榜；不给 id 列出全部榜单
  moves    [榜单 id] [--kind new|top|up]                   今日异动：新上榜（平台标注）/ 新进前 10（本站快照推算）/ 名次跃升，
           每条带依据、对比期和原榜链接；与站上异动卡同源：两边都经 core.js chartsWithMoves 合成，读 api/charts.json 的 items[].move
  wiki     <作品 id 或名字>                                 爆款复盘与时间线；不给参数列出全部
  co       <厂商 id 或名字>                                 厂商档案
  profile  [--out my-game.gamedaily.json]
           作品档案的字段清单与空模板（schema gamedaily.profile/1）。Agent 按项目资料填好后，
           可粘回站上投递台「智能建档」框，也可直接给 apply 用；资料里没有依据的字段留空
  open     <my-game.gamedaily.json> [--print]
           用这份档案直接打开站上投递台：档案装在链接 # 片段里，只在用户浏览器读取、不经过服务器，
           打开后自动填入（不覆盖已填、可撤销）并立刻从地址栏抹掉。--print 只打印链接不开浏览器
  apply    <活动 id> --profile <my-game.gamedaily.json>
           按作品档案（站上投递台导出）生成该活动的报名字段对照表；能预填的给出已填好的报名链接。
           只生成，不提交：最后一步由本人在报名页核对并点提交
  contrib  --kind event|policy|chart|game|company|site --content "<补充内容>" --source <出处链接>
           [--id <词条 id>] [--action fix|add|new] [--field <字段>] [--credit <署名>] [--contact <联系方式>]
           提交补充或纠错，人工审核后合入站点

  通用：--json 输出原始 JSON；环境变量 GAMEDAILY_BASE 覆盖数据源地址`;

// 按表作答与站上投递台同一份逻辑：smart.js（作答）和 strings.js（AI 声明文本）随 CLI 一起分发，只读本地文件，不在 CLI 里复制映射表。
// 不从网络下载代码来执行：仓内这两个文件在仓根，公开 Skill 里与本文件同目录（tools/sync-skill-repo.mjs 一并同步）。
// node:vm 在这里只是给浏览器脚本一个 window 对象，不是安全边界，所以只加载随包分发、经过审阅的本地文件。
const NOTE = { decision: '确认 / 同意 / 付费 / 身份类，需本人选', manual: '档案没有对应字段，需本人填', dup: '同一档案字段已填在前一格，此格本人核对', missing: '档案里没填' };
async function siteCtx() {
  const [{ default: fs }, { default: path }, { fileURLToPath }, vm] = await Promise.all([import('node:fs'), import('node:path'), import('node:url'), import('node:vm')]);
  const here = path.dirname(fileURLToPath(import.meta.url)), ctx = { window: {}, URL }; vm.createContext(ctx);
  for (const f of ['strings.js', 'smart.js']) {
    const p = [path.join(here, f), path.join(here, '..', f)].find(x => fs.existsSync(x));
    if (!p) throw new Error(`缺少随 Skill 分发的 ${f}：请用 npx skills add AgentGameLab/bluaha-skill 安装完整 Skill（本命令不会从网络下载代码来执行）`);
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p });
  }
  return ctx;
}
async function applyPlan(ch, prof, filter) {
  const ctx = await siteCtx(), f ={ track: 'all', stage: 'all', ai: '', ...(filter || {}) }, p = ctx.window.MENG_SMART.plan(ch, prof, f, { aiText: ctx.window.MENG_STRINGS.KIT.ai[f.ai] || '' });
  const rows = p.fields.map(r => ({ label: r.label, key: r.key, type: r.type, required: r.required, options: r.options, maps_to: r.maps_to, value: r.value, note: r.why === 'filled' ? '' : NOTE[r.why] || '' }));
  return { channel: ch.channel, login_required: ch.login_required, entry_url: ch.entry_url, prefill_url: p.prefill_url, coverage: { total: p.total, filled: p.filled, decision: p.decision, manual: p.manual, missing: p.missing }, fields: rows, materials: ch.materials || [], fee: ch.fee, notes: ch.notes };
}

const find = (list, q) => { const s = String(q || '').toLowerCase(); return list.find(x => x.id === q) || list.find(x => [x.id, zh(x.name), x.name && x.name.en, typeof x.name === 'string' ? x.name : ''].some(v => v && String(v).toLowerCase().includes(s))); };

try {
  if (cmd === 'due') {
    const key = `${opt.track || 'all'}.${opt.stage || 'all'}.${AI[opt.ai || 'all'] || 'all'}`;
    const j = await get(`api/events.${key}.json`), days = +(opt.days || 30);
    const list = j.events.filter(e => Date.parse(e.deadline_utc) - Date.now() <= days * 864e5 && Date.parse(e.deadline_utc) > Date.now());
    out(list, () => [`截止雷达 ${key}（${days} 天内 ${list.length} 条，数据扫描 ${j.base_date}）`, ...list.map(e => `- 剩 ${left(e.deadline_utc).padEnd(5)} ${day(e.deadline)}  ${e.name}  ${e.benefits || ''}\n    ${e.apply_url || e.official_url}`)].join('\n'));
  } else if (cmd === 'reach') {
    const j = await get('api/reach.json'); let list = j.reach;
    if (opt.zone) list = list.filter(r => (r.meng_score && r.meng_score.zone) === opt.zone);
    list = list.slice(0, +(opt.limit || 15));
    out(list, () => list.map(r => `- ${zh(r.name)}  ${zh(r.summary)}\n    ${r.apply_url || r.official_url || ''}`).join('\n'));
  } else if (cmd === 'moves') {
    const j = await get('api/charts.json'), kindOf = m => m.kind === 'up' ? 'up' : m.src === 'snapshot' ? 'top' : 'new';
    const BASIS = { platform: '平台原榜标注', snapshot: '本站快照推算' }, TAG = { new: '新上榜', top: '新进前 10', up: '跃升' };
    const cs = pos[0] ? [find(j.charts, pos[0])].filter(Boolean) : j.charts;
    if (pos[0] && !cs.length) throw new Error('没有这个榜单：' + pos[0]);
    const list = cs.flatMap(c => c.items.filter(it => it.move).map(it => ({ chart: c.id, chart_name: zh(c.name), rank: it.rank, name: it.zh || it.name, kind: kindOf(it.move), delta: it.move.delta || null,
      from: it.move.kind === 'up' ? (it.move.from || it.rank + it.move.delta) : null, basis: it.move.src, seen_before: typeof it.move.seen_before === 'boolean' ? it.move.seen_before : null, first_seen: it.move.first_seen || null, streak: it.streak == null ? null : it.streak, raw: it.move.raw || null, vs: it.move.src === 'snapshot' ? c.moves_vs : null, captured_at: c.captured_at, source_url: c.source_url || null })))
      .filter(x => !opt.kind || x.kind === opt.kind);
    out({ rules: j.move_rules, moves: list }, () => [`今日异动 ${list.length} 条（上升 ≥ ${j.move_rules && j.move_rules.up_min} 名或新进前 10；本站推算只覆盖前 10，抓取失败的一期不参与对比）`,
      ...list.map(x => `- ${(TAG[x.kind] + (x.kind === 'top' && x.seen_before !== null ? (x.seen_before ? '·回榜' : '·首见') : '')).padEnd(6)} ${x.chart_name} #${x.from ? x.from + '→' : ''}${x.rank}  ${x.name}${x.basis === 'snapshot' && x.streak >= 2 ? '  连续 ' + x.streak + ' 期在前 10' : ''}
    依据：${BASIS[x.basis]}${x.raw ? '「' + x.raw + '」' : ''}${x.vs ? '，对比 ' + x.vs : ''} · 抓取 ${x.captured_at}${x.source_url ? '\n    ' + x.source_url : ''}`)].join('\n'));
  } else if (cmd === 'charts') {
    const j = await get('api/charts.json');
    if (!pos[0]) out(j.charts.map(c => ({ id: c.id, name: zh(c.name) })), () => j.charts.map(c => `- ${c.id.padEnd(28)} ${zh(c.name)}`).join('\n'));
    else { const c = find(j.charts, pos[0]); if (!c) throw new Error('没有这个榜单：' + pos[0]); const it = c.items.slice(0, +(opt.limit || 10)); out(c, () => [`${zh(c.name)}  抓取 ${c.captured_at}`, ...it.map(x => `${String(x.rank).padStart(3)}. ${x.zh || x.name}${x.note ? '  ' + x.note : ''}`)].join('\n')); }
  } else if (cmd === 'wiki' || cmd === 'co') {
    const j = await get('api/wiki.json'), list = cmd === 'wiki' ? j.games : j.companies;
    if (!pos[0]) out(list.map(x => ({ id: x.id, name: zh(x.name) })), () => list.map(x => `- ${x.id.padEnd(26)} ${zh(x.name)}`).join('\n'));
    else {
      const x = find(list, pos.join(' ')); if (!x) throw new Error('没找到：' + pos.join(' '));
      // 认领信息运行时读认领服务（与站上厂商页同源）；服务不在就按未认领输出
      const claim = cmd === 'co' ? await get('api/claim/public').then(c => (c.companies || {})[x.id] || null).catch(() => null) : null;
      const S = claim && (await siteCtx()).window.MENG_STRINGS, L = S && S.CLAIM, p = (claim && claim.profile) || {};
      const clLines = claim ? [L.cliClaimed.replace('{date}', day(claim.since)), p.intro_zh && `${L.introLabel}：${p.intro_zh}`, (p.seeking || []).length && `${L.seekingLabel}：${p.seeking.map(k => L['seek_' + k] || k).join('、')}`,
        p.coop_note_zh && `${L.coopLabel}：${p.coop_note_zh}`, p.pitch_url && `${S.CO.pitchGo}：${p.pitch_url}`, p.pitch_email && `${L.pitchEmailLabel}：${p.pitch_email}`, p.site && `${S.CO.site}：${p.site}`, p.contact_public && `${L.contactShort}：${p.contact_public}`].filter(Boolean) : [];
      out(claim ? { ...x, claim } : x, () => cmd === 'wiki'
        ? [`${zh(x.name)}  ${x.developer || ''} · 发售 ${x.released || '—'} · ${x.team_size || ''}`, zh(x.summary), '', '时间线：', ...(x.timeline || []).map(t => `- ${t.date}  [${t.kind}] ${zh(t.text)}`)].join('\n')
        : [`${zh(x.name)}`, ...['developed', 'published'].map(k => x[k] && x[k].length ? `${k === 'developed' ? '研发' : '发行'}：${x[k].join('、')}` : '').filter(Boolean), ...clLines].join('\n'));
    }
  } else if (cmd === 'profile') {
    const fs = await import('node:fs'), to = typeof opt.out === 'string' ? opt.out : '';
    if (to && fs.existsSync(to)) throw new Error('文件已存在，不覆盖：' + to);
    const w = (await siteCtx()).window, sp = w.MENG_SMART.profileSpec(w.MENG_STRINGS.KIT.fields), tpl = JSON.stringify(sp.template, null, 1);
    if (to) fs.writeFileSync(to, tpl + '\n', { encoding: 'utf8', flag: 'wx' });
    out(sp.template, () => ['作品档案字段（资料里没有依据的留空字符串，不要编；release 用 YYYY-MM-DD）：', sp.lines, '', to ? `空模板已写到 ${to}` : tpl,
      '', '填好后：粘回站上投递台「智能建档」框，或 node gamedaily.mjs apply <活动 id> --profile <文件>'].join('\n'));
  } else if (cmd === 'open') {
    if (!pos[0]) throw new Error('用法：open <my-game.gamedaily.json>（先用 profile 拿模板填好）');
    const fs = await import('node:fs'), pj = (await siteCtx()).window.MENG_SMART.parseProfile(fs.readFileSync(pos[0], 'utf8'));
    if (!pj || !pj.ok) throw new Error('档案不是有效的 gamedaily.profile/1（schema 不符、profile 不是对象或 JSON 损坏）');
    const profile = pj.fields;
    if (!Object.keys(profile).length) throw new Error('档案是空的：先按资料填几项再打开');
    const url = BASE + 'index.html#gd-profile=' + Buffer.from(JSON.stringify({ schema: 'gamedaily.profile/1', profile }), 'utf8').toString('base64url');
    if (!opt.print) {
      // Windows 经 cmd 打开链接：数据源地址可被环境变量改写，只放行不含 shell 元字符的 http(s) 地址
      if (!/^https?:\/\/[A-Za-z0-9.\-:\[\]\/_~%]+\/$/.test(BASE)) throw new Error('GAMEDAILY_BASE 不是可安全打开的 http(s) 地址，请用 --print 只打印链接：' + BASE);
      const { spawn } = await import('node:child_process');
      const [bin, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
      spawn(bin, args, { stdio: 'ignore', detached: true, windowsVerbatimArguments: process.platform === 'win32' }).on('error', () => {}).unref();
    }
    out({ url, fields: Object.keys(profile) }, () => `${opt.print ? '' : '已在浏览器打开投递台，'}档案 ${Object.keys(profile).length} 项会自动填入（不覆盖已填，可撤销），请本人核对：\n${url}`);
  } else if (cmd === 'apply') {
    if (!pos[0] || !opt.profile) throw new Error('用法：apply <活动 id> --profile <my-game.gamedaily.json>（档案在站上投递台导出）');
    const fs = await import('node:fs');
    const pf = JSON.parse(fs.readFileSync(opt.profile, 'utf8'));
    if (pf.schema !== 'gamedaily.profile/1') throw new Error('档案 schema 不是 gamedaily.profile/1');
    const j = await get('api/apply.json'), ch = j.events[pos[0]];
    if (!ch) throw new Error('这个活动还没盘点报名管线：' + pos[0] + '（可用 due 查官方报名链接）');
    const plan = { event_id: pos[0], verified_at: j.verified_at, ...(await applyPlan(ch, pf.profile || {}, pf.filter)), rule: '只生成不提交：最后一步由本人核对并点提交；不要替本人注册账号或保存平台密码' };
    out(plan, () => [`${pos[0]}  渠道 ${plan.channel}${plan.login_required ? '（要登录）' : ''}  报名入口 ${plan.entry_url || '未取到'}`,
      plan.prefill_url ? `已预填链接：${plan.prefill_url}` : '不能 URL 预填：照下表逐项填写',
      `已按档案答好 ${plan.coverage.filled}/${plan.coverage.total} 格；${plan.coverage.decision} 格确认 / 同意类留给本人`,
      '', ...plan.fields.map(f => `${f.required ? '*' : ' '} ${f.label}${f.options.length ? '  [' + f.options.join(' / ') + ']' : ''}
    → ${f.value || '（' + f.note + '）'}`),
      ...(plan.materials.length ? ['', '素材要求：', ...plan.materials.map(x => '- ' + x)] : []),
      '', plan.rule].join('\n'));
  } else if (cmd === 'contrib') {
    const body = { kind: opt.kind, target_id: opt.id || null, action: opt.action || (opt.id ? 'fix' : 'new'), field: opt.field || null, content: opt.content, source_url: opt.source || null, credit: opt.credit || null, contact: opt.contact || null, via: process.env.GAMEDAILY_VIA || 'cli' };
    if (!body.kind || !body.content) throw new Error('至少要 --kind 和 --content；词条相关的补充还要 --source 出处链接');
    const r = await fetch(BASE + 'api/contrib', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || `提交失败 ${r.status}`);
    out(j, () => `已提交，编号 ${j.id}。审核通过后会出现在站上。`);
  } else console.log(HELP);
} catch (e) { console.error('出错：' + e.message); process.exitCode = 1; }
