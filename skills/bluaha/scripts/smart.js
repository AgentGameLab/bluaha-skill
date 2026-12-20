/* 一键投递的智能层：站点（window.MENG_SMART）与 CLI（取同一文件在 vm 里跑）共用，单一源。
 * ① parseText：贴商店页链接或任意介绍文字（新闻稿、旧报名邮件、导出的申报草稿）→ 档案字段
 * ② answer：按每张报名表自己的选项词汇作答（「3 人」→ 选项「3」，「PC (Windows / macOS)」→ 勾 PC 和 Mac）
 * ③ 确认、同意、付费、捐款、折扣承诺、法律声明这类题永不代答，留给本人
 * 纯函数、无网络、无依赖；档案键与 strings.js KIT.fields 一致。 */
(function (root) {
  'use strict';
  const KEYS = ['title_en', 'title_zh', 'logline', 'genre', 'engine', 'team', 'studio', 'email', 'store', 'trailer', 'build', 'shots', 'press', 'contact', 'release', 'platforms', 'website', 'socials'];
  const s = v => String(v == null ? '' : v).trim();
  const low = v => s(v).toLowerCase();

  /* ---------- 链接分类 ---------- */
  const URL_RE = /https?:\/\/[^\s<>"'，。；、）)\]】]+/gi;
  const STORE = /(store\.steampowered\.com\/app\/\d+|(www\.)?taptap\.(cn|io)\/app\/\d+|^https?:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9_-]+|play\.google\.com\/store\/apps|apps\.apple\.com\/|store\.epicgames\.com\/|gog\.com\/(en\/)?game\/|store\.playstation\.com\/|xbox\.com\/.*\/games\/store\/|nintendo\.com\/.*\/store\/)/i;
  const TRAILER = /(youtube\.com\/(watch|embed|shorts)|youtu\.be\/|bilibili\.com\/video\/|b23\.tv\/|vimeo\.com\/\d|\.mp4(\?|$)|douyin\.com\/video\/)/i;
  const BUILD = /(drive\.google\.com|pan\.baidu\.com|dropbox\.com|mega\.nz|123pan|123684|lanzou|alipan\.com|aliyundrive\.com|pan\.quark\.cn|weiyun\.com|1drv\.ms|onedrive\.live|wetransfer\.com|we\.tl\/)/i;
  const PRESS = /(press-?kit|press_kit|dopresskit|impress\.games|presskit\.html)/i;
  const SHOTS = /(imgur\.com\/(a|gallery)\/|screenshot|截图)/i;
  const SOCIAL = /((^|\/\/)(www\.)?(x|twitter)\.com\/|discord\.(gg|com\/invite)\/|weibo\.com\/|bsky\.app\/|reddit\.com\/r\/|tiktok\.com\/@|douyin\.com\/user\/|xiaohongshu\.com\/user|instagram\.com\/|facebook\.com\/|youtube\.com\/(@|channel\/|c\/)|space\.bilibili\.com\/|t\.me\/|threads\.net\/)/i;
  function classify(u) {
    const x = u.replace(/[.,;:!?]+$/, '');
    if (PRESS.test(x)) return ['press', x];
    if (STORE.test(x)) return ['store', x];
    if (TRAILER.test(x)) return ['trailer', x];
    if (SOCIAL.test(x)) return ['socials', x];
    if (SHOTS.test(x)) return ['shots', x];
    if (BUILD.test(x)) return ['build', x];
    return ['website', x];
  }
  const steamId = u => (s(u).match(/store\.steampowered\.com\/app\/(\d+)/i) || [])[1] || '';
  const decodeSlug = slug => { try { return decodeURIComponent(slug); } catch (_) { return null; } };

  /* ---------- 日期 ---------- */
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const pad = n => String(n).padStart(2, '0');
  function isoDate(t) {
    const x = s(t); let m;
    if ((m = x.match(/(20\d\d)[-/.年]\s*(\d{1,2})[-/.月]\s*(\d{1,2})日?/))) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    if ((m = x.match(/\b([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(20\d\d)\b/)) && MON[m[1].toLowerCase()]) return `${m[3]}-${pad(MON[m[1].toLowerCase()])}-${pad(m[2])}`;
    if ((m = x.match(/\b(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(20\d\d)\b/)) && MON[m[2].toLowerCase()]) return `${m[3]}-${pad(MON[m[2].toLowerCase()])}-${pad(m[1])}`;
    return '';
  }

  /* ---------- 平台 ---------- */
  const PLAT = [['pc', /\b(pc|windows|win|steam)\b|电脑|端游/i, 'PC'], ['mac', /\bmac(os)?\b/i, 'macOS'], ['linux', /\blinux|steam ?deck\b/i, 'Linux'], ['switch', /switch|nintendo|任天堂/i, 'Switch'], ['ps', /playstation|\bps[345]\b/i, 'PlayStation'], ['xbox', /xbox/i, 'Xbox'], ['ios', /\bios\b|iphone|ipad|app ?store/i, 'iOS'], ['android', /android|安卓|google play/i, 'Android'], ['vr', /\bvr\b|oculus|quest|meta quest/i, 'VR'], ['web', /\bweb\b|browser|h5|网页/i, 'Web'], ['mini', /小游戏|mini ?game|微信|抖音/i, '小游戏']];
  function platSet(t) {
    const x = s(t), out = new Set();
    PLAT.forEach(([k, re]) => { if (re.test(x)) out.add(k); });
    if (/手机|mobile/i.test(x) && !out.has('ios') && !out.has('android')) { out.add('ios'); out.add('android'); }
    return out;
  }
  const platText = set => PLAT.filter(([k]) => set.has(k)).map(p => p[2]).join(' / ');

  /* ---------- 文字解析 ---------- */
  // 标签别名：按顺序匹配，具体的在前（「联系邮箱」先于「联系人」）
  const LABELS = [
    ['title_zh', /中文名|title ?zh|chinese (title|name)/i], ['email', /e-?mail|邮箱|邮件/i], ['contact', /contact name|联系人|your name|姓名/i],
    ['store', /store|商店|steam ?page|steam 页/i], ['trailer', /trailer|预告/i], ['build', /playable|build|demo|试玩/i], ['shots', /screenshot|截图/i], ['press', /press|媒体资料/i],
    ['release', /release|发售|上线(时间|日期)|launch date/i], ['platforms', /platform|平台/i], ['website', /website|官网|homepage/i], ['socials', /social|社媒|twitter|discord|微博/i],
    ['engine', /engine|引擎/i], ['team', /team size|团队(人数|规模)|人数|headcount/i], ['studio', /studio|developer|工作室|开发者|开发团队|团队名|company/i],
    ['genre', /genre|tags?|类型|题材|标签|玩法/i], ['logline', /logline|tagline|pitch|一句话|简介|hook|钩子|short description|description/i], ['title_en', /title|game name|游戏名|英文名|作品名|name/i],
  ];
  const ENGINES = [['Unity', /\bunity\b/i], ['Unreal Engine', /\bunreal|\bue[45]\b/i], ['Godot', /\bgodot\b/i], ['GameMaker', /game ?maker/i], ['Cocos', /\bcocos/i], ['RPG Maker', /rpg ?maker/i], ['Defold', /\bdefold\b/i], ['Bevy', /\bbevy\b/i], ['Construct', /\bconstruct ?[23]?\b/i], ['Love2D', /\blove2d\b/i], ['自研引擎', /自研引擎|in-house engine|custom engine/i]];
  function teamN(t) {
    const x = s(t); let m;
    if (/\bsolo\b|one-?man|独立开发者?一人|一人(开发|团队)|单人开发/i.test(x)) return 1;
    if ((m = x.match(/(\d{1,3})\s*(人|名|位|person|people|members?|devs?|developers?)/i))) return +m[1];
    if ((m = x.match(/team (?:of|size:?)\s*(\d{1,3})/i))) return +m[1];
    if (/^\d{1,3}$/.test(x)) return +x;
    return 0;
  }

  function parseText(text) {
    const raw = s(text), fields = {}, src = {};
    const put = (k, v, how) => { v = s(v); if (!v || /^_+$/.test(v) || fields[k]) return; fields[k] = v; src[k] = how; };
    if (!raw) return { fields, src };
    // 1) 「标签: 值」行（含本站导出的申报草稿「Game title / 游戏名: X (中文)」）
    raw.split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*[-*•]?\s*([^:：\n]{1,40}?)\s*[:：]\s*(.+)$/); if (!m || /https?$/i.test(m[1])) return;
      const label = m[1], val = m[2].trim(), hit = LABELS.find(([, re]) => re.test(label)); if (!hit) return;
      let k = hit[0];
      if (k === 'title_en') { const p = val.match(/^(.*?)\s*[（(]([^)）]*\p{Script=Han}[^)）]*)[)）]\s*$/u); if (p) { put('title_en', p[1], 'label'); put('title_zh', p[2], 'label'); return; } if (/\p{Script=Han}/u.test(val) && !/[A-Za-z]{3}/.test(val)) k = 'title_zh'; }
      if (k === 'release') { const d = isoDate(val); if (d) put('release', d, 'label'); return; }
      if (k === 'team') { const n = teamN(val); if (n) put('team', String(n), 'label'); return; }
      if (k === 'email') { const e = val.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/); if (e) put('email', e[0], 'label'); return; }
      if (k === 'platforms') { const p = platSet(val); put('platforms', p.size ? platText(p) : val, 'label'); return; }
      if (['store', 'trailer', 'build', 'shots', 'press', 'website'].includes(k)) { const u = val.match(URL_RE); if (u) put(k, u[0].replace(/[.,;:!?]+$/, ''), 'label'); return; }
      if (k === 'socials') { const u = val.match(URL_RE); put('socials', u ? u.join(' / ') : val, 'label'); return; }
      put(k, val, 'label');
    });
    // 2) 散落的链接按域名归类；社媒可多条
    const urls = [...new Set(raw.match(URL_RE) || [])], soc = [];
    urls.forEach(u => { const [k, v] = classify(u); if (Object.values(fields).some(x => x.includes(v))) return; if (k === 'socials') soc.push(v); else put(k, v, 'link'); });
    if (soc.length) put('socials', soc.join(' / '), 'link');
    if (fields.store) {
      const steam = fields.store.match(/^https?:\/\/store\.steampowered\.com\/app\/(\d+)\/([^/?#]+)/i);
      const itch = fields.store.match(/^https?:\/\/[a-z0-9-]+\.itch\.io\/([a-z0-9_-]+)/i);
      const slug = steam ? decodeSlug(steam[2]) : (itch?.[1] || '');
      if (steam && slug === null) fields.store = `https://store.steampowered.com/app/${steam[1]}/`;
      else if (slug) put('title_en', slug.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b[a-z]/g, c => c.toUpperCase()), 'link');
    }
    // 3) 正文里的邮箱、日期、引擎、人数、平台
    const em = raw.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/); if (em) put('email', em[0], 'text');
    const d = isoDate(raw.replace(URL_RE, ' ')); if (d) put('release', d, 'text');
    const eg = ENGINES.find(([, re]) => re.test(raw)); if (eg) put('engine', eg[0], 'text');
    const n = teamN(raw.replace(URL_RE, ' ')); if (n) put('team', String(n), 'text');
    const ps = platSet(raw.replace(URL_RE, ' ')); if (fields.store && /steampowered/i.test(fields.store)) ps.add('pc');
    if (ps.size) put('platforms', platText(ps), 'text');
    return { fields, src };
  }

  /* ---------- Agent 建档：粘回 gamedaily.profile/1 JSON（允许带 ``` 围栏或前后说明） ----------
   * 不是档案 → null（交给 parseText）；像档案但解析失败或 schema 不符 → { ok: false } */
  const PROFILE = 'gamedaily.profile/1';
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  function cleanKitProfile(raw) {
    if (!record(raw)) return null;
    return Object.fromEntries(KEYS.filter(k => typeof raw[k] === 'string').map(k => [k, raw[k]]));
  }
  const applicationStates = ['', 'open', 'sent', 'short', 'won', 'lost'];
  const canMarkSent = state => !['short', 'won', 'lost'].includes(state);
  function readProfile(o) {
    const fields = o?.schema === PROFILE ? cleanKitProfile(o.profile) : null;
    if (!fields) return { ok: false };
    const applications = o.applications;
    if (applications !== undefined && (!record(applications) ||
      Object.entries(applications).some(([id, state]) => !id || id in Object.prototype || !applicationStates.includes(state)))) {
      return { ok: false };
    }
    return { ok: true, fields, applications };
  }
  function parseProfile(text) {
    const raw = s(text), i = raw.indexOf('{'), j = raw.lastIndexOf('}');
    if (!/gamedaily\.profile\//.test(raw) || i < 0) return null;
    let o; try { o = JSON.parse(raw.slice(i, j + 1)); } catch (e) { return { ok: false }; }
    const r = readProfile(o);
    if (!r.ok) return r;
    const fields = {};
    Object.entries(r.fields).forEach(([k, x]) => { const v = x.trim(); if (v) fields[k] = k === 'release' ? isoDate(v) || v : v; });
    return { ok: true, fields };
  }
  // 给 Agent 的字段清单与空模板：站点「让 Agent 建档」与 CLI profile 共用；labels 取 strings.js KIT.fields
  function profileSpec(labels) {
    const lab = Object.fromEntries(labels || []);
    return { lines: KEYS.map(k => `- ${k}: ${lab[k] || k}`).join('\n'), template: { schema: PROFILE, profile: Object.fromEntries(KEYS.map(k => [k, ''])) } };
  }

  /* ---------- 阶段推断 ---------- */
  function inferStage(m, today, extra) {
    const x = extra || {}, rel = s(m.release), t = today || new Date().toISOString().slice(0, 10);
    if (x.coming_soon === false || (/^\d{4}-\d{2}-\d{2}$/.test(rel) && rel <= t)) return 'live';
    if (s(m.build) || x.has_demo) return 'demo';
    if (/^\d{4}-\d{2}-\d{2}$/.test(rel) || s(m.store) || s(m.trailer)) return 'idea';
    return null;
  }

  /* ---------- 按报名表作答 ---------- */
  // 这类题由本人决定：同意条款、确认属实、付费捐款、折扣与独家承诺、身份认定
  const DECISION = /agree|consent|confirm|understand|acknowledge|certif|gdpr|terms|legal|exclusive|discount|donat|payment|credit card|coupon|pay\b|ticket|price|同意|确认|属实|条款|付费|付款|捐|折扣|独家|women|gender|marginali|pronoun|founder|french/i;
  // 只有一个选项的单选＝表态确认（「Yes」「I understand…」），一样留给本人
  const isDecision = f => DECISION.test(f.label) || (f.options || []).length === 1 || f.type === 'checkbox' || f.type === 'file';
  const pick = (opts, test) => (opts || []).find(test);

  function ctxOf(m, filter, opts) {
    const o = opts || {}, today = o.today || new Date().toISOString().slice(0, 10);
    const team = teamN(m.team), plat = platSet(m.platforms), store = s(m.store);
    if (/steampowered/i.test(store)) plat.add('pc');
    const stage = (filter && filter.stage && filter.stage !== 'all') ? filter.stage : inferStage(m, today, o.extra);
    return { m, f: filter || {}, today, team, plat, store, stage, aiText: o.aiText || '', aiTier: (filter && filter.ai) || '' };
  }
  const dist = c => { const out = []; if (/steampowered/i.test(c.store) || c.plat.has('pc')) out.push('steam'); if (/epicgames/i.test(c.store)) out.push('epic'); if (/gog\.com/i.test(c.store)) out.push('gog'); if (c.plat.has('ps')) out.push('playstation'); if (c.plat.has('xbox')) out.push('xbox'); if (c.plat.has('switch')) out.push('switch|nintendo'); if (c.plat.has('ios')) out.push('ios|app store'); if (c.plat.has('android')) out.push('android|google play'); if (/itch\.io/i.test(c.store)) out.push('itch'); return out; };
  // 文本值：报名表字段名 → 档案
  function textVal(k, c) {
    const m = c.m, v = x => s(m[x]);
    switch (k) {
      case 'title': return v('title_zh') || v('title_en');
      case 'title_en': return v('title_en') || v('title_zh');
      case 'tagline': case 'description': return v('logline');
      case 'genre_tags': return v('genre');
      case 'engine': return v('engine');
      case 'team_size': return c.team ? String(c.team) : v('team');
      case 'team_name': return v('studio');
      case 'contact_email': return v('email');
      case 'store_url': return v('store');
      case 'trailer_url': return v('trailer');
      case 'build_url': return v('build');
      case 'screenshots': return v('shots');
      case 'press_kit_url': return v('press');
      case 'contact_name': return v('contact');
      case 'release_date': return v('release');
      case 'platforms': return c.plat.size ? platText(c.plat) : v('platforms');
      case 'website': return v('website') || v('store');
      case 'socials': return v('socials');
      case 'ai_disclosure': return c.aiText;
      case 'steam_appid': return steamId(c.store);
      case 'stage': return ({ live: '已上线', demo: '有可玩 Demo，未上线', idea: '开发中，未上线' })[c.stage] || '';
      default: return '';
    }
  }
  // 选项值：返回要选中的选项数组（空＝不代答）
  function optVal(k, f, c) {
    const O = f.options || [], L = o => low(o);
    if (!O.length) return [];
    if (k === 'team_size') {
      if (!c.team) return [];
      const ex = pick(O, o => s(o) === String(c.team)); if (ex) return [ex];
      const nums = O.map(o => +((o.match(/\d+/) || [])[0])).filter(n => n); const mx = Math.max(...nums);
      const more = pick(O, o => /more|以上|\+|over/i.test(o)); return c.team > mx && more ? [more] : [];
    }
    if (k === 'platforms' || k === 'distribution') {
      const want = k === 'platforms' ? [...c.plat].map(p => (PLAT.find(x => x[0] === p) || [])[1]).filter(Boolean) : dist(c).map(x => new RegExp(x, 'i'));
      const hit = O.filter(o => want.some(re => re.test(o)) || (k === 'platforms' && /手机/.test(o) && (c.plat.has('ios') || c.plat.has('android'))));
      return [...new Set(hit)];
    }
    if (k === 'applicant_kind') { if (!c.team) return []; const o = c.team === 1 ? pick(O, x => /solo|individual|个人|独立开发者/i.test(x)) : pick(O, x => /studio|team|工作室|团队/i.test(x)); return o ? [o] : []; }
    if (k === 'device_class') { const mob = (c.plat.has('ios') || c.plat.has('android')) && !['pc', 'mac', 'linux', 'switch', 'ps', 'xbox'].some(p => c.plat.has(p)); const o = mob ? pick(O, x => /mobile|手机/i.test(x)) : pick(O, x => /pc|console|主机/i.test(x)); return c.plat.size && o ? [o] : []; }
    if (k === 'ai_disclosure') {
      const t = c.aiTier, none = pick(O, x => /^no\b|^否|not used|none|没有/i.test(x)), yes = pick(O, x => /^yes\b|^是/i.test(x));
      if (!t) return none ? [none] : [];
      if (f.type === 'multi') { const hit = O.filter(o => t === 'code' ? /coding|code|代码/i.test(o) : /assets in the game|artwork|美术|音频/i.test(o)); return hit; }
      return yes ? [yes] : [];
    }
    if (k === 'stage') {
      const rel = s(c.m.release), y = +rel.slice(0, 4), mo = +rel.slice(5, 7), released = c.stage === 'live';
      if (!c.stage) return [];
      if (O.length === 2 && O.includes('是') && O.includes('否')) return [released ? '是' : '否'];
      const cand = O.filter(o => !DECISION.test(o));
      if (cand.some(o => /20\d\d/.test(o))) { // 带年份的选项：按发售年月对
        if (!y) return [];
        const o = pick(cand, x => { const yy = +(x.match(/20\d\d/) || [])[0], already = /already|released before|已/i.test(x) && !/will/i.test(x); if (already !== released) return false; if (/before/i.test(x)) return y < yy; if (/after/i.test(x)) return y > yy; if (yy !== y) return false; if (/early/i.test(x)) return mo <= 6; if (/late/i.test(x)) return mo > 6; return true; });
        return o ? [o] : [];
      }
      const o = released ? pick(cand, x => /released|已上线|上线/i.test(x) && !/upcoming|coming|will|未/i.test(x))
        : c.stage === 'demo' ? pick(cand, x => /with demo|demo/i.test(x) && !/without/i.test(x)) || pick(cand, x => /upcoming|coming soon|未上线/i.test(x) && !/without/i.test(x))
          : pick(cand, x => /without demo/i.test(x)) || pick(cand, x => /upcoming|coming soon|未上线/i.test(x) && !/with demo/i.test(x));
      return o ? [o] : [];
    }
    if (k === 'genre_tags') {
      const g = low(c.m.genre); if (!g) return [];
      const ZH = { 卡牌: /card|deck/, rpg: /rpg|role/, 模拟经营: /sim|management|tycoon|经营/, puzzle: /puzzle|解谜/, platformer: /platform/, strategy: /strategy|策略/, stealth: /stealth/ };
      return O.filter(o => { const lo = L(o); if (/^other|其他/.test(lo)) return false; const syn = Object.entries(ZH).find(([z]) => lo.includes(z)); return g.includes(lo) || lo.split(/[\s/()]+/).some(w => w.length > 3 && g.includes(w)) || (syn && syn[1].test(g)); });
    }
    const v = low(textVal(k, c)); if (!v) return [];
    const o = pick(O, x => L(x) === v) || pick(O, x => v.split(/\s*[,，、/;；]\s*/).includes(L(x)));
    return o ? [o] : [];
  }

  const SOCIAL_NETS = [['x', /twitter|\bx\b/i, /\/\/(www\.)?(x|twitter)\.com\//i], ['bsky', /bluesky|bsky/i, /bsky\.app/i], ['discord', /discord/i, /discord\./i], ['ig', /instagram/i, /instagram\.com/i], ['tiktok', /tiktok/i, /tiktok\.com/i], ['yt', /youtube/i, /youtube\.com|youtu\.be/i], ['fb', /facebook/i, /facebook\.com/i], ['reddit', /reddit/i, /reddit\.com/i], ['weibo', /微博|weibo/i, /weibo\.com/i], ['bili', /bilibili|b站/i, /bilibili\.com/i]];
  // 一格的答案：{ value | values, why }；why ∈ filled / decision / missing / manual
  function answer(f, c) {
    if (isDecision(f)) return { why: 'decision' };
    const k = f.maps_to; if (!k) return { why: 'manual' };
    if (f.type === 'select' || f.type === 'multi') { const vs = optVal(k, f, c); return vs.length ? { values: f.type === 'select' ? vs.slice(0, 1) : vs, why: 'filled' } : { why: 'missing' }; }
    let v = textVal(k, c);
    if (k === 'ai_disclosure' && /\[Please specify/i.test(v)) return { why: 'decision' };
    if (k === 'socials') { // 分平台的社媒格（Twitter / Bluesky / Discord…）只填那个平台的链接，没有就留空
      const net = SOCIAL_NETS.find(([, re]) => re.test(f.label));
      if (net) v = s(c.m.socials).split(/\s*[\/|,，、\s]\s*(?=https?:)/).map(s).find(u => net[2].test(u)) || '';
    }
    if (v && f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) v = '';
    if (v && f.type === 'url' && !/^https?:\/\//i.test(v)) v = '';
    if (v && f.type === 'email' && !/@/.test(v)) v = '';
    return v ? { value: v, why: 'filled' } : { why: 'missing' };
  }

  // 整张表：预填链接 + 逐格答案 + 覆盖度。只生成，不提交。
  function plan(ch, m, filter, opts) {
    const c = ctxOf(m || {}, filter, opts), used = new Set(), rows = [];
    let u = null; try { u = ch && ch.prefill === 'url_params' && ch.entry_url ? new URL(ch.entry_url) : null; } catch (e) { u = null; }
    (ch && ch.fields || []).forEach(f => {
      let a = answer(f, c);
      if (a.why === 'filled' && f.type !== 'multi' && used.has(f.maps_to) && !['contact_email', 'team_name', 'title', 'socials'].includes(f.maps_to)) a = { why: 'dup' };
      if (a.why === 'filled') used.add(f.maps_to);
      if (a.why === 'filled' && u && f.key) { if (a.values) a.values.forEach(v => u.searchParams.append(f.key, v)); else u.searchParams.set(f.key, a.value); }
      rows.push({ label: f.label, key: f.key, type: f.type, required: !!f.required, options: f.options || [], maps_to: f.maps_to, value: a.values ? a.values.join(' | ') : (a.value || null), why: a.why });
    });
    if (u && /google\./.test(u.host)) u.searchParams.set('usp', 'pp_url');
    const n = w => rows.filter(r => r.why === w).length;
    return { prefill_url: u ? u.href : null, fields: rows, total: rows.length, filled: n('filled'), decision: n('decision'), missing: n('missing'), manual: n('manual') + n('dup'), stage: c.stage };
  }

  const API = { KEYS, PROFILE, cleanKitProfile, readProfile, canMarkSent, parseText, parseProfile, profileSpec, classify, steamId, isoDate, platSet, platText, teamN, inferStage, isDecision, ctxOf, answer, plan };
  if (typeof module === 'object' && module.exports) module.exports = API;
  root.MENG_SMART = API;
})(typeof window !== 'undefined' ? window : globalThis);
