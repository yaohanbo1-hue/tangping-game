const $ = id => document.getElementById(id);
const uiIcon = (key, fallback = '◇') => typeof UiArt !== 'undefined' ? UiArt.icon(key) : fallback;
const uiBuilding = (key, branch, fallback) => typeof UiArt !== 'undefined' ? UiArt.building(key, branch) : fallback;
const uiEnemy = (key, fallback) => typeof UiArt !== 'undefined' ? UiArt.enemy(key) : fallback;
// 仅用于本局消耗；局外门票、库存与结算不受管理员模式影响。
const runPrice = label => G.admin ? '免费' : label;
let hudT = 0;
function buildBuildBar() {
  const el = $('buildBar'); el.innerHTML = ''; el.dataset.adminPrices = String(!!G.admin);
  BUILD_KEYS.forEach(k => {
    const d = BUILD_DEFS[k];
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'card'; c.dataset.k = k;
    c.style.setProperty('--dc', (d.dmgType && DMG[d.dmgType].color) || d.color || '#8b8bd6');
    const dps1 = d.tower ? towerPanelDps(d.stat(1), { type: k }) : 0;
    // 紧凑卡片：图标 + 名称 + 价格一屏排下 2×8 全部建筑，属性/伤害类型移入悬停提示
    c.innerHTML = '<div class="ico">' + uiBuilding(k, null, d.icon) + '</div><div class="nm">' + d.name + '</div>' +
      '<div class="pr"><span class="g">' + runPrice(fmt(d.cost.gold) + '💰') + '</span></div>' +
      '<div class="kb">' + d.key + '</div><div class="cnt"></div>';
    // 悬停提示里补上面板 DPS —— 建造栏太窄，塞不下更多数字
    let tip = d.name + '：' + d.desc + '（建造不消耗电力）';
    if (d.tower) {
      if (dps1) tip += '\nLv1 武器参考 DPS ≈ ' + fmt1(dps1) + '/秒（未计场上伤害/攻速增益）';
    }
    c.title = tip;
    c.setAttribute('aria-label', tip);
    c.setAttribute('aria-pressed', 'false');
    c.onclick = () => selectBuild(k);
    el.appendChild(c);
  });
  if (typeof updateBuildBarOverflow === 'function') updateBuildBarOverflow();
  // 卡片是初始化之后才生成的，这里必须再跑一次宽度判定，否则永远不会进入 wide 均分模式
  if (typeof applyCompactBar === 'function') applyCompactBar();
}
function buildSkillBar() {
  const el = $('skillBar'); el.innerHTML = '';
  SKILL_KEYS.forEach(k => {
    const s = SKILL_DEFS[k];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'skill'; b.dataset.k = k;
    b.innerHTML = '<div class="sico">' + uiIcon(k, s.icon) + '</div><div class="scd"></div><div class="skey">' + s.key + '</div>';
    b.title = s.name + '：' + s.desc + '（冷却 ' + s.cd + 's）';
    b.setAttribute('aria-label', b.title);
    b.onclick = () => Cmd.skill(k);
    el.appendChild(b);
  });
}
function buildTechPanel() {
  const el = $('techList'); el.innerHTML = '';
  [1, 2, 3, 4].forEach(tier => {
    const h = document.createElement('div');
    h.className = 'tierh'; h.textContent = ['','第一层','第二层','第三层','第四层'][tier] + (tier>1 ? ' · 第'+TechProgression.unlockWave[tier]+'波开启' : '');
    el.appendChild(h);
    TECH_KEYS.filter(k => TECH_DEFS[k].tier === tier).forEach(k => {
      const d = TECH_DEFS[k];
      const r = document.createElement('div');
      r.className = 'tech'; r.dataset.k = k;
      const reqTxt = d.req ? Object.keys(d.req).map(rk => TECH_DEFS[rk].name + ' Lv' + d.req[rk]).join('、') : '';
      r.innerHTML = '<div class="tico">' + uiIcon(k, d.icon) + '</div><div class="tinfo"><div class="tn"><span>' + d.name + '</span><b class="tlv">0/' + d.max + '</b></div>' +
        '<div class="td">' + d.desc + (reqTxt ? '<br><i class="req">需要 ' + reqTxt + '</i>' : '') + '</div><div class="tbar"><i></i></div></div><button class="tbtn">0🔮</button>';
      r.querySelector('.tbtn').onclick = () => buyTech(k);
      el.appendChild(r);
    });
  });
}
// This release has just one scheduled resident. Retain the original npc3
// definition and payout only for runs that can display it (legacy roster or
// earned badge). This is a presentation filter; no achievement is awarded here.
const regularAchievements = ACHIEVEMENTS.filter(a => a.id !== 'npc3');
function visibleAchievements() {
  return G.ach?.npc3 || NPCGuardians.getRecruited().length >= 3 ? ACHIEVEMENTS : regularAchievements;
}
function buildAchPanel() {
  const el = $('achList'); el.innerHTML = '';
  const visible = visibleAchievements();
  el.dataset.count = String(visible.length);
  visible.forEach(a => {
    const d = document.createElement('div');
    d.className = 'ach'; d.dataset.k = a.id;
    d.innerHTML = '<div class="aico">' + uiIcon(G.ach[a.id] ? 'trophy' : 'lock', G.ach[a.id] ? '🏆' : '🔒') + '</div>' +
      '<div class="ainfo"><div class="an">' + a.name + '</div><div class="ad">' + a.desc + '</div></div>' +
      '<div class="arw">' + (a.reward.soul ? a.reward.soul + '🔮' : '') + (a.reward.gold ? a.reward.gold + '💰' : '') + '</div>';
    el.appendChild(d);
  });
}
function selectBuild(k) {
  // 费用不足：不选中，抖动 + 错误音 + 提示（判定与 tryBuild/灰显一致：建造只比金币）
  if (selectedBuildKey !== k && !G.admin && G.gold < BUILD_DEFS[k].cost.gold) {
    SFX.err();
    setTip('资源不足：' + BUILD_DEFS[k].name + ' 需要 ' + fmt(BUILD_DEFS[k].cost.gold) + '💰', 3);
    const card = $('buildBar').querySelector('.card[data-k="' + k + '"]');
    if (card) { card.classList.remove('deny'); void card.offsetWidth; card.classList.add('deny'); }
    return;
  }
  selectedBuildKey = (selectedBuildKey === k) ? null : k;
  selected = null;
  syncCards();
  if (selectedBuildKey) {
    setTip('已选择「' + BUILD_DEFS[k].name + '」，点击房间空位放置。再点一次或按 ESC 取消。', 5);
    if (typeof scrollBuildKeyIntoView === 'function') scrollBuildKeyIntoView(k);
  }
}
function syncCards() {
  $('buildBar').querySelectorAll('.card').forEach(c => {
    const active = c.dataset.k === selectedBuildKey;
    c.classList.toggle('sel', active);
    c.setAttribute('aria-pressed', String(active));
  });
}
function techLocked(k) {
  const d = TECH_DEFS[k];
  if(G.tech[k]>=TechProgression.levelCap(d,G.wave,G.admin)) return true;
  if (!d.req) return false;
  return Object.keys(d.req).some(rk => G.tech[rk] < d.req[rk]);
}
function buyTech(k) {
  const d = TECH_DEFS[k], lv = G.tech[k];
  if (lv >= d.max) return;
  if (techLocked(k)) { SFX.err(); setTip('需要前置科技或更高波次：本波可升至 Lv.'+TechProgression.levelCap(d,G.wave,G.admin)); return; }
  const c = d.cost(lv);
  if (!G.admin && G.souls < c) { SFX.err(); setTip('灵魂不足，需要 ' + c + '🔮'); return; }
  if (!G.admin) { G.souls -= c; G.waveSpentSouls += c; }
  G.tech[k]++;
  SFX.up();
  G.buildings.forEach(b => {
    b.__sf = -1;
    const nh = buildingMaxHp(b.def, b.level, b.branch);
    b.hp += nh - b.maxHp; b.maxHp = nh;
  });
  G.doors.forEach(d2 => {
    const nh = doorMaxHp(d2.lv);
    d2.hp += nh - d2.maxHp; d2.maxHp = nh;
  });
  if (k === 'fortress') {
    const nh = bedMaxHp(G.bed.lv);
    G.bed.hp += nh - G.bed.maxHp; G.bed.maxHp = nh;
  }
  setTip(d.name + ' 提升至 Lv.' + G.tech[k], 3);
}
// HUD 数值脉冲：缓存上一帧数值，仅在「金币突增 / 灵魂增加 / 床·门掉血」时短暂切 class
// （金币按阈值判定突增，避免自然产出导致 8Hz 常闪；class 0.65s 后自动移除，不在每帧写 DOM）
let _hudPrev = null;
const _hudFlashT = {};
function _hudFlash(id, cls) {
  const b = $(id); if (!b) return;
  const el = b.parentElement; if (!el || !el.classList || el.classList.contains(cls)) return;
  el.classList.remove('flash-gold', 'flash-red', 'flash-soul');
  void el.offsetWidth; // 强制 reflow 让动画可重新触发
  el.classList.add(cls);
  clearTimeout(_hudFlashT[id]);
  _hudFlashT[id] = setTimeout(() => el.classList.remove(cls), 650);
}
function _hudPulseCheck(income) {
  const doorHp = G.doors.reduce((s, d) => s + d.hp, 0);
  const cur = { gold: G.gold, souls: G.souls, bedHp: G.bed.hp, doorHp: doorHp };
  if (_hudPrev) {
    const surge = Math.max(50, income * 0.5);
    if (cur.gold - _hudPrev.gold >= surge) _hudFlash('hudGold', 'flash-gold');
    if (cur.souls > _hudPrev.souls) _hudFlash('hudSouls', 'flash-soul');
    if (cur.bedHp < _hudPrev.bedHp - 0.5) _hudFlash('hudBed', 'flash-red');
    if (cur.doorHp < _hudPrev.doorHp - 0.5) _hudFlash('hudDoor', 'flash-red');
  }
  _hudPrev = cur;
}
// Compare live DOM values, not game-state snapshots: rebuilding a panel or
// switching a trial must still paint its first frame and accessibility labels.
function hudField(el, key, value) { if (el[key] !== value) el[key] = value; }
function hudText(el, value) { hudField(el, 'textContent', String(value)); }
function updateHUD(dt) {
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.08;
  updateDetail();
  hudText($('hudWave'), G.wave);
  hudText($('hudGold'), G.admin ? '∞' : fmt(G.gold));
  const replay = G.resumeWave && G.state === 'build', income = totalGoldRate();
  hudText($('hudRate'), replay ? '+0/s' : '+' + fmt1(income) + '/s');
  const net = powerNet();
  hudText($('hudPower'), G.admin ? '∞' : fmt(G.power));
  hudText($('hudNet'), replay ? '+0/s' : (net > 0 ? '+' + fmt(net) + '/s' : '无发电机'));
  hudField($('hudNet'), 'className', 'net ' + (net > 0 ? 'ok' : 'bad'));
  hudField($('hudPower'), 'title', replay ? '重开备战仅供布阵，开战后恢复产出' : net > 0
    ? '电量由发电机持续产出；局内摇奖也可一次性补充，只用于 Lv8 以上升级'
    : '当前没有发电机，电量不会自动增长；局内摇奖可一次性补充电力');
  hudText($('hudSouls'), G.admin ? '∞' : fmt(G.souls));
  const doorPct = Math.round(G.doors.reduce((s, d) => s + d.hp / d.maxHp, 0) / 3 * 100);
  const broken = G.doors.filter(d => d.broken).length;
  hudText($('hudDoor'), doorPct + '%');
  $('hudDoor').style.color = broken ? '#f87171' : doorPct < 40 ? '#fbbf24' : '#e6e2ff';
  hudText($('hudBroken'), broken ? '破' + broken : '');
  hudText($('hudBed'), Math.ceil(G.bed.hp));
  hudText($('hudGrow'), G.grow + '/25');
  hudText($('hudEnemies'), G.enemies.length + (G.spawnQueue.length + G.bossQueue.length));
  hudText($('hudTimer'), G.state === 'build' ? Math.ceil(G.prepTimer) + 's' : '作战中');
  hudField($('hudTimer'), 'className', G.state === 'build' ? 'prep' : 'fight');
  updateWavePreview();
  const chEl = $('hudChallenge');
  if (chEl) {
    const c = G.challenge;
    // def 判空：def 含函数无法序列化，重链失败/脏数据时不能整个 updateHUD 抛错
    if (c && c.def && G.state === 'wave') {
      const cdef = c.def;
      const v = cdef.track === 'time' ? (G.waveTime || 0) : (G.track && G.track[cdef.track]) || 0;
      const tv = c.target;
      const shown = cdef.track === 'time' ? v.toFixed(0) + 's/' + tv + 's' : Math.floor(v) + '/' + Math.round(tv);
      const pass = cdef.cmp === 'le' ? v <= tv : v >= tv;
      // 数值没变就别每 80ms 重建一次 innerHTML（签名缓存，同 updateQuestHUD）
      const chSig = c.id + '|' + shown + '|' + pass;
      if (chSig !== _challengeHudSig) {
        _challengeHudSig = chSig;
        chEl.style.display = '';
        chEl.innerHTML = '<span class="chi">' + cdef.icon + '</span><b>' + cdef.name + '</b><span class="chp ' +
          (pass ? 'ok' : 'no') + '">' + shown + '</span>';
        chEl.title = (typeof cdef.desc === 'function') ? cdef.desc(G.wave) : '';
      }
    } else {
      if (_challengeHudSig !== '') { _challengeHudSig = ''; chEl.innerHTML = ''; }
      chEl.style.display = 'none';
    }
  }
  updateQuestHUD();   // 委托进度随 HUD 一起刷新（内部有签名缓存，不会每帧写 DOM）
  updateBossBar();    // BOSS 横幅（同样有签名缓存）
  $('btnSkip').style.display = G.state === 'build' ? '' : 'none';
  const summon = $('btnSkip2');
  if (summon && summon.disabled !== (G.state !== 'build')) summon.disabled = G.state !== 'build';
  if ($('questPanel') && $('questPanel').classList.contains('open')) renderQuestPanel();
  // 建造栏：角标（已建几座）+ 可负担/选中态一次遍历写完（原先每 80ms 遍历两遍）
  const cnt = {};
  G.buildings.forEach(b => { cnt[b.type] = (cnt[b.type] || 0) + 1; });
  const bar = $('buildBar'), adminPrices = String(!!G.admin);
  const pricesChanged = bar.dataset.adminPrices !== adminPrices;
  if (pricesChanged) bar.dataset.adminPrices = adminPrices;
  bar.querySelectorAll('.card').forEach(c => {
    const n = cnt[c.dataset.k] || 0;
    const el2 = c.querySelector('.cnt');
    if (el2) { hudText(el2, n || ''); el2.style.display = n ? 'block' : 'none'; }
    const d = BUILD_DEFS[c.dataset.k];
    if (pricesChanged) hudText(c.querySelector('.pr .g'), runPrice(fmt(d.cost.gold) + '💰'));
    const ok = G.admin || G.gold >= d.cost.gold, active = c.dataset.k === selectedBuildKey;
    c.classList.toggle('no', !ok);
    c.classList.toggle('ok', ok && !active);
    c.classList.toggle('okTower', ok && !!d.tower && !active);
    c.classList.toggle('sel', active);
    if (c.getAttribute('aria-pressed') !== String(active)) c.setAttribute('aria-pressed', String(active));
  });
  // HUD 底边备战倒计时进度条（越接近开战越红）
  const pg = $('hudProg');
  if (pg) {
    if (G.state === 'build' && G.prepTotal > 0) {
      const p = clamp(G.prepTimer / G.prepTotal, 0, 1);
      pg.style.display = '';
      pg.classList.toggle('warn', p < 0.28);
      pg.firstElementChild.style.width = (p * 100).toFixed(1) + '%';
    } else pg.style.display = 'none';
  }
  _hudPulseCheck(income);
  const trial = G.trialId && POSTGAME_TRIALS.find(t => t.id === G.trialId);
  const sealed = !!(trial && trial.noSkills);
  $('skillBar').querySelectorAll('.skill').forEach(b => {
    const k = b.dataset.k, cd = G.skills[k], s = SKILL_DEFS[k];
    b.classList.toggle('sealed', sealed);
    hudField(b, 'title', sealed ? s.name + '：本局受「封印之夜」限制，无法使用' : s.name + '：' + s.desc + '（冷却 ' + s.cd + 's）');
    b.classList.toggle('cool', cd > 0);
    const meter = b.querySelector('.scd');
    meter.style.height = (cd / s.cd * 100) + '%';
    hudText(meter, cd > 0 ? Math.ceil(cd) : '');
  });
  // 科技面板关着的时候不必每 80ms 刷整棵列表（打开后下一 tick 自然刷新）
  if ($('techPanel').classList.contains('open')) {
    $('techList').querySelectorAll('.tech').forEach(r => {
      const k = r.dataset.k, d = TECH_DEFS[k], lv = G.tech[k];
      const cap=TechProgression.levelCap(d,G.wave,G.admin);
      r.querySelector('.tlv').textContent = lv + '/' + d.max + (cap<d.max ? ' · 本波上限 '+cap : '');
      r.querySelector('.tbar i').style.width = (lv / d.max * 100) + '%';
      const btn = r.querySelector('.tbtn');
      const locked = techLocked(k);
      r.classList.toggle('locked', locked);
      if (lv >= d.max) { btn.textContent = 'MAX'; btn.disabled = true; }
      else if (locked) { btn.textContent = '🔒'; btn.disabled = true; btn.title='需要前置科技或更高波次'; }
      else { const c = d.cost(lv); btn.textContent = G.admin ? '免费' : fmt(c) + '🔮'; btn.disabled = !G.admin && G.souls < c; }
    });
    $('techSouls').textContent = G.admin ? '∞' : fmt(G.souls);
  }
  const visible = visibleAchievements();
  if ($('achPanel').classList.contains('open')) {
    if ($('achList').dataset.count !== String(visible.length)) buildAchPanel();
    $('achList').querySelectorAll('.ach').forEach(d => {
      const got = !!G.ach[d.dataset.k];
      d.classList.toggle('got', got);
      if (d.dataset.earnedState !== String(got)) {
        d.querySelector('.aico').innerHTML = uiIcon(got ? 'trophy' : 'lock', got ? '🏆' : '🔒');
        d.dataset.earnedState = String(got);
      }
    });
  }
  const got = visible.filter(a => G.ach[a.id]).length;
  const status = got + '/' + visible.length;
  hudText($('achCount'), status);
  hudText($('achCount2'), status);
  if ($('lotPanel').classList.contains('open')) updateLotteryHUD();
  if (typeof TouchControls !== 'undefined') TouchControls.update();
}
let _challengeHudSig = '';   // 挑战横幅的渲染签名（数值不变不重建 DOM）
let _wavePreviewKey = '';
function enemyCounterHint(id) {
  const enemy = ENEMY_DEFS[id];
  if (!enemy) return '';
  if(EnemyCounterplay.enemies[id])return enemy.name+'：'+EnemyCounterplay.enemies[id];
  if(enemy.boss)return BossEncounters.defs[id==='boss'?'lord':id]?.hint || '';
  if (enemy.revive) return '死灵：冻结或眩晕可打断复苏';
  if (enemy.parasite) return '寄生体：在汲取前摇中及时控制';
  if (enemy.emp) return '干扰梦魇：控制它可阻止炮塔停机';
  if (enemy.freezeTower) return '霜噬兽：控制它可阻止炮塔冻缓';
  if (enemy.reflect) return '镜面梦魇：持续伤害可避免直接反伤';
  if (enemy.stealth) return '隐身梦魇：招募侦察兵揭示目标';
  if (enemy.flying || enemy.burrow) return '越门敌人：在床铺前保留火力覆盖';
  const weakness = Object.keys(enemy.weak || {}).sort((a, b) => enemy.weak[b] - enemy.weak[a])[0];
  return weakness && DMG[weakness] ? enemy.name + '：优先使用' + DMG[weakness].name + '伤害' : '';
}
function updateWavePreview() {
  const box = $('wavePreview');
  if (!box || !G) return;
  const visible = G.state === 'build' && !G.over;
  box.style.display = visible ? 'block' : 'none';
  if (!visible) { _wavePreviewKey = ''; return; }
  const wave = G.resumeWave ? G.wave : G.wave + 1;
  const key = [wave, G.mode, !!G.resumeWave].join('|');
  if (key === _wavePreviewKey) return;
  _wavePreviewKey = key;
  const pool = typeof waveUnlocks === 'function' ? waveUnlocks(wave) : ['grunt'];
  const counts = Object.create(null);
  pool.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
  const common = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 2);
  const latest = Array.from(new Set(pool)).slice(-2);
  const featured = Array.from(new Set(common.concat(latest))).slice(0, 4);
  const enemyMarkup = featured.map(id => {
    const e = ENEMY_DEFS[id];
    return e ? '<span class="forecast-enemy" title="' + e.name + ' · ' + enemyCounterHint(id) + '"><i>' + uiEnemy(id, e.icon) + '</i>' + e.name + '</span>' : '';
  }).join('');
  const bossCount = bossCountForWave(wave);
  let bossMarkup = '';
  if (bossCount) {
    const bossId = bossKeyForWave(wave);
    const boss = BOSS_DEFS[bossId] || BOSS_DEFS.final;
    bossMarkup = '<span class="forecast-boss">' + uiEnemy(bossId,boss.icon || '👁️') + ' BOSS · ' + boss.name + (bossCount > 1 ? ' ×' + bossCount : '') + '</span>';
  }
  $('forecastTitle').textContent = (G.resumeWave ? '重开' : '下一波') + ' · 第 ' + wave + ' 波';
  const note = box.querySelector('.forecast-head small');
  if (note) note.textContent = G.resumeWave ? '仅布阵 · 暂停产出、恢复与冷却' : '情报预览';
  for (const id of ['btnSkip', 'btnSkip2']) {
    const button = $(id);
    if (button) button.title = G.resumeWave ? '立即重开本波，不重复奖励金币' : '立刻开始下一波，剩余准备时间转化为金币';
  }
  $('forecastEnemies').innerHTML = enemyMarkup + bossMarkup;
  const hints = Array.from(new Set(featured.map(enemyCounterHint).filter(Boolean))).slice(0, 2);
  if(bossCount && BossEncounters.defs[bossKeyForWave(wave)])hints.unshift(BossEncounters.defs[bossKeyForWave(wave)].hint);
  $('forecastHint').textContent = hints.length ? hints.slice(0,2).join('；') : '精英词缀与随机事件将在开战时揭晓。';
}
let detailSig = '';
function updateDetail(force) {
  const el = $('detail');
  if (typeof TouchControls !== 'undefined' && TouchControls.active() && TouchControls.sheetOpen()) {el.style.display='none';detailSig='';return;}
  const s = selected;
  if (!s) {
    if (el.style.display !== 'none') { el.style.display = 'none'; detailSig = ''; }
    return;
  }
  let sig;
  const st = s.def ? bstat(s) : null;
  const dps = s.def && s.def.tower ? towerDisplayDps(st,s) : 0;
  const goldRate = s.type === 'miner' ? goldProductionRate((st.gold || 0) * techVal('mining',0.10)) : null;
  const powerRate = st && st.regen ? powerProductionRate(st.regen) : null;
  const contribution = s.def ? buildingContributionHTML(s,st) : '';
  // 血量按 5% 分档进签名：持续掉血时不必每 tick 整棵重建详情面板（会丢滚动位置、闪按钮）
  const hpPct = (hp, maxHp) => Math.round(hp / (maxHp || 1) * 20);
  // 血量行单独提取成函数：分档签名会让面板少重建，但面板上的数字必须始终是当前值，
  // 否则会把「重建那一刻」的旧血量当精确值一直显示，误导玩家（下面签名未变时只刷这一行）
  const hpLine = s.isBed
    ? () => '生命 ' + Math.ceil(G.bed.hp) + '/' + Math.ceil(G.bed.maxHp) + (G.bed.shieldMax ? '　护盾 ' + Math.ceil(G.bed.shield) : '')
    : s.isDoor
      ? () => '第 ' + (s.door.lane + 1) + ' 道门　生命 ' + Math.ceil(s.door.hp) + '/' + Math.ceil(s.door.maxHp) +
        (s.door.shieldMax ? '　护盾 ' + Math.ceil(s.door.shield) + '/' + Math.ceil(s.door.shieldMax) : '')
      : () => '生命 ' + Math.ceil(s.hp) + '/' + Math.ceil(s.maxHp) + (s.shieldMax ? '　护盾 ' + Math.ceil(s.shield) + '/' + Math.ceil(s.shieldMax) : '') +
        '　运行不消耗电力' + (s.kills ? '　击杀 <b class="hl">' + s.kills + '</b>' : '');
  if (s.isBed) sig = 'bed|' + G.bed.lv + '|' + hpPct(G.bed.hp, G.bed.maxHp) + '|' + fmt1(bedGoldEff()) + '|' + (G.gold >= bedUpgradeCost(G.bed.lv) ? 1 : 0);
  else if (s.isDoor) sig = 'door|' + s.door.lane + '|' + s.door.lv + '|' + hpPct(s.door.hp, s.door.maxHp) + '|' + (G.gold >= doorUpgradeCost(s.door.lv) ? 1 : 0);
  else if (s.def) sig = 'b|' + s.type + '|' + s.level + '|' + (s.branch || '') + '|' + hpPct(s.hp, s.maxHp) + '|' + G.buildings.indexOf(s) +
    '|' + (s.resN || 0) + '|' + (s.resDmg || 1) + '|' + (s.kills || 0) + '|' + (s.targetMode || targetModeOf(s).id) + '|' + (canAfford(upgradeCost(s.def, s.level)) ? 1 : 0) +
    '|' + JSON.stringify([st,dps,goldRate,powerRate,s.runes]);
  else return;
  if (G.admin) sig += '|admin';
  if (!force && sig === detailSig) {
    const hpEl = $('dHpLine');
    if (hpEl) { const t = hpLine(); if (hpEl.innerHTML !== t) hpEl.innerHTML = t; }
    const live=$('dContribution');if(live && live.innerHTML!==contribution)live.innerHTML=contribution;
    return;
  }
  detailSig = sig;
  el.style.display = 'block';
  let html = '', act = '';
  if (s.isBed) {
    const c = bedUpgradeCost(G.bed.lv);
    const nx = G.bed.lv < 50 ? bedGoldEffOf(G.bed.lv + 1) : 0;
    html = '<div class="dhead"><span class="dico">' + uiIcon('bed','🛏️') + '</span><b>' + bedName() + '</b><span class="dlv">Lv.' + G.bed.lv + '/50</span></div>' +
      '<div class="dst">金币产出 <b class="hl">' + fmt1(bedGoldEff()) + '</b>/秒' +
      (nx ? '　<span class="dup2">下一级 ' + fmt1(nx) + '/秒（x' + fmt1(nx / bedGoldEff()) + '）</span>' : '') + '</div>' +
      '<div class="dst" id="dHpLine">' + hpLine() + '</div>' +
      '<div class="dnote">显示床铺在当前科技、事件、委托和难度下的实际产出；不含矿机、银行利息与击杀奖励。Lv8 起升级产量 <b>x1.8</b>。</div>';
    act = G.bed.lv >= 50 ? '<span class="max">已至巅峰</span>'
      : '<button id="dUp">升级 ' + runPrice(fmt(c) + '💰') + '</button><button id="dMax" class="maxup">⏫升满</button>';
  } else if (s.isDoor) {
    const d = s.door;
    const c = doorUpgradeCost(d.lv);
    html = '<div class="dhead"><span class="dico">' + uiIcon('door','🚪') + '</span><b>' + doorName(d) + '</b><span class="dlv">Lv.' + d.lv + '/50</span></div>' +
      '<div class="dst" id="dHpLine">' + hpLine() + '</div>' +
      (d.lv < 50 ? '<div class="dup">下一级 → ' + NAME_POOL.door[d.lv] + '　生命 ' + Math.ceil(doorMaxHp(d.lv + 1)) + '</div>' : '') +
      '<div class="dnote">门被攻破后，该路敌人会冲进房间拆建筑。</div>';
    act = d.lv >= 50 ? '<span class="max">已至巅峰</span>'
      : '<button id="dUp">⬆ 加固<i>' + runPrice(fmt(c) + '💰') + '</i></button><button id="dMax" class="maxup">⏫ 升满</button>';
  } else if (s.def) {
    const dtn = s.def.dmgType ? '<span class="dtn" style="color:' + DMG[s.def.dmgType].color + '">' + DMG[s.def.dmgType].icon + DMG[s.def.dmgType].name + '</span>' : '';
    html = '<div class="dhead"><span class="dico">' + uiBuilding(s.type,s.branch,s.def.icon) + '</span><b>' +
      buildName(s) + '</b><span class="dlv">Lv.' + s.level + '/50</span>' + dtn + '</div>' +
      (s.def.noPowerUp ? '<div class="dnote">⚡ <b>持续发电来源</b>，升级永不耗电，发电速率每级 <b>x2</b></div>'
        : (s.level < FREE_POWER_LV ? '<div class="dnote">⚡ Lv' + (FREE_POWER_LV + 1) + ' 之前升级<b>不消耗电量</b></div>' : '')) +
      '<div class="dst">' + s.def.statText(st) + '</div>' +
      '<div class="dst" id="dHpLine">' + hpLine() + '</div>';
    if (goldRate != null || powerRate != null) {
      html += '<div class="dst production-live">当前贡献 <b class="hl">' + fmt1(goldRate != null ? goldRate : powerRate) + '</b> ' + (goldRate != null ? '金币' : '电量') + '/秒<span class="dup2">（含当前科技、事件等增益）</span></div>';
    }
    // 面板 DPS：回答「这座炮塔到底值不值得升」
    if (s.def.tower) {
      const perK = dps / Math.max(1, s.invested) * 1000;
      html += '<div class="dst">当前理论 DPS ≈ <b class="hl" id="dDpsValue">' + fmt1(dps) + '</b>/秒' +
        '<span class="dup2">　性价比 ' + perK.toFixed(2) + ' DPS / 千金币</span></div>' +
        '<div class="dps-note">' + ((s.empT || 0) > 0 ? '瘫痪中，当前无法攻击。' : '含当前伤害与攻速增益；群攻按固定目标数折算，毒层与元素反应另计。') + '</div>';
      if (s.type !== 'flame' && !st.gravity && !st.aoe) {
        const targetMode = targetModeOf(s);
        html += '<div class="target-mode-row"><span>集火优先</span><small>影响单体选敌策略</small><button id="dTargetMode" type="button" aria-label="切换炮塔攻击优先级">' + targetMode.name + ' · 切换</button></div>';
      }
    }
    html+='<div id="dContribution">'+contribution+'</div>';
    // 共鸣：相邻不同元素炮塔互相增幅（原先只有内部倍率，玩家看不到）
    const rb = resBonusOf(s);
    if (rb.n >= 2) {
      html += '<div class="dres" style="--rc:' + rb.color + '">🎵 <b>' + rb.tier + '</b><span class="drn">相邻 ' + rb.n + ' 种元素</span>' +
        '<span>伤害 <b>x' + rb.dmg.toFixed(2) + '</b>　射速 <b>x' + rb.rate.toFixed(2) + '</b></span>' +
        (rb.extra ? '<span>' + rb.extra.icon + ' <b>' + rb.extra.name + '</b>：' + rb.extra.desc + '</span>' : '') + '</div>';
    } else if (s.def.tower && s.def.dmgType) {
      html += '<div class="dres dim">🎵 暂无共鸣 —— 把<b>不同元素</b>的炮塔挨着放（约 1.5 格内）即可互相增幅</div>';
    }
    if (s.level < 50) {
      const ns = bstat(Object.assign({}, s, { level: s.level + 1, __sf: -1, __ss: null }));
      html += '<div class="dup" id="dNextStats">下一级 → <b>' + (NAME_POOL[s.type] ? NAME_POOL[s.type][s.level] : s.def.name) + '</b>　' + s.def.statText(ns) + '</div>';
    }
    const hasR = (s.runes || []).filter(Boolean);
    if (hasR.length) {
      html += '<div class="runeon">' + hasR.map(r => {
        const q = qualityOf(r.q);
        return '<span class="ro" style="border-color:' + q.color + '66"><b style="color:' + q.color + '">' +
          RUNE_AFFIXES[r.affixes[0].k].icon + (r.lv ? '+' + r.lv : '') + '</b>' +
          r.affixes.map(a => RUNE_AFFIXES[a.k].name + '+' + affixVal(r, a) + '%').join(' ') + '</span>';
      }).join('') + '</div>';
    } else {
      html += '<div class="runeon"><span class="ro empty2">未镶嵌符文（' + runeSlots() + ' 槽）按 G 打开背包</span></div>';
    }
    const c = upgradeCost(s.def, s.level);
    const costTxt = runPrice(fmt(c.gold) + '💰' + (c.power ? ' ' + fmt(c.power) + '⚡' : ''));
    act = (s.level >= 50 ? '<span class="max">已至巅峰</span>'
      : '<button id="dUp">⬆ 升级<i>' + costTxt + '</i></button><button id="dMax" class="maxup">⏫ 升满</button>') +
      '<button id="dSell" class="sell">' + (G.admin ? '拆除' : '出售 +' + fmt(s.invested * SELL_RATE)) + '</button>';
    if (!s.branch && s.def.branch && s.level >= BRANCH_AT) {
      const A = s.def.branch.a, B = s.def.branch.b;
      html += '<div class="brwrap"><div class="brt">可转职（二选一，转职后满血且属性提升）</div>' +
        '<button type="button" class="bropt" id="brA"><b>' + uiBuilding(s.type,'a',A.icon) + ' ' + A.name + '</b><span>' + A.desc + '</span><em>' + runPrice(A.cost.gold + '💰 ' + A.cost.soul + '🔮') + '</em></button>' +
        '<button type="button" class="bropt" id="brB"><b>' + uiBuilding(s.type,'b',B.icon) + ' ' + B.name + '</b><span>' + B.desc + '</span><em>' + runPrice(B.cost.gold + '💰 ' + B.cost.soul + '🔮') + '</em></button></div>';
    }
  }
  const focusId = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : null;
  const scrollTop = el.scrollTop;
  const phone = typeof TouchControls !== 'undefined' && TouchControls.active();
  el.innerHTML = (phone ? '<button type="button" id="dDismiss" class="detail-dismiss" aria-label="关闭建筑详情">×</button>' : '') + html + (phone&&s.def?'<button type="button" class="phone-rune-link" id="dRune">管理这座建筑的符文</button>':'') + '<div class="dact">' + act + '</div>';
  el.scrollTop = scrollTop;
  if (focusId) { const control = $(focusId); if (control && el.contains(control)) control.focus({ preventScroll: true }); }
  if ($('dDismiss')) $('dDismiss').onclick = () => { selected=null;updateDetail(true);if(phone)TouchControls.update(); };
  if ($('dRune')) $('dRune').onclick = () => togglePanel('runePanel');
  const u = $('dUp'); if (u) u.onclick = () => { Cmd.upgradeSelection(selected); detailSig = ''; };
  const sl = $('dSell'); if (sl) sl.onclick = () => { Cmd.sellSelection(selected); detailSig = ''; };
  const dm = $('dMax'); if (dm) dm.onclick = () => { Cmd.maxSelection(selected); detailSig = ''; };
  const ba = $('brA'); if (ba) ba.onclick = () => { Cmd.branchSelection(selected, 'a'); detailSig = ''; };
  const bb = $('brB'); if (bb) bb.onclick = () => { Cmd.branchSelection(selected, 'b'); detailSig = ''; };
  const target = $('dTargetMode');
  if (target) target.onclick = () => {
    cycleTargetMode(selected);
    detailSig = '';
    saveGame(0);
    updateDetail(true);
  };
}
function runReviewMarkup() {
  if (!G || !G.stats) return '';
  const st = G.stats;
  const leaks = Array.isArray(st.laneLeaks) ? st.laneLeaks : [0, 0, 0];
  const laneDamage = Array.isArray(st.laneDamage) ? st.laneDamage : [0, 0, 0];
  const pressure = [0, 1, 2].map(i => ({ i, value: (leaks[i] || 0) * 1000 + (laneDamage[i] || 0) }))
    .sort((a, b) => b.value - a.value);
  const maxPressure = Math.max(1, ...pressure.map(x => x.value));
  const towers = Object.keys(st.towerDamage || {}).map(type => ({
    type, damage: st.towerDamage[type] || 0, kills: (st.towerKills || {})[type] || 0,
    name: (BUILD_DEFS[type] && BUILD_DEFS[type].name) || type,
    icon: (BUILD_DEFS[type] && BUILD_DEFS[type].icon) || '🔧',
  })).sort((a, b) => b.damage - a.damage).slice(0, 3);
  // Highest damage does not imply a breach. Old saves may only have a total.
  const vulnerable = pressure.find(x => leaks[x.i] > 0);
  const hint = st.leaks > 0
    ? (vulnerable
      ? '第 ' + (vulnerable.i + 1) + ' 路出现破门。下局可优先在这一路补门、维修台或覆盖炮塔。'
      : '本局出现破门，但没有记录具体路线。下局可在受压的铁门旁补一座维修台。')
    : (towers.length ? '防线未破。' + towers[0].name + ' 是本局主力，可围绕它的元素克制继续搭配。' : '尝试混搭不同元素炮塔，观察敌人的抗性与弱点。');
  const history = (META.runHistory || []).filter(run => runHistoryKey(run) === runHistoryKey({ diffKey: G.diffKey, mode: G.mode, experience: G.experience, trialId: G.trialId })).slice(0, 12);
  const historyWins = history.filter(run => run.won).length;
  const historyBest = history.reduce((best, run) => Math.max(best, run.wave | 0), 0);
  const historyText = history.length
    ? '本机最近 ' + history.length + ' 次同规则挑战 · 胜率 ' + Math.round(historyWins / history.length * 100) + '% · 最远第 ' + historyBest + ' 波（仅保存在本机）'
    : '本机还没有同规则历史记录';
  return '<section class="run-review"><h3>🧭 防线复盘 <small>找出下一局的突破口</small></h3>' +
    '<div class="review-lanes">' + pressure.map(x => {
      const d = G.doors && G.doors[x.i];
      const hp = d ? Math.max(0, Math.round((d.hp / Math.max(1, d.maxHp)) * 100)) : 0;
      const pct = Math.round(x.value / maxPressure * 100);
      return '<div class="review-lane"><span>第 ' + (x.i + 1) + ' 路</span><i><b style="width:' + pct + '%"></b></i>' +
        '<small>破门 ' + (leaks[x.i] || 0) + ' 次 · 铁门剩余 ' + hp + '%</small></div>';
    }).join('') + '</div>' +
    '<div class="review-towers"><b>输出主力</b>' + (towers.length
      ? towers.map(t => '<span>' + t.icon + ' ' + t.name + '　' + fmt(t.damage) + ' 伤害 · ' + t.kills + ' 击杀</span>').join('')
      : '<span>本局没有记录到炮塔伤害</span>') + '</div>' +
    '<div class="review-record">📊 ' + historyText + '</div>' +
    '<p>' + hint + '</p></section>';
}

// 攻防不会因打开科技或存档抽屉而暂停。终局或退出时不能把旧面板和待确认操作留在新画面上。
function closeBattlePanels() {
  _closeOtherPanels(null);
  if (typeof TouchControls !== 'undefined') TouchControls.closeSheet(false);
  selected = null; selectedBuildKey = null; detailSig = '';
  if ($('detail')) $('detail').style.display = 'none';
  if ($('adminBar')) $('adminBar').style.display = 'none';
}
function showGameOver() {
  closeBattlePanels();
  const o = $('overlay');
  const score = G.wave * 1200 + G.stats.kills * 12 + Math.floor(G.stats.goldTotal) + G.stats.bossKills * 500;
  const visible = visibleAchievements();
  const got = visible.filter(a => G.ach[a.id]).length;
  const isEndless = G.mode === 'unlimited';
  const trial = G.trialId && POSTGAME_TRIALS.find(t => t.id === G.trialId);
  const title = trial ? '🌘 试炼暂时中断' : (isEndless ? '♾ 无尽模式结束' : '💀 你的美梦被打断了');
  const titleGrad = isEndless
    ? 'background:linear-gradient(135deg,#7dd3fc,#60a5fa,#3b82f6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 20px rgba(96,165,250,.5))'
    : 'background:linear-gradient(135deg,#fca5a5,#f87171,#ef4444);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 20px rgba(248,113,113,.5))';
  const subColor = isEndless ? '#60a5fa' : '#f87171';
  const subText = trial ? '「' + trial.name + '」进行到第 ' + G.wave + ' 波'
    : isEndless
    ? '你在无尽模式中坚持到了第 ' + G.wave + ' 波'
    : '床铺被梦魇摧毁';
  const waveColor = isEndless ? '#7dd3fc' : '#fca5a5';
  const waveBg = isEndless
    ? 'background:linear-gradient(135deg,rgba(96,165,250,.15),rgba(59,130,246,.08));border-color:rgba(96,165,250,.35)'
    : 'background:linear-gradient(135deg,rgba(248,113,113,.15),rgba(239,68,68,.08));border-color:rgba(248,113,113,.35)';
  o.style.display = 'flex';
  o.innerHTML = '<div class="panel over">' +
    '<h1 style="font-size:42px;' + titleGrad + '">' + title + '</h1>' +
    '<div class="sub" style="font-size:16px;color:' + subColor + ';margin-bottom:20px">' + subText + '</div>' +
    '<div class="grid">' +
    '<div style="' + waveBg + '"><b style="font-size:32px;color:' + waveColor + ';text-shadow:0 0 25px ' + waveColor + '66">' + G.wave + '</b><span>存活波次</span></div>' +
    '<div style="background:linear-gradient(135deg,rgba(251,191,36,.12),rgba(245,158,11,.06))"><b style="font-size:28px;color:#fbbf24;text-shadow:0 0 18px rgba(251,191,36,.5)">' + G.stats.kills + '</b><span>击杀梦魇</span></div>' +
    '<div style="background:linear-gradient(135deg,rgba(167,139,250,.12),rgba(139,92,246,.06))"><b style="font-size:28px;color:#a78bfa;text-shadow:0 0 18px rgba(167,139,250,.5)">' + G.stats.bossKills + '</b><span>击杀 BOSS</span></div>' +
    '<div><b>' + fmt(G.stats.goldTotal) + '</b><span>累计金币</span></div>' +
    '<div><b>' + G.stats.build + '</b><span>建造数量</span></div>' +
    '<div><b>' + fmt(G.stats.dmg) + '</b><span>总伤害</span></div>' +
    '<div><b>' + G.buildings.filter(b => b.branch).length + '</b><span>转职次数</span></div>' +
    '<div><b>' + got + '/' + visible.length + '</b><span>成就</span></div>' +
    '<div style="background:linear-gradient(135deg,rgba(251,191,36,.18),rgba(245,158,11,.1));border-color:rgba(251,191,36,.5);grid-column:span 3"><b style="font-size:36px;color:#fde68a;text-shadow:0 0 30px rgba(253,230,138,.6)">' + score + '</b><span>综合得分</span></div>' +
    '</div>' + runReviewMarkup() +
    '<div class="metabar"><span class="mg">💰 +' + (G.lastReward || 0) + '</span><span class="ms">本局获得金币 — 可在主菜单抽奖</span></div>' +
    '<div class="btns">' + (trial ? '<button class="big" id="retryTrial">重试「' + trial.name + '」</button>' : '') + '<button class="' + (trial ? 'alt' : 'big') + '" id="toMenu">返回主界面</button></div>' +
    '<div class="tipend">' + (trial ? '试炼没有完成记录；调整复盘中的防线，再来一次。' : (isEndless ? '无尽模式没有尽头，只有越来越强的梦魇。下次试试坚持更久！' : '提示：注意伤害类型克制（重甲怕能量、盾卫怕电磁、幽灵怕火焰）；聚能塔相邻增幅是后期输出核心。')) + '</div>' +
    '</div>';
  $('toMenu').onclick = () => showMenu();
  if (trial && $('retryTrial')) $('retryTrial').onclick = () => {
    // 可能直接从首页读档，菜单默认值未必是刚刚结束的难度或剧情模式。
    menuExperience = G.experience; menuDiff = G.diffKey; menuMode = G.mode;
    if (!startRun(trial.id)) {
      const note = o.querySelector('.tipend');
      if (note) note.textContent = '当前难度入场金币不足；返回主界面抽奖或完成一局后再来重试。';
    }
  };
}
function showVictory() {
  closeBattlePanels();
  if (!StoryFlow.endingEligible()) { showCombatVictory(); return; }
  const o = $('overlay');
  const score = G.wave * 1500 + G.stats.kills * 15 + Math.floor(G.stats.goldTotal) + G.stats.bossKills * 800 + 20000;
  const visible = visibleAchievements();
  const got = visible.filter(a => G.ach[a.id]).length;
  const replyPrefix = '__story_ending_reply__:';
  const replyNote = (G.fate && Array.isArray(G.fate.notes) ? G.fate.notes : [])
    .slice().reverse().find(note => typeof note === 'string' && note.indexOf(replyPrefix) === 0);
  const endingReply = StoryFlow.answerAt(60)?.endingReply || (replyNote ? replyNote.slice(replyPrefix.length) : '');
  const routePrefix = '__story_route__:';
  const routeNote = (G.fate && Array.isArray(G.fate.notes) ? G.fate.notes : [])
    .slice().reverse().find(note => typeof note === 'string' && note.indexOf(routePrefix) === 0);
  const storyRoute = StoryFlow.answerAt(55)?.storyRoute || (routeNote ? routeNote.slice(routePrefix.length) : '');
  const trial = G.trialId && POSTGAME_TRIALS.find(t => t.id === G.trialId);
  const endingVideoSlot = !trial && StoryFlow.allowed() && typeof STORY_VIDEO_SLOTS !== 'undefined' ? STORY_VIDEO_SLOTS.rain_after : null;
  const endingVideoMarkup = endingVideoSlot && endingVideoSlot.video
    ? '<div class="story-media ending-story-media" id="endingStoryMedia" style="display:block;width:min(100%,560px);height:auto;aspect-ratio:16/9;margin:12px auto 18px"></div>'
    : '';
  if (typeof Music !== 'undefined') Music.play(endingReply === 'gratitude' ? 'warm' : 'morning');
  const ending = STORY_ENDINGS.find(item => item.route === storyRoute && item.reply === endingReply);
  const epilogue = ending ? ending.text : '外面雨停了，床头灯还亮着。门外的人歇了脚步，等你一起去吃早饭。';
  if (!trial && ending && META.endingIds.indexOf(ending.id) < 0) {
    META.endingIds.push(ending.id);
    saveMeta();
  }
  o.style.display = 'flex';
  o.innerHTML = '<div class="panel win">' +
    '<h1 style="font-size:52px;background:linear-gradient(135deg,#ffd166,#fbbf24,#f59e0b);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 0 35px rgba(251,191,36,.7))">' + (trial ? '🌌 试炼完成' : '👑 通关成功') + '</h1>' +
    '<div class="sub" style="font-size:18px;color:#fbbf24;margin-bottom:14px;text-shadow:0 0 10px rgba(251,191,36,.4)">' + (trial ? '你完成了「' + trial.name + '」，这段梦境留下了新的记录。' : '门外是雨后的清晨，窗台上有四只杯子') + '</div>' +
    endingVideoMarkup +
    (ending && !trial ? '<div style="color:#fbbf24;font-size:11px;letter-spacing:2px;margin:-5px 0 8px">结局档案 · ' + ending.title + '</div>' : '') +
    '<div style="max-width:640px;margin:0 auto 18px;padding:12px 18px;border-left:2px solid rgba(251,191,36,.55);border-radius:8px;background:rgba(251,191,36,.07);color:#fef3c7;font-size:15px;line-height:1.7">' + epilogue + '</div>' +
    '<div class="grid">' +
    '<div style="background:linear-gradient(135deg,rgba(251,191,36,.18),rgba(245,158,11,.1));border-color:rgba(251,191,36,.5)"><b style="font-size:36px;color:#fde68a;text-shadow:0 0 30px rgba(253,230,138,.7)">' + G.wave + '</b><span>通关波次</span></div>' +
    '<div style="background:linear-gradient(135deg,rgba(251,191,36,.12),rgba(245,158,11,.06))"><b style="font-size:28px;color:#fbbf24;text-shadow:0 0 18px rgba(251,191,36,.5)">' + G.stats.kills + '</b><span>击杀梦魇</span></div>' +
    '<div style="background:linear-gradient(135deg,rgba(167,139,250,.12),rgba(139,92,246,.06))"><b style="font-size:28px;color:#a78bfa;text-shadow:0 0 18px rgba(167,139,250,.5)">' + G.stats.bossKills + '</b><span>击杀 BOSS</span></div>' +
    '<div><b>' + fmt(G.stats.goldTotal) + '</b><span>累计金币</span></div>' +
    '<div><b>' + G.stats.build + '</b><span>建造数量</span></div>' +
    '<div><b>' + fmt(G.stats.dmg) + '</b><span>总伤害</span></div>' +
    '<div><b>' + G.bed.lv + '</b><span>床铺等级</span></div>' +
    '<div><b>' + got + '/' + visible.length + '</b><span>成就</span></div>' +
    '<div style="background:linear-gradient(135deg,rgba(74,222,128,.18),rgba(34,197,94,.1));border-color:rgba(74,222,128,.5);grid-column:span 3"><b style="font-size:38px;color:#86efac;text-shadow:0 0 30px rgba(134,239,172,.6)">' + score + '</b><span>综合得分</span></div>' +
    '</div>' + runReviewMarkup() +
    '<div class="metabar"><span class="mg">💰 +' + (G.lastReward || 0) + '</span><span class="ms">本局获得金币 — 可在主菜单抽奖</span></div>' +
    '<div class="btns"><button class="big" id="toMenu2">返回主界面</button></div>' +
    '<div class="tipend">' + (trial ? (G.trialFirstClear ? '首次通关额外奖励：💰 ' + trial.bonusGold : '再次挑战仍可获得结算倍率 ×' + trial.rewardMul) + '；可在主菜单继续挑战其他规则。' : '本局已终结 — 想无限发育请在主菜单选择「♾️ 无限模式」。') + '</div>' +
    '</div>';
  const endingVideoBox = $('endingStoryMedia');
  if (endingVideoBox) _mountStoryVideo(endingVideoBox, endingVideoSlot);
  $('toMenu2').onclick = () => {
    const video = endingVideoBox && endingVideoBox.querySelector('video');
    if (video) { video.pause(); video.onerror = null; video.removeAttribute('src'); video.load(); }
    showMenu();
  };
}
function runeAffixText(r) {
  return r.affixes.map(a => RUNE_AFFIXES[a.k].icon + RUNE_AFFIXES[a.k].name + '+' + affixVal(r, a) + '%').join('　');
}
function updateRunePanel() {
  const el = $('runeList');
  if (!el) return;
  const phoneTarget=$('runePhoneTarget');
  if(phoneTarget){
    const phone=typeof TouchControls!=='undefined'&&TouchControls.active();phoneTarget.hidden=!phone;
    if(phone){
      const picker=$('runePhoneBuilding');picker.replaceChildren();
      const empty=document.createElement('option');empty.value='';empty.textContent='选择要镶嵌的建筑';picker.appendChild(empty);
      G.buildings.forEach((b,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=buildName(b)+' · Lv'+b.level+' · 第'+(b.col+1)+'列第'+(b.row+1)+'格';picker.appendChild(option);});
      picker.value=selected&&G.buildings.includes(selected)?String(G.buildings.indexOf(selected)):'';
      picker.onchange=()=>{selected=picker.value===''?null:G.buildings[Number(picker.value)]||null;updateRunePanel();updateDetail(true);};
    }
  }
  $('runeCount').textContent = G.runeBag.length + '/40';
  $('runeSlotsInfo').textContent = '每座建筑 ' + runeSlots() + ' 个槽位（符文宗师可增加）';
  const socketTarget = selected?.def && G.buildings.includes(selected) ? selected : null;
  const socketIndex = socketTarget ? Array.from({ length: runeSlots() }, (_, i) => i).find(i => !socketTarget.runes?.[i]) : undefined;
  let h = '';
  if (!G.runeBag.length) h = '<div class="empty">背包里还没有符文。击杀梦魇有几率掉落，波次越高掉率越高。</div>';
  G.runeBag.forEach(r => {
    const q = qualityOf(r.q);
    h += '<div class="rune" data-id="' + r.id + '" style="border-color:' + q.color + '66">' +
      '<div class="rhead"><b style="color:' + q.color + '">' + r.name + (r.lv ? ' +' + r.lv : '') + '</b>' +
      '<span class="rq" style="background:' + q.color + '22;color:' + q.color + '">' + q.name + '</span></div>' +
      '<div class="raff">' + runeAffixText(r) + '</div>' +
      '<div class="ract"><button type="button" class="rb" data-socket="' + r.id + '"' +
        (socketIndex===undefined ? ' disabled' : '') + '>镶嵌</button>' +
      '<button class="rb" data-up="' + r.id + '">强化 ' + runPrice(runeUpCost(r) + '🔮') + '</button>' +
      '<button class="rb sal" data-sal="' + r.id + '">分解 +' + runeSalvage(r) + '🔮</button></div></div>';
  });
  el.innerHTML = h;
  el.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { upgradeRune(G.runeBag.find(r => r.id === b.dataset.up)); updateRunePanel(); updateDetail(true); });
  el.querySelectorAll('[data-sal]').forEach(b => b.onclick = () => { Cmd.salvage(b.dataset.sal); updateRunePanel(); updateDetail(true); });
  el.querySelectorAll('[data-socket]').forEach(btn => btn.onclick = () => {
    if (socketTarget !== selected || !socketTarget || !G.buildings.includes(socketTarget) || socketIndex === undefined || socketTarget.runes?.[socketIndex]) return;
    if (!Cmd.socket(socketTarget, btn.dataset.socket, socketIndex)) return;
    updateRunePanel(); updateDetail(true);
    $('runeSlots').querySelector('[data-sus="' + socketIndex + '"]')?.focus({ preventScroll:true });
  });
  const slotEl = $('runeSlots');
  if (slotEl) {
    const b = (selected && selected.def) ? selected : null;
    if (!b) { slotEl.innerHTML = '<div class="empty">点击一座建筑，可在此镶嵌 / 强化 / 卸下符文</div>'; }
    else {
      const slots = runeSlots();
      let sh = '<div class="slottitle">『' + buildName(b) + '』的符文槽　<button class="rb" id="autoSocket">自动镶嵌最优</button></div><div class="slotrow">';
      for (let i = 0; i < slots; i++) {
        const r = b.runes[i];
        if (r) {
          const q = qualityOf(r.q);
          sh += '<div class="slot filled" style="border-color:' + q.color + '"><b style="color:' + q.color + '">' + r.name + (r.lv ? ' +' + r.lv : '') + '</b>' +
            '<span class="raff2">' + runeAffixText(r) + '</span>' +
            '<div class="sact"><button class="rb" data-su="' + i + '">强化 ' + runPrice(runeUpCost(r) + '🔮') + '</button>' +
            '<button class="rb sal" data-sus="' + i + '">卸下</button></div></div>';
        } else {
          sh += '<div class="slot"><span class="plus">＋ 空槽位</span><span class="hint2">使用背包符文的「镶嵌」按钮</span></div>';
        }
      }
      sh += '</div>';
      slotEl.innerHTML = sh;
      slotEl.querySelectorAll('[data-su]').forEach(x => x.onclick = () => { Cmd.upgradeRuneIn(b, +x.dataset.su); updateRunePanel(); updateDetail(true); });
      slotEl.querySelectorAll('[data-sus]').forEach(x => x.onclick = () => { Cmd.unsocket(b, +x.dataset.sus); updateRunePanel(); updateDetail(true); });
      const auto = $('autoSocket');
      if (auto) auto.onclick = () => {
        let n = 0;
        const bag = G.runeBag.slice().sort((p, q2) => (q2.affixes.length + q2.lv) - (p.affixes.length + p.lv));
        for (const r of bag) { if (Cmd.socket(b, r.id, null)) n++; }
        updateRunePanel(); updateDetail(true);
        if (n) setTip('自动镶嵌 ' + n + ' 枚符文', 3);
      };
    }
  }
}
/** 面板互斥：收起除 id 之外的全部面板（tech/ach/help/lot 走 .open，quest/rune/save 另有内联 display） */
function _closeOtherPanels(id) {
  if (typeof WatchUI !== 'undefined') WatchUI.close();
  // 信物属于委托面板，换页、再按 L 或点手机遮罩时一起收起，不能盖住下一个面板。
  closeQuestItem(false);
  ['techPanel', 'achPanel', 'helpPanel', 'lotPanel'].forEach(p => { if (p !== id && $(p)) $(p).classList.remove('open'); });
  ['questPanel', 'runePanel', 'savePanel'].forEach(p => {
    if (p !== id && $(p)) {
      if (p === 'savePanel') closeSavePanel();
      else { $(p).classList.remove('open'); $(p).style.display = 'none'; }
    }
  });
}
function togglePanel(id) {
  // 同时只开一个面板：tech/ach/help/lot 用 .open 滑出，quest/rune/save 用内联 display
  _closeOtherPanels(id);
  const el = $(id);
  el.classList.toggle('open');
  if (el.classList.contains('open') && ['techPanel','achPanel','lotPanel'].includes(id)) {
    hudT = 0; updateHUD(0); // first paint must show current prices, resources and unlocked art
  }
  // 修复线上现存 bug：runePanel 是内联 display 结构（非 .slide 滑出面板），
  // 仅切 class 永远无法显示；同步 display 并在打开时刷新内容（此前 🔮符文 按钮与 G 键失效）
  if (id === 'savePanel') {
    const open = el.classList.contains('open');
    el.style.display = open ? '' : 'none';
    if (open) { renderSavePanel(); if (typeof SFX !== 'undefined' && SFX.coin) SFX.coin(); }
    else cancelSaveConfirmation();
    return;
  }
  if (id === 'questPanel') {
    const open = el.classList.contains('open');
    el.style.display = open ? '' : 'none';
    if (open) {
      renderQuestPanel(true);
      el.querySelector('button')?.focus?.({preventScroll:true});
      if (typeof SFX !== 'undefined' && SFX.coin) SFX.coin();
    }
    return;
  }
  if (id === 'runePanel') {
    const open = el.classList.contains('open');
    el.style.display = open ? '' : 'none';
    if (open) updateRunePanel();
  }
}
function buildLottery() {
  const el = $('lotPool');
  const byR = { common: [], rare: [], epic: [], legend: [] };
  LOTTERY_POOL.forEach(p => byR[p.r].push(p));
  let html = '';
  ['legend', 'epic', 'rare', 'common'].forEach(r => {
    const R = RARITY[r];
    html += '<div class="prh" style="color:' + R.color + '">' + R.name + '（' + byR[r].length + ' 项）</div><div class="prlist">';
    byR[r].forEach(p => {
      html += '<div class="pri" style="border-color:' + R.color + '44"><span class="pi">' + p.icon + '</span>' +
        '<span class="pn" style="color:' + R.color + '">' + p.name + '</span><span class="pd">' + p.desc + '</span></div>';
    });
    html += '</div>';
  });
  el.innerHTML = html;
  updateLotteryHUD();
}
function updateLotteryHUD() {
  if (!$('lotPanel')) return;
  $('lotCount').textContent = G.lot.n;
  $('lotPityE').textContent = Math.max(0, LOTTERY.pityEpic - G.lot.ep);
  $('lotPityL').textContent = Math.max(0, LOTTERY.pityLegend - G.lot.lg);
  const pe = 1 - G.lot.ep / LOTTERY.pityEpic, pl = 1 - G.lot.lg / LOTTERY.pityLegend;
  $('lotBarE').style.width = Math.min(100, pe * 100) + '%';
  $('lotBarL').style.width = Math.min(100, pl * 100) + '%';
  const drawPrice = (id, cost, balance, icon) => {
    const button = $(id);
    hudField(button, 'disabled', !G.admin && balance < cost);
    hudText(button.querySelector('span'), runPrice(cost + icon));
  };
  drawPrice('btnDraw1', LOTTERY.cost, G.gold, '💰');
  drawPrice('btnDraw10', LOTTERY.tenCost, G.gold, '💰');
  drawPrice('btnDrawS', LOTTERY.soulCost, G.souls, '🔮');
  hudText($('lotGold'), G.admin ? '∞' : fmt(G.gold));
  hudText($('lotSoul'), G.admin ? '∞' : fmt(G.souls));
}
function showDrawResult(results) {
  const el = $('lotResult');
  el.innerHTML = '<div class="resgrid">' + results.map((r, i) => {
    const R = RARITY[r.r];
    return '<div class="dcard ' + r.r + '" style="animation-delay:' + (i * 0.09) + 's;border-color:' + R.color + ';box-shadow:0 0 18px ' + R.glow + '">' +
      '<div class="dico">' + r.icon + '</div>' +
      '<div class="dname" style="color:' + R.color + '">' + r.name + '</div>' +
      '<div class="drar" style="background:' + R.color + '22;color:' + R.color + '">' + R.name + '</div>' +
      '<div class="dtxt">' + (r.txt || r.desc) + '</div></div>';
  }).join('') + '</div>';
  const order = { legend: 4, epic: 3, rare: 2, common: 1 };
  const best = results.reduce((a, b) => order[b.r] > order[a.r] ? b : a, results[0]);
  if (order[best.r] >= 3) setTip('🎉 抽到【' + RARITY[best.r].name + '】' + best.name + '！', 5);
}
function doDraw(n, cur) {
  const res = Cmd.draw(n, cur);
  if (!res) return;
  showDrawResult(res);
  updateLotteryHUD();
}
let menuDiff = 'normal';
let menuMode = 'limited';
let menuExperience = 'story';
let selectedTrial = null;
let MENU_HTML = '';
function ensureMenuDOM() {
  const o = $('overlay');
  if ($('startPanel')) return;
  o.innerHTML = MENU_HTML;
  wireMenu();
  if (typeof wireDreamMenuButtons === 'function') wireDreamMenuButtons();
}
function syncAudioUI() {
  if (typeof Music === 'undefined') return;
  const musicRange = $('musicVolume');
  const sfxRange = $('sfxVolume');
  const musicValue = $('musicVolumeValue');
  const sfxValue = $('sfxVolumeValue');
  if (musicRange) musicRange.value = Music.volume;
  if (sfxRange) sfxRange.value = SFX.volume;
  if (musicValue) musicValue.textContent = Math.round(Music.volume * 100) + '%';
  if (sfxValue) sfxValue.textContent = Math.round(SFX.volume * 100) + '%';
  for(const [id,value]of [['gameMasterVolume',SFX.masterVolume],['gameMusicVolume',Music.volume],['gameCombatVolume',SFX.volume],['gameUiVolume',SFX.uiVolume],['gameAmbienceVolume',SFX.ambienceVolume]]) {
    if($(id))$(id).value=value;
    if($(id+'Value'))$(id+'Value').textContent=Math.round(value*100)+'%';
  }
  for (const [id,value] of [['masterVolume',SFX.masterVolume],['uiVolume',SFX.uiVolume],['ambienceVolume',SFX.ambienceVolume]]) {
    const range=$(id), output=$(id+'Value');
    if(range)range.value=value;
    if(output)output.textContent=Math.round(value*100)+'%';
  }
  const status = $('musicStatus');
  if (status) status.textContent = Music.status();
  const state = $('musicState');
  if (state) state.textContent = Music.on ? '开' : '关';
  const musicButton = $('btnMusicHome');
  if (musicButton) {
    musicButton.setAttribute('aria-pressed', Music.on ? 'true' : 'false');
    musicButton.setAttribute('aria-label', Music.on ? '关闭背景音乐' : '开启背景音乐');
  }
  const homeSfxButton = $('btnSoundHome');
  if (homeSfxButton) {
    homeSfxButton.textContent = SFX.unsupported ? '音效不可用（此浏览器）' : (SFX.on ? '🔊 音效：开启' : '🔇 音效：关闭');
    homeSfxButton.setAttribute('aria-pressed', SFX.on ? 'true' : 'false');
  }
  const gameSfxButton = $('btnSound');
  if (gameSfxButton) {
    gameSfxButton.textContent = (SFX.on ? '🔊' : '🔇') + '音';
    gameSfxButton.setAttribute('aria-pressed', SFX.on ? 'true' : 'false');
    gameSfxButton.title = SFX.on ? '关闭战斗、界面和环境音效' : '开启战斗、界面和环境音效';
  }
}
function syncStoryPlaybackUI() {
  const select = $('storyPlayback');
  if (select) select.value = StoryFlow.playback ? 'on' : 'off';
  const button = $('btnStoryPlayback');
  if (button) {
    button.textContent = '剧情 ' + (StoryFlow.playback ? '开' : '关');
    button.setAttribute('aria-pressed', StoryFlow.playback ? 'true' : 'false');
    button.title = G && G.experience === 'combat' ? '纯战斗模式始终跳过演出；此偏好仅影响剧情模式' : '切换后续剧情播放';
  }
}
function syncAccessibilityUI() {
  syncStoryPlaybackUI();
  if (typeof Accessibility === 'undefined') return;
  const text = $('a11yText'), flashSelect = $('a11yFlash'), shakeSelect = $('a11yShake');
  if (text) text.value = Accessibility.textSize;
  if (flashSelect) flashSelect.value = Accessibility.flash;
  if (shakeSelect) shakeSelect.value = Accessibility.shake;
  const effects = $('uiEffects');
  if (effects) effects.value = Accessibility.uiEffects;
  const graphics = $('graphicsQuality');
  if (graphics) graphics.value = Graphics.level;
  if($('gameGraphicsQuality'))$('gameGraphicsQuality').value=Graphics.level;
}
function showMenu() {
  if (G?.over && currentStory) resetStoryPresentation(false);
  setSaveSession(null);
  closeBattlePanels();
  ensureMenuDOM();
  setMenuStartFeedback('', false);
  $('startPanel').style.display = '';
  $('gachaPanel').style.display = 'none';
  $('bagPanel').style.display = 'none';
  if ($('trialPanel')) $('trialPanel').style.display = 'none';
  if ($('endingsPanel')) $('endingsPanel').style.display = 'none';
  $('overlay').style.display = 'flex';
  paused = true;
  if (typeof Music !== 'undefined') Music.play('shadow');
  updateMenu();
}
function syncContinueFromStorage() {
  LAST_SAVE = loadSave();
  const continueButton = $('btnContinue');
  const continueMeta = $('continueMeta');
  const saveInfo = $('saveInfo');
  // 存档快照的波次在 run 段里（旧写法读顶层 wave 恒为 undefined，继续按钮永远不显示）
  const saveRun = (LAST_SAVE && LAST_SAVE.run) || null;
  const saveBuildings = (LAST_SAVE && LAST_SAVE.buildings) || [];
  const hasSave = !!(saveRun && Number.isInteger(saveRun.wave) && saveRun.wave >= 0 && ['build','wave'].includes(saveRun.state));
  if (continueButton) {
    continueButton.style.display = hasSave ? '' : 'none';
    continueButton.setAttribute('aria-label', hasSave ? '继续第 ' + saveRun.wave + ' 波' : '没有可继续的存档');
  }
  if (continueMeta) continueMeta.textContent = hasSave ? '第 ' + saveRun.wave + ' 波 · ' + saveBuildings.length + ' 座建筑' : '暂无自动存档';
  if (saveInfo) saveInfo.textContent = hasSave
    ? '自动记录 · 第 ' + saveRun.wave + ' 波 · ' + saveBuildings.length + ' 座建筑'
    : '尚无继续记录 · 新游戏会自动保存';
}
function updateMenu() {
  const mg = $('metaGold'); if (mg) mg.textContent = META.gold;
  const bw = $('bestWave'); if (bw) bw.textContent = Math.max(META.best || 0, +Store.get('tangping_best', 0) || 0);
  syncContinueFromStorage();
  const trialButton = $('btnTrials');
  if (trialButton) trialButton.style.display = String(Store.get('tangping_cleared', '0')) === '1' ? '' : 'none';
  const endingsButton = $('btnEndings');
  if (endingsButton) endingsButton.style.display = META.endingIds.length ? '' : 'none';
  const dc = $('diffCards');
  if (dc) {
    dc.innerHTML = DIFF_KEYS.map(k => {
      const d = DIFFS[k], ok = META.gold >= d.cost;
      return '<div class="diff' + (d.admin ? ' adm' : '') + (menuDiff === k ? ' on' : '') + '" data-d="' + k + '" title="' + d.desc + '" role="button" tabindex="0" aria-pressed="' + (menuDiff === k) + '">' +
        '<div class="di">' + uiIcon(k==='normal'?'lantern':k==='hard'?'blade':k==='hell'?'fire':k==='nightmare'?'enemy':'key',d.icon) + '</div><div class="dn">' + d.name + '</div>' +
        '<div class="dd">' + d.desc + '</div>' +
        (d.cost ? '<div class="dc"' + (ok ? '' : ' style="color:#f87171"') + '>💰 ' + d.cost + '</div>' : '<div class="dc">免费</div>') +
        '<div class="dr">' + (d.admin ? '资源无限' : '结算 x' + d.reward) +
        (d.goldMul !== 1 ? ' · 金币 x' + d.goldMul : '') + '</div></div>';
    }).join('');
    dc.querySelectorAll('.diff').forEach(el => {
      const choose = () => { menuDiff = el.dataset.d; updateMenu(); };
      el.onclick = choose;
      el.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); choose(); } };
    });
  }
  const experiences = $('experienceCards');
  if (experiences) {
    experiences.querySelectorAll('[data-experience]').forEach(button => {
      const on = button.dataset.experience === menuExperience;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.onclick = () => { menuExperience = button.dataset.experience; updateMenu(); };
    });
  }
  const mc = $('modeCards');
  if (mc) {
    mc.innerHTML = MODE_KEYS.map(k => {
      const m = MODES[k];
      return '<div class="mode' + (menuMode === k ? ' on' : '') + '" data-m="' + k + '" role="button" tabindex="0" aria-pressed="' + (menuMode === k) + '">' +
        '<span class="mi">' + uiIcon(k==='unlimited'?'infinity':'clock',m.icon) + '</span><div><div class="mn">' + m.name + '</div>' +
        '<div class="md">' + m.desc + '　·　' + m.tip + '</div></div></div>';
    }).join('');
    mc.querySelectorAll('.mode').forEach(el => {
      const choose = () => { menuMode = el.dataset.m; updateMenu(); };
      el.onclick = choose;
      el.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); choose(); } };
    });
  }
  const selectedDiff = DIFFS[menuDiff] || DIFFS.normal;
  const selectedMode = MODES[menuMode] || MODES.limited;
  const summary = $('setupSummary');
  if (summary) {
    const admFree = selectedDiff.admin && (META.equipped || []).indexOf('freeAdmin') >= 0;
    const cost = selectedDiff.cost && !admFree ? selectedDiff.cost : 0;
    summary.textContent = (menuExperience === 'combat' ? '纯战斗模式' : '剧情模式') + ' · ' + selectedDiff.name + ' · ' + selectedMode.name +
      (cost ? ' · 入场消耗 ' + cost + ' 金币' : ' · 免费入场') +
      (selectedDiff.admin ? ' · 管理员规则' : ' · 结算奖励 ×' + selectedDiff.reward);
  }
  const er = $('equipRow');
  if (er) {
    const eq = (META.equipped || []).filter(k => META_PRIZES[k]);
    const equipCount = $('equipCount'); if (equipCount) equipCount.textContent = eq.length + ' / 3 已装备';
    er.innerHTML = eq.length ? eq.map(k => '<span class="eq">' + META_PRIZES[k].icon + ' ' + META_PRIZES[k].name + '</span>').join('')
      : '<span class="eq none">未装备开局道具 — 去「🎒 仓库」装备（最多 3 件）</span>';
  }
  if (typeof syncAudioUI === 'function') syncAudioUI();
  if (typeof syncAccessibilityUI === 'function') syncAccessibilityUI();
  if (typeof UiArt !== 'undefined') UiArt.decorate();
  if (typeof TouchControls !== 'undefined') TouchControls.update();
}
const FIRST_RUN_STEPS = [
  { title: '三条走廊，三扇铁门', text: '梦魇会从不同路线靠近。每条走廊都要留意；门一旦被攻破，敌人就会进入房间攻击建筑和床铺。', tip: '先看三路的门和敌人数量，再决定把炮塔放在哪里。' },
  { title: '先让资源循环起来', text: '床铺会持续产生金币，金币矿机能提高收入；发电机负责提供高等级升级所需的电力。炮塔建好后不会持续耗电。', tip: '可以先攒金币，再补发电机；上方资源栏会显示当前电力收支。' },
  { title: '元素克制能省下很多火力', text: '梦魇有不同的抗性和弱点。查看敌人图鉴，搭配不同属性的炮塔；相邻的异元素炮塔还可能形成共鸣。', tip: '点开「帮助」可随时查元素关系和敌人机制。' },
  { title: '升级后选择专精', text: '炮塔达到 Lv' + BRANCH_AT + ' 后，可在详情面板选择一条专精路线。升级门、床和建筑也能提升防线的持续能力。', tip: '专精会改变炮塔特性，按你当前最难处理的敌人来选。' },
  { title: '准备时间里安排下一步', text: '备战倒计时结束后敌人来袭。你可以按空格提前开波，获得剩余时间折算的金币；P 键或暂停按钮可以停下模拟。', tip: '现在引导结束，游戏会继续运行。想重看时，在「帮助」面板点“重看新手引导”。' },
];
let _firstRunStep = 0, _firstRunSession = null;
function renderFirstRunTutorial() {
  const session = _firstRunSession;
  if (!session) return;
  const el = $('tutorialOverlay'), entry = session.entry, ask = _firstRunStep < 0;
  const step = FIRST_RUN_STEPS[_firstRunStep], last = _firstRunStep === FIRST_RUN_STEPS.length - 1;
  el.dataset.phase = ask ? 'ask' : 'guide';
  $('tutorialKicker').textContent = ask ? '入梦之前' : '值夜手册';
  $('tutorialCancel').hidden = !entry;
  $('tutorialCount').hidden = ask;
  $('tutorialCount').textContent = ask ? '' : String(_firstRunStep + 1).padStart(2, '0') + ' / ' + String(FIRST_RUN_STEPS.length).padStart(2, '0');
  $('tutorialTitle').textContent = ask ? '需要新手引导吗？' : step.title;
  $('tutorialText').textContent = ask ? '用 5 步认识三路防线、资源和升级。也可以直接开局，之后在「帮助」里重看。' : step.text;
  $('tutorialTip').textContent = ask
    ? [entry.experience === 'combat' ? '纯战斗模式' : '剧情模式', entry.d.name, entry.trial?.name || MODES[entry.mode].name,
        entry.cost ? '入场消耗 ' + entry.cost + ' 金币' : '免费入场'].join(' · ') +
      '。点“返回”可取消开局，不扣金币、不消耗道具。'
    : last ? (entry ? '点“开始布防”进入备战。以后可在「帮助」里重看。' : '关闭后回到「帮助」，保留原来的暂停状态。') : step.tip;
  $('tutorialPrev').hidden = ask;
  $('tutorialPrev').style.visibility = _firstRunStep > 0 ? 'visible' : 'hidden';
  $('tutorialSkip').textContent = !entry ? '结束重看' : ask ? '跳过引导' : '直接开局';
  $('tutorialNext').textContent = ask ? '开始引导' : !last ? '继续' : entry ? '开始布防' : '返回帮助';
  el.querySelector('.tutorial-card').scrollTop = 0;
  if (document.activeElement === $('tutorialPrev') && !_firstRunStep) $('tutorialNext').focus();
}
// A new run stays uncommitted until the player chooses to start. The Help
// replay has no entry ticket and can only restore the existing run's pause.
function openFirstRunTutorial(entry, origin) {
  const el = $('tutorialOverlay');
  if (!el || _firstRunSession || el.style.display === 'flex') return false;
  if (!entry && ($('storyDialog')?.dataset.inputLocked === 'true' || G?.over)) return false;
  const focus = origin || document.activeElement;
  _firstRunSession = { game: G, paused, focus, entry };
  _firstRunStep = entry ? -1 : 0;
  if (entry) {
    $('overlay').inert = true;
    if ($('phoneMenuActions')) $('phoneMenuActions').inert = true;
  }
  paused = true;
  $('btnPause').textContent = '▶';
  renderFirstRunTutorial();
  el.style.display = 'flex';
  $('tutorialNext').focus({ preventScroll: true });
  return true;
}
function closeFirstRunTutorial(commit = false) {
  const session = _firstRunSession;
  if (!session) return;
  _firstRunSession = null;
  const el = $('tutorialOverlay');
  el.style.display = 'none';
  delete el.dataset.phase;
  if (session.entry) {
    $('overlay').inert = false;
    if ($('phoneMenuActions')) $('phoneMenuActions').inert = false;
  }
  if (session.game !== G) return;
  paused = session.paused;
  $('btnPause').textContent = paused ? '▶' : '⏸';
  if (commit && session.entry && $('overlay').style.display === 'flex' && startRun(session.entry.trial?.id, session.entry)) return;
  // A delayed scene can arrive while reviewing Help. Hand the original pause
  // to its own text/film now, never run combat underneath an unanswered scene.
  if (!session.entry && !G.over) {
    if (!currentStory && storyQueue.length) { _processStoryQueue(); return; }
    if ($('storyDialog')?.dataset.inputLocked === 'true') {
      _pauseForStory();
      $('storyText')?.focus({ preventScroll: true });
      return;
    }
  }
  if (session.focus?.isConnected && session.focus.getClientRects().length) session.focus.focus({ preventScroll: true });
}

function wireMenu() {
  if (!$('btnStart')) return;
  $('btnStart').onclick = () => requestNewRun(runEntry(),
    typeof TouchControls !== 'undefined' && TouchControls.active() ? $('phoneMenuStart') : $('btnStart'));
  if ($('btnDrill')) $('btnDrill').onclick = () => LanternTable.open();
  if ($('btnTrials')) $('btnTrials').onclick = () => showTrialPanel();
  if ($('btnEndings')) $('btnEndings').onclick = () => showEndingArchive();
  if ($('btnSaveMgr')) $('btnSaveMgr').onclick = () => showSavePanel();
  if ($('btnContinue')) $('btnContinue').onclick = () => {
    if (_firstRunSession || $('overlay').style.display !== 'flex') return;
    syncContinueFromStorage();
    if (!LAST_SAVE) return;
    SFX.init(); Music.unlock(); Music.play('game'); $('overlay').style.display = 'none';
    newGame(LAST_SAVE); setSaveSession(G); syncStoryPlaybackUI(); Music.play(Music.trackForWave(G.wave)); paused = false; $('btnPause').textContent = '⏸';
    if ($('adminBar')) $('adminBar').style.display = G.admin ? 'flex' : 'none';
    if (G.admin && $('adWave')) $('adWave').value = Math.max(1, Math.min(999, G.wave));
    const restartingWave = !!(LAST_SAVE.run && (LAST_SAVE.run.state === 'wave' || LAST_SAVE.run.resumeWave));
    setTip(G.recoveredFinal ? '旧档在终局结算前中断，已按波初记录重开第 ' + G.wave + ' 波。' : restartingWave
      ? '重开第 ' + G.wave + ' 波：可先布阵，开战后恢复产出和冷却。提前开战不重复发金币。'
      : '欢迎回到梦境，第 ' + G.wave + ' 波即将继续…', 5);
  };
  $('btnGacha').onclick = () => openGacha();
  $('btnBag').onclick = () => openBag();
  $('btnDrawMeta1').onclick = () => metaDraw(1);
  $('btnDrawMeta10').onclick = () => metaDraw(10);
  $('btnGachaBag').onclick = () => openBag();
  $('gachaClose').onclick = () => showMenu();
  $('bagClose').onclick = () => showMenu();
  $('btnBagGacha').onclick = () => openGacha();
  if ($('btnMusicHome')) $('btnMusicHome').onclick = () => {
    if (Music.on) Music.setEnabled(false);
    else { Music.unlock(); Music.setEnabled(true); }
  };
  if ($('musicVolume')) {
    $('musicVolume').oninput = ev => Music.setVolume(ev.target.value, false);
    $('musicVolume').onchange = () => Music.persist();
  }
  if ($('sfxVolume')) {
    $('sfxVolume').oninput = ev => Music.setSfxVolume(ev.target.value, false);
    $('sfxVolume').onchange = () => Music.persist();
  }
  for(const [id,bus]of [['masterVolume','master'],['uiVolume','ui'],['ambienceVolume','ambience']]) {
    if($(id)){$(id).oninput=ev=>Music.setBusVolume(bus,ev.target.value,false);$(id).onchange=()=>Music.persist();}
  }
  if ($('btnSoundHome')) $('btnSoundHome').onclick = () => Music.setSfx(!SFX.on);
  if ($('graphicsQuality')) $('graphicsQuality').onchange = ev => Graphics.set(ev.target.value);
  if ($('storyPlayback')) $('storyPlayback').onchange = ev => StoryFlow.setPlayback(ev.target.value === 'on');
  [['a11yText', 'textSize'], ['a11yFlash', 'flash'], ['a11yShake', 'shake'], ['uiEffects', 'uiEffects']].forEach(pair => {
    const select = $(pair[0]);
    if (select) select.onchange = () => Accessibility.set(pair[1], select.value);
  });
  if ($('endingClose')) $('endingClose').onclick = () => { $('endingsPanel').style.display = 'none'; showMenu(); };
  if ($('trialReturn')) $('trialReturn').onclick = () => { setMenuStartFeedback('', true); $('trialPanel').style.display = 'none'; $('startPanel').style.display = ''; };
  if ($('trialStart')) $('trialStart').onclick = () => {
    if (!selectedTrial) { setMenuStartFeedback('先选择一项梦境试炼。', true); return; }
    requestNewRun(runEntry(selectedTrial), $('trialStart'));
  };
  if ($('tutorialNext')) $('tutorialNext').onclick = ev => {
    if (!_firstRunSession) return;
    // The question and the first page share a primary button. Don't let a
    // mouse double-click skip that first page; sequential phone taps still work.
    if (_firstRunSession.entry && !_firstRunStep && ev?.pointerType === 'mouse' && ev.detail === 2) return;
    if (_firstRunStep < FIRST_RUN_STEPS.length - 1) { _firstRunStep++; renderFirstRunTutorial(); }
    else closeFirstRunTutorial(true);
  };
  if ($('tutorialPrev')) $('tutorialPrev').onclick = () => {
    if (_firstRunSession && _firstRunStep > 0) { _firstRunStep--; renderFirstRunTutorial(); }
  };
  if ($('tutorialCancel')) $('tutorialCancel').onclick = () => closeFirstRunTutorial();
  if ($('tutorialSkip')) $('tutorialSkip').onclick = () => closeFirstRunTutorial(true);
  if ($('btnReplayTutorial')) $('btnReplayTutorial').onclick = () => openFirstRunTutorial(null, $('btnReplayTutorial'));
  const setW = v => { const el = $('adWave'); if (el) el.value = Math.max(1, Math.min(999, v | 0)); };
  if ($('adM5')) $('adM5').onclick = () => setW((+$('adWave').value || 1) - 5);
  if ($('adP5')) $('adP5').onclick = () => setW((+$('adWave').value || 1) + 5);
  if ($('adGo')) $('adGo').onclick = () => Cmd.jump(+$('adWave').value || 1);
  if ($('adExit')) $('adExit').onclick = () => {
    if ($('adminBar')) $('adminBar').style.display = 'none';
    if (G && !G.over) { G.over = true; grantMetaReward(false); }
    showMenu();
  };
  if (typeof wireDreamMenuButtons === 'function') wireDreamMenuButtons();
  updateMenu();
}
function setMenuStartFeedback(message, inTrial) {
  ['startFeedback', 'trialFeedback'].forEach(id => {
    const el = $(id);
    if (!el) return;
    el.textContent = '';
    el.hidden = true;
  });
  if (!message) return;
  const target = $(inTrial ? 'trialFeedback' : 'startFeedback');
  if (target) {
    target.textContent = message;
    target.hidden = false;
  }
}

function showTrialPanel() {
  const panel = $('trialPanel');
  if (!panel || String(Store.get('tangping_cleared', '0')) !== '1') return;
  setMenuStartFeedback('', true);
  selectedTrial = null;
  $('startPanel').style.display = 'none';
  panel.style.display = '';
  const list = $('trialList');
  list.innerHTML = POSTGAME_TRIALS.map(t => {
    const done = META.trialsCleared.indexOf(t.id) >= 0;
    return '<button class="trial-card" data-trial="' + t.id + '" type="button" aria-pressed="false">' +
      '<span class="trial-icon">' + t.icon + '</span><span class="trial-copy"><b>' + t.name + '</b><small>' + t.desc + '</small></span>' +
      '<span class="trial-reward">' + (done ? '已完成 · ' : '') + '奖励 ×' + t.rewardMul + '</span></button>';
  }).join('');
  list.querySelectorAll('.trial-card').forEach(card => {
    card.onclick = () => {
      selectedTrial = card.dataset.trial;
      setMenuStartFeedback('', true);
      list.querySelectorAll('.trial-card').forEach(other => {
        const on = other === card;
        other.classList.toggle('selected', on);
        other.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      const trial = POSTGAME_TRIALS.find(t => t.id === selectedTrial);
      $('trialStart').textContent = '进入「' + trial.name + '」';
    };
  });
  $('trialStart').textContent = '选择试炼后开始';
}

// Preview and commit use the same selection. Never debit a fee, consume an
// equipped item, replace the autosave or run the clock to show the guide.
function runEntry(trialId, selection = { diffKey: menuDiff, mode: menuMode, experience: menuExperience }) {
  const trial = trialId && POSTGAME_TRIALS.find(t => t.id === trialId);
  const trialAdminFallback = !!trial && !!DIFFS[selection.diffKey]?.admin;
  const diffKey = trialAdminFallback ? 'normal' : selection.diffKey;
  const d = DIFFS[diffKey] || DIFFS.normal;
  const freeAdm = d.admin && (META.equipped || []).includes('freeAdmin');
  return { trial, trialAdminFallback, diffKey, d, mode: trial ? 'limited' : selection.mode,
    experience: selection.experience, cost: freeAdm ? 0 : d.cost };
}
function canEnterRun({ d, trial, cost }) {
  setMenuStartFeedback('', !!trial);
  if (META.gold >= cost) return true;
  const message = '金币不足：' + d.name + ' 难度需要 ' + cost + ' 金币。去抽奖或完成其他难度来积攒金币。';
  SFX.err(); setTip(message, 5); setMenuStartFeedback(message, !!trial);
  const note = $('overlay').querySelector('.tipend');
  if (note) note.textContent = message;
  return false;
}
function requestNewRun(entry, origin) {
  if (_firstRunSession || $('overlay').style.display !== 'flex' || !canEnterRun(entry)) return;
  openFirstRunTutorial(entry, origin);
}
function startRun(trialId, entry = runEntry(trialId)) {
  // A real result (or the administrator's Exit) can return within 600 ms.
  if (_firstRunSession || (startRun._busy && !G?.over) || !canEnterRun(entry)) return false;
  startRun._busy = true;
  clearTimeout(startRun._busyTimer);
  startRun._busyTimer = setTimeout(() => { startRun._busy = false; startRun._busyTimer = null; }, 600);
  const { trial, trialAdminFallback, d, cost } = entry;
  menuDiff = entry.diffKey; menuMode = entry.mode; menuExperience = entry.experience;
  if (trial && $('trialPanel')) $('trialPanel').style.display = 'none';
  META.gold -= cost; saveMeta();
  SFX.init();
  Music.unlock(); Music.play('game');
  $('overlay').style.display = 'none';
  SaveSystem.remove(0);
  newGame();
  setSaveSession(G);
  G.diffKey = menuDiff; G.admin = !!d.admin;
  G.experience = menuExperience;
  syncStoryPlaybackUI();
  G.mode = trial ? 'limited' : menuMode; G.rebuilds = 0; G.trialId = trial ? trial.id : null;
  applyEquippedPrizes({ trial: !!trial });
  if (trial) {
    G.doors.forEach(door => { door.maxHp = doorMaxHp(door.lv); door.hp = door.maxHp; });
    G.bed.maxHp = bedMaxHp(G.bed.lv);
    G.bed.hp = G.bed.maxHp;
  }
  G.prepTimer = preparationSeconds(G.prepTimer);
  G.prepTotal = G.prepTimer;
  paused = false; $('btnPause').textContent = '⏸';
  if ($('adminBar')) $('adminBar').style.display = G.admin ? 'flex' : 'none';
  if (G.admin && $('adWave')) $('adWave').value = 1;
  setTip((trial ? '试炼【' + trial.name + '】· ' : '') + (trialAdminFallback ? '试炼不支持管理员难度，已切换为普通；' : '') + '难度【' + d.name + '】· ' + MODES[G.mode].name +
    (d.admin ? ' — 资源无限、血量无限，顶部可自由跳波' : '') +
    (menuMode === 'unlimited' ? ' — 本局永不结束' : ''), 6);
  return true;
}
function rollMetaPrize() {
  META.pity = (META.pity || 0) + 1;
  let pool = META_RARITY_ORDER.map(id => ({ id, w: META_RARITY[id].w }));
  if (META.pity >= META_PITY_LEGEND) pool = [{ id: 'legend', w: 1 }];
  else if (META.pity >= META_PITY_EPIC) pool = pool.filter(p => p.id === 'epic' || p.id === 'legend');
  let total = pool.reduce((a, b) => a + b.w, 0), r = Math.random() * total, rid = pool[pool.length - 1].id;
  for (const p of pool) { r -= p.w; if (r <= 0) { rid = p.id; break; } }
  const keys = META_PRIZE_KEYS.filter(k => META_PRIZES[k].rarity === rid);
  const key = keys[Math.floor(Math.random() * keys.length)] || META_PRIZE_KEYS[0];
  if (rid === 'legend' || rid === 'epic') META.pity = 0;
  META.inv[key] = (META.inv[key] || 0) + 1;
  return key;
}
function metaDraw(n) {
  const cost = n === 10 ? META_TEN_COST : META_DRAW_COST * n;
  if (META.gold < cost) { SFX.err(); setTip('金币不足，需要 ' + cost + ' 金币', 4); return; }
  META.gold -= cost;
  const got = [];
  for (let i = 0; i < n; i++) got.push(rollMetaPrize());
  saveMeta();
  updateGacha(); updateMenu();
  const el = $('gachaResult');
  el.innerHTML = got.map((k, i) => {
    const P = META_PRIZES[k], R = metaRarityOf(P.rarity);
    return '<div class="gcard" style="border-color:' + R.color + ';animation-delay:' + (i * 0.05) + 's">' +
      '<div class="gi">' + P.icon + '</div><div class="gn">' + P.name + '</div>' +
      '<div class="gd">' + P.desc + '</div>' +
      '<span class="gr" style="background:' + R.color + '22;color:' + R.color + '">' + R.name + '</span></div>';
  }).join('');
  SFX.coin();
}
function openGacha() {
  ensureMenuDOM();
  $('startPanel').style.display = 'none';
  $('bagPanel').style.display = 'none';
  $('gachaPanel').style.display = '';
  updateGacha();
}
function updateGacha() {
  const g = $('gachaGold'); if (g) g.textContent = META.gold;
  const p = $('gachaPity'); if (p) p.textContent = Math.min(META.pity || 0, META_PITY_LEGEND);
  const pl = $('gachaPityL'); if (pl) pl.textContent = META_PITY_LEGEND;
  const el = $('gachaPool');
  if (el && !el.dataset.built) {
    el.dataset.built = '1';
    let h = '';
    ['legend', 'epic', 'rare', 'common'].forEach(r => {
      const R = META_RARITY[r];
      const ks = META_PRIZE_KEYS.filter(k => META_PRIZES[k].rarity === r);
      h += '<div class="prh" style="color:' + R.color + '">' + R.name + '（' + ks.length + ' 项）</div><div class="prlist">';
      ks.forEach(k => { const P = META_PRIZES[k]; h += '<span class="aff">' + P.icon + ' <b>' + P.name + '</b> ' + P.desc + '</span>'; });
      h += '</div>';
    });
    el.innerHTML = h;
  }
}
function toggleEquip(k) {
  const eq = META.equipped || [];
  const i = eq.indexOf(k);
  if (i >= 0) { eq.splice(i, 1); }
  else {
    if ((META.inv[k] || 0) <= 0) return;
    if (eq.length >= EQUIP_SLOTS) { setTip('最多装备 ' + EQUIP_SLOTS + ' 件开局道具', 3); return; }
    eq.push(k);
  }
  META.equipped = eq; saveMeta(); renderBag(); updateMenu();
  SFX.coin();
}
function renderBag() {
  const el = $('bagBody'); if (!el) return;
  const eq = META.equipped || [];
  const owned = META_PRIZE_KEYS.filter(k => (META.inv[k] || 0) > 0);
  if (!owned.length) {
    el.innerHTML = '<div class="empty" style="grid-column:1/-1">仓库空空如也。去「🎰 抽奖」获取开局道具吧。</div>';
    return;
  }
  const order = { legend: 0, epic: 1, rare: 2, common: 3 };
  owned.sort((a, b) => order[META_PRIZES[a].rarity] - order[META_PRIZES[b].rarity]);
  el.innerHTML = owned.map(k => {
    const P = META_PRIZES[k], R = metaRarityOf(P.rarity), on = eq.indexOf(k) >= 0;
    const perm = PERMANENT_PRIZES[k];
    const tag = perm
      ? '<span class="ptag" style="background:#a855f722;color:#c084fc">永久</span>'
      : '<span class="ptag" style="background:#f59e0b22;color:#fbbf24">消耗 · 开局用 1</span>';
    const cnt = perm ? '∞' : ('×' + META.inv[k]);
    return '<div class="bitem' + (on ? ' on' : '') + '" data-k="' + k + '">' +
      '<span class="bi">' + P.icon + '</span><div><div class="bn">' + P.name +
      '<span class="brare" style="background:' + R.color + '22;color:' + R.color + '">' + R.name + '</span>' + tag + '</div>' +
      '<div class="bd">' + P.desc + '</div></div>' +
      '<span class="bc">' + cnt + (on ? ' · 已装备' : '') + '</span></div>';
  }).join('');
  el.querySelectorAll('.bitem').forEach(x => x.onclick = () => toggleEquip(x.dataset.k));
}
function openBag() {
  ensureMenuDOM();
  $('startPanel').style.display = 'none';
  $('gachaPanel').style.display = 'none';
  $('bagPanel').style.display = '';
  renderBag();
}

/* ============================================================
 *  梦境系统 UI 集成
 * ============================================================ */

// === 事件监听初始化 ===
let _dreamUIStamp = -1;
function initDreamUI() {
  if (typeof EventBus === 'undefined') return;
  // 幂等保护：newGame() 里的 EventBus.clear() 会回调本函数重新注册（见 dream.js 的 clear()）。
  // 用 EventBus.generation 当印章，保证同一世代只注册一次，避免监听堆叠导致弹窗重复播放。
  if (_dreamUIStamp === EventBus.generation) return;
  _dreamUIStamp = EventBus.generation;
  EventBus._uiRebind = initDreamUI;

  // ---- 剧情对话（由 DreamEngine / core.js 波次钩子触发）----
  EventBus.on('story:dialog', (data) => {
    if (data && data.text) showStoryDialog(data);
  });

  // ---- 记忆碎片 ----
  EventBus.on('fragment:collect', (data) => showFragmentPopup(data));

  // ---- NPC 招募 ----
  EventBus.on('npc:recruit', (data) => {
    const nm = (data.def && data.def.name) || data.name || '梦境居民';
    pushDreamToast('👥 梦境居民', nm + ' 已驻守防线', 'green');
    if (typeof addText === 'function') addText(640, 300, '👥 ' + nm + ' 加入！', '#4ade80', true);
  });

  // ---- 第四面墙：四类演出统一由本层承担 ----
  EventBus.on('fourthWall:fakeCrash', (data) => showFakeCrash(data));
  EventBus.on('fourthWall:uiCorrupt', (data) => applyUICorrupt(data));
  EventBus.on('fourthWall:chatMessage', (data) => showChatMessage(data));
  EventBus.on('fourthWall:saveCorrupt', (data) => showSaveCorrupt(data));
  EventBus.on('fourthWall:revert', () => revertFourthWall());

  // ---- 深层梦境 ----
  EventBus.on('deepDream:enter', (level) => {
    showDeepDreamTransition(level);
    updateDeepHUD();
  });
  EventBus.on('deepDream:exit', () => {
    hideDeepDreamTransition();
    updateDeepHUD();
  });
  EventBus.on('deepDream:reward', (data) => {
    const lv = data.level || {};
    toggleDeepAtmosphere(true);
    pushDreamToast('🎁 ' + (lv.name || '深层梦境') + ' 通关', (data.got || []).join('　'), 'gold', 6);
    updateDeepHUD();
  });
  // 波次推进时刷新深层进度点
  EventBus.on('dream:waveStart', () => { if (typeof DeepDream !== 'undefined' && DeepDream.isActive()) updateDeepHUD(); });
  EventBus.on('dream:waveEnd', () => { if (typeof DeepDream !== 'undefined' && DeepDream.isActive()) updateDeepHUD(); });

  // ---- 隐藏旋律 ----
  EventBus.on('sound:secretMelody', (mel) => {
    pushDreamToast((mel.icon || '🎵') + ' 发现旋律 · ' + mel.name, (mel.story || '') + (mel.hint ? '\n线索：' + mel.hint : ''), '', 7);
  });
  // 只听见残留的声音；战场里的梦魇不会因为回答而消失或狂暴。
  EventBus.on('mercy:start', (data) => showMercyDialog(data));

  // ---- 梦境日记 ----
  EventBus.on('diary:add', () => { /* 日记面板打开时才渲染，无需实时刷新 */ });

  console.log('[DreamUI] 事件监听已初始化');
}

/* ============================================================
 *  沉浸层辅助：暂停 / 提示 / 深层 HUD
 * ============================================================ */

/** 剧情是否由本层暂停了游戏（用于恢复时避免覆盖玩家手动暂停） */
let _storyPausedByUI = false;

/** 剧情阅读时暂停游戏（仅当游戏正在进行） */
function _pauseForStory() {
  if (!StoryFlow.allowed()) return;
  if (typeof G === 'undefined' || typeof paused === 'undefined') return;
  if (G.over || paused) return;
  paused = true;
  _storyPausedByUI = true;
  const btn = $('btnPause');
  if (btn) btn.textContent = '▶';
}

/** 剧情结束：只在「是本层暂停的」情况下恢复 */
function _resumeAfterStory() {
  if (!_storyPausedByUI) return;
  _storyPausedByUI = false;
  // 菜单/结算已接管画面或对局已结束时，不要把模拟解回运行态（否则游戏会在菜单底下继续跑）
  if (typeof G !== 'undefined' && G && G.over) return;
  const ov = $('overlay');
  if (ov && ov.style.display === 'flex') return;
  paused = false;
  const btn = $('btnPause');
  if (btn) btn.textContent = '⏸';
}

/**
 * 右下角梦境提示（toast）
 * @param {string} title - 标题
 * @param {string} body - 正文（支持 \n）
 * @param {string} [tone] - '' | 'gold' | 'green' | 'red'
 * @param {number} [secs] - 停留秒数（默认 4.5）
 */
function pushDreamToast(title, body, tone, secs) {
  const box = $('dreamToast');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'dream-toast' + (tone ? ' ' + tone : '');
  el.innerHTML = '<div class="tt"></div><div class="tb"></div>';
  el.querySelector('.tt').textContent = title || '';
  el.querySelector('.tb').textContent = body || '';
  box.appendChild(el);
  while (box.children.length > 4) box.removeChild(box.firstChild);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 420);
  }, Math.max(1500, (secs || 4.5) * 1000));
}

/**
 * 深层梦境氛围（遮罩 + 暗角 + 顶部横幅）
 * @param {boolean} on - 是否处于深层
 */
function toggleDeepAtmosphere(on) {
  ['deepDreamOverlay', 'deepDreamVignette'].forEach(id => {
    const el = $(id);
    if (!el) return;
    if (on) { el.style.display = ''; el.classList.add('on'); }
    else { el.classList.remove('on'); el.style.display = 'none'; }
  });
}

/** 刷新深层梦境 HUD 横幅（名称 / 进度点 / 目标） */
function updateDeepHUD() {
  const banner = $('deepBanner');
  if (!banner) return;
  const active = typeof DeepDream !== 'undefined' && DeepDream.isActive();
  if (!active) {
    banner.classList.remove('show');
    banner.style.display = 'none';
    toggleDeepAtmosphere(false);
    return;
  }
  const prog = DeepDream.getProgress();
  const lv = (prog && prog.level) || DeepDream.getCurrentLevel() || {};
  toggleDeepAtmosphere(true);
  const ico = banner.querySelector('.db-ico');
  const name = banner.querySelector('.db-name');
  const dots = banner.querySelector('.db-dots');
  const goal = banner.querySelector('.db-goal');
  if (ico) ico.textContent = lv.icon || '🕳️';
  if (name) name.textContent = lv.name || '深层梦境';
  if (dots) {
    const total = (prog && prog.total) || lv.duration || 3;
    const cur = (prog && prog.wave) || 1;
    let html = '';
    for (let i = 0; i < total; i++) html += '<i class="db-dot' + (i < cur ? ' on' : '') + '"></i>';
    dots.innerHTML = html;
  }
  if (goal) {
    const g = lv.goal || '';
    goal.textContent = g ? ('目标：' + g) : '';
    goal.title = (lv.rules || '') ? ('规则：' + lv.rules) : '';
  }
  banner.style.display = 'flex';
  requestAnimationFrame(() => banner.classList.add('show'));
}

// === 剧情对话框（沉浸版）===
let storyQueue = [];
let currentStory = null;
let storyTyping = false;
let _storyTimer = null;
let _storyAutoNext = null;

// 角色配置：颜色 + 头像 + 氛围光
// 唯一真相来源是 story.js 的 STORY_CHARACTERS（这里按「剧中人名」建索引），
// 找不到的名字才落回下面的兜底表，避免两处配色打架。
const STORY_SPEAKERS = (function () {
  const table = {
    '旁白':   { color: '#94a3b8', icon: '📖', glow: 'rgba(148,163,184,.12)' },
    '???':    { color: '#c77dff', icon: '👁️', glow: 'rgba(199,125,255,.15)' },
    '梦魇':   { color: '#ef4444', icon: '💀', glow: 'rgba(239,68,68,.12)' },
    '你':     { color: '#e2e8f0', icon: '🛏️', glow: 'rgba(226,231,240,.08)' },
    '系统':   { color: '#7dd3fc', icon: '🖥️', glow: 'rgba(125,211,252,.12)' },
  };
  if (typeof STORY_CHARACTERS !== 'undefined' && STORY_CHARACTERS) {
    Object.keys(STORY_CHARACTERS).forEach(k => {
      const c = STORY_CHARACTERS[k];
      if (!c || !c.name) return;
      table[c.name] = {
        color: c.color || '#c4b5fd',
        icon: c.icon || '💬',
        glow: c.glow || 'rgba(167,139,250,.12)',
        desc: c.desc || '',
      };
    });
  }
  return table;
})();

function showStoryDialog(data, reserved) {
  if (!data || !G || G.over || !StoryFlow.begin(data, reserved)) return;
  if (typeof WatchUI !== 'undefined') WatchUI.close();
  if (typeof TouchControls !== 'undefined' && TouchControls.sheetOpen()) TouchControls.closeSheet();
  const panel = $('storyDialog');
  // 空数据直接忽略：undefined 进队列会在 _processStoryQueue 里抛错，
  // 面板停在 display:flex 且再也不会走 hideStoryDialog → 暂停无人恢复
  if (!panel) { StoryFlow.skip(data); return; }
  // A chapter title must not cover the opening frames (e.g. W55). Hand the
  // existing reading pause directly to the scene, without a live battle frame.
  if (_actTimer || _actHideTimer) _clearActCard();
  if (_fwCrashTimer) hideFakeCrash(true); // W30: hand off at the normal 800 ms cue
  if (_deepTransTimer) hideDeepDreamTransition(true);
  storyQueue.push(data);
  if (_firstRunSession && !_firstRunSession.entry && !currentStory) return;
  if (!storyTyping && panel.style.display !== 'flex') _processStoryQueue();
  else if ((data.choices?.length || StoryFlow.key(data).startsWith('wave:')) && panel.dataset.inputLocked !== 'true') {
    // A nonblocking line can still be on screen when a mandatory scene
    // arrives. Pause immediately, before a late boss timer can overtake it.
    panel.dataset.inputLocked = 'true';
    if (!_storyReturnFocus && document.activeElement && !panel.contains(document.activeElement)) _storyReturnFocus = document.activeElement;
    _pauseForStory();
    $('storyText')?.focus?.({preventScroll:true});
  }
}

/** 自动播放被浏览器拦截时给一个点击重试入口；始终静音，不暴露解除静音的控件。 */
function _showStoryVideoFallback(box, video, slot, canRetry) {
  if (!box || !video || !box.contains(video)) return;
  const old = box.querySelector('.story-media-fallback');
  if (old) old.remove();
  const fallback = document.createElement(canRetry ? 'button' : 'div');
  fallback.className = 'story-media-fallback';
  if (canRetry) {
    fallback.type = 'button';
    fallback.textContent = '▶ 点击播放静音镜头';
    fallback.onclick = () => {
      fallback.remove();
      try {
        const playback = video.play();
        if (playback && playback.catch) playback.catch(() => _showStoryVideoFallback(box, video, slot, false));
      } catch (e) { _showStoryVideoFallback(box, video, slot, false); }
    };
  } else {
    fallback.textContent = '镜头暂不可用，文字记录仍可继续。';
    box.dataset.unavailable = 'true';
    if (box === $('storyMedia') && $('storyReading')) delete $('storyReading').dataset.film;
  }
  fallback.setAttribute('aria-label', (slot.title || '剧情镜头') + '播放状态');
  box.appendChild(fallback);
}

/** 公用静音播放器：剧情框和通关结尾都按需加载，失败时仍保留文字结局。 */
function _mountStoryVideo(box, slot) {
  if (!StoryFlow.allowed()) return;
  if (!box || !slot || typeof slot.video !== 'string' || !slot.video.trim()) return null;
  const source = slot.video.trim();
  const poster = typeof slot.poster === 'string' ? slot.poster.trim() : '';
  if (poster) {
    const image = document.createElement('img');
    image.className = 'story-media-poster';
    image.src = poster;
    image.alt = (slot.title || '剧情镜头') + '画面';
    image.onerror = () => { image.hidden = true; };
    box.appendChild(image);
  }
  const video = document.createElement('video');
  video.className = 'story-media-video';
  video.muted = true;
  video.defaultMuted = true;
  video.volume = 0;
  video.autoplay = true;
  video.controls = false;
  video.playsInline = true;
  video.preload = 'metadata';
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-label', slot.title || '剧情视频');
  if (poster) video.poster = poster;
  video.src = source;
  video.onerror = () => {
    if (!box.contains(video)) return;
    clearTimeout(video._fallbackTimer);
    video.hidden = true;
    _showStoryVideoFallback(box, video, slot, false);
  };
  video.onplaying = () => {
    clearTimeout(video._fallbackTimer);
    delete box.dataset.unavailable;
    if (box === $('storyMedia') && $('storyReading')) $('storyReading').dataset.film = 'true';
    const fallback = box.querySelector('.story-media-fallback');
    if (fallback) fallback.remove();
  };
  box.appendChild(video);
  // A stalled connection may never reject play(); keep the text route visible.
  video._fallbackTimer = setTimeout(() => {
    if (box.contains(video) && video.readyState < 2) _showStoryVideoFallback(box, video, slot, true);
  }, 6000);
  try {
    const playback = video.play();
    if (playback && playback.catch) playback.catch(() => _showStoryVideoFallback(box, video, slot, !video.hidden));
  } catch (e) { _showStoryVideoFallback(box, video, slot, !video.hidden); }
  return video;
}

/** 可选剧情视频：素材缺失、解码失败或浏览器不支持时，文字剧情照常播放。 */
function _renderStoryMedia(data) {
  const box = $('storyMedia');
  if (!box) return;
  _clearStoryMedia();
  const slots = typeof STORY_VIDEO_SLOTS !== 'undefined' ? STORY_VIDEO_SLOTS : null;
  const slot = slots && data && data.sceneId ? slots[data.sceneId] : null;
  if (!slot || (!slot.video && !slot.poster)) return;

  box.style.display = 'block';
  if ($('storyReading')) $('storyReading').dataset.film = 'true';
  box.setAttribute('aria-label', slot.title || '剧情镜头');
  _mountStoryVideo(box, slot);
}

function _clearStoryMedia() {
  const box = $('storyMedia');
  if (!box) return;
  const video = box.querySelector('video');
  if (video) {
    clearTimeout(video._fallbackTimer);
    video.onerror = null;
    video.onplaying = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  while (box.firstChild) box.removeChild(box.firstChild);
  box.style.display = 'none';
  delete box.dataset.unavailable;
  if ($('storyReading')) delete $('storyReading').dataset.film;
  box.removeAttribute('aria-label');
}

// Optional close-ups reuse the reading pause, never the combat canvas. All
// positions are integers in StoryProps. Playback, sound and timers are optional.
function _cupIllustration(position) {
  const cups = [0, 1, 2].map((i) => '<g transform="translate(' + (33+i*56) + ' 58)">' +
    '<ellipse rx="22" ry="7" cy="27" fill="#101f25"/><path d="M12 -7 C32 -13 32 14 14 13" fill="none" stroke="#bfbca3" stroke-width="4"/>' +
    '<path d="M-18 -12 L-14 21 Q0 27 14 21 L18 -12Z" fill="' + ['#b9b6a0','#9ebcba','#dfc085'][i] + '"/>' +
    '<ellipse rx="18" ry="6" cy="-12" fill="#535d56" stroke="#e4d7ad" stroke-width="3"/>' +
    '<path d="M-12 -3L-10 14" stroke="#fffbd4" opacity=".45" stroke-width="3"/></g>').join('');
  const cup = '<g transform="translate(' + (position?'233 63':'293 35') + ') rotate(' + ((position-1)*90) + ')">' +
    '<path d="M19 -7 C40 -9 40 9 19 7" stroke="#ead9b1" stroke-width="5" fill="none"/>' +
    '<circle r="21" fill="#dcc9a5"/><circle r="17" fill="#675e4f"/>' +
    '<path d="M6 -19 A20 20 0 1 1 -6 -19" fill="none" stroke="#709fbe" stroke-width="4"/>' +
    '<path d="M-5 -21 L0 -14 L5 -21" fill="#1b3036"/>' + (position
      ? '<ellipse rx="5" ry="3" cy="4" cx="-5" fill="#a39677"/>'
      : '<circle r="16" fill="#c0b69b"/><circle r="11" fill="#aa9577" stroke="#e1d4ae" stroke-width="3"/>') + '</g>';
  return '<svg viewBox="0 0 334 112" aria-hidden="true">' +
    '<rect width="334" height="112" rx="6" fill="#132e39"/><path d="M0 56H334V111H0Z" fill="#614e3e"/>' +
    '<path d="M0 58H334 M0 98H334 M164 0V57" stroke="#947a55" stroke-width="3"/>' +
    '<path d="M31 5l-5 13m26 7l-4 9m41-29l-8 19m58-20l-6 17m62-12l-4 11m49-15l-6 18m42-19l-5 13" stroke="#74a7b5" stroke-width="2"/>' +
    cups + '<circle cx="233" cy="63" r="25" fill="none" stroke="#eadfb7" stroke-width="2" stroke-dasharray="5 2"/>' +
    '<path d="M228 91l5 6 5-6" fill="none" stroke="#8dcced" stroke-width="4"/>' + cup + '</svg>';
}

function _clockIllustration(position) {
  const ticks = Array.from({length:60}, (_, i) =>
    '<path d="M0 -46v' + (i%5?3:7) + '" stroke-width="' + (i%5?1:2) + '" transform="rotate(' + 6*i + ')"/>').join('');
  return '<svg viewBox="0 0 112 112" aria-hidden="true"><g transform="translate(56 56)">' +
    '<circle r="53" fill="#162d34" stroke="#997b4c" stroke-width="3"/><circle r="48" fill="#ede1bc"/>' +
    '<g stroke="#78644c">' + ticks + '</g><path d="M0 0L26 1" stroke="#524638" stroke-width="4"/>' +
    '<path d="M0 0V-36" transform="rotate(42)" stroke="#524638" stroke-width="3"/>' +
    '<path d="M0 -46V-33" transform="rotate(84)" stroke="#ae452e" stroke-width="4"/>' +
    '<path d="M0 0V-43" transform="rotate(' + 6*position + ')" stroke="#216879" stroke-width="2.5"/>' +
    '<circle r="4" fill="#725836"/><text x="0" y="25" text-anchor="middle" font-size="10" fill="#384746" font-family="monospace">03:07</text></g></svg>';
}

function _tapeIllustration(position, done) {
  const wave = [2,5,8,3,4,8,7,4,5,2,4,9,11,4,6,7,3,4,2,7,9,12,4,6,1,2,1,3,1,2,3,2,5,12,8,16,10,22,14,11,7,13,10,12,5,4,6,9,7,12,6,10,17,8,10,5,6,11,8,7,9,6,4,6];
  const bars = wave.map((v,i) => '<path d="M' + (12+4*i) + ' ' + (34-v) + 'v' + (v*2) + '" stroke="' +
    (i<32 ? '#8eb4b7' : done ? '#efc381' : '#41595c') + '" stroke-width="2"/>').join('');
  const x = 12 + (position-415)*32;
  return '<svg viewBox="0 0 280 70" aria-hidden="true"><rect width="280" height="70" rx="5" fill="#10252b"/>' +
    '<path d="M12 34H268" stroke="#496a6c"/>' + bars +
    '<path d="M140 5V65" stroke="#fcda88" stroke-dasharray="3 3"/><path d="M' + x + ' 8V61" stroke="#f3e7bd" stroke-width="2"/>' +
    '<path d="M' + (x-4) + ' 5h8l-4 5Z" fill="#f3e7bd"/></svg>';
}

function _closeStoryInspect() {
  const panel = $('storyDialog'), box = $('storyInspect'), open = $('storyInspectOpen');
  if (panel) delete panel.dataset.inspecting;
  if (box) { box.hidden = true; box.innerHTML = ''; box.onkeydown = null; }
  if (open) { open.hidden = true; open.onclick = null; }
}

function _offerStoryInspect(data) {
  const state = StoryProps.get(data), button = $('storyInspectOpen'), run = G;
  if (!button || !state) return;
  button.hidden = false;
  button.textContent = (state.done ? '再看一眼 · ' + StoryProps.defs[data.wave].name
    : data.inspectLabel || '可选观察 · ' + StoryProps.defs[data.wave].name) + ' ›';
  button.onclick = () => {
    if (G === run && currentStory === data && StoryProps.get(data)) _openStoryInspect(data);
  };
}

function _openStoryInspect(data) {
  const run = G, panel = $('storyDialog'), box = $('storyInspect'), wave = data.wave;
  if (!box || !panel || !StoryProps.get(data)) return;
  const spec = StoryProps.defs[wave], cup = wave === 5, clock = wave === 19;
  const heading = cup ? '三只杯子围着一圈干掉的水痕。窗边的第四只，少了一小块。'
    : clock ? '纸上的两根针可以分开。屋里的钟停了，但有人还在记时。'
      : '透明窗里的磁带还在转。有人在进度条上留了一道细细的刻痕。';
  const hint = cup ? '把蓝边杯放回空圈，再把缺口对准圈下的蓝痕。'
    : clock ? '拖动蓝针，或用进退按钮，让描图纸上的时间对上手表。'
      : '把白线移到 06:59，再按「试听这里」。';
  const direction = cup ? ['向左转','向右转'] : clock ? ['退一分','进一分'] : ['退一秒','进一秒'];
  panel.dataset.inspecting = String(wave);
  panel.scrollTop = 0;
  box.hidden = false;
  box.innerHTML = '<header><b id="storyInspectName">' + spec.name + '</b><button type="button" id="storyInspectBack">返回对话</button></header>' +
    '<p>' + heading + '</p><div class="story-object"><div id="storyPropDrawing"></div>' +
    '<output id="storyPropReading"></output></div>' +
    (wave === 52 ? '<input id="storyPropTape" type="range" min="415" max="423" step="1" aria-label="录音位置"/>' : '') +
    '<div class="story-prop-buttons"><button type="button" id="storyPropLeft">' + direction[0] + '</button>' +
    (clock ? '' : '<button type="button" id="storyPropAct">' + (cup ? '放入空圈' : '试听这里') + '</button>') +
    '<button type="button" id="storyPropRight">' + direction[1] + '</button></div>' +
    '<p role="status" aria-live="polite" id="storyPropCaption"></p>' +
    '<details class="story-prop-hint"><summary>需要一点提示</summary><p>' + hint + '</p></details>';
  const back = $('storyInspectBack'), drawing = $('storyPropDrawing'), reading = $('storyPropReading');
  const caption = $('storyPropCaption'), left = $('storyPropLeft'), right = $('storyPropRight');
  const hintBox = box.querySelector('.story-prop-hint');
  const action = clock ? null : $('storyPropAct'), tape = wave === 52 ? $('storyPropTape') : null;
  const alive = () => G === run && currentStory === data && !box.hidden && back === $('storyInspectBack');
  const exit = () => {
    if (!alive()) return;
    _closeStoryInspect();
    _offerStoryInspect(data);
    $('storyInspectOpen').focus?.();
  };
  back.onclick = exit;
  box.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exit(); } };
  let paintedPosition = null, paintedDone = null, paintedPreview = null;
  function paint(state, preview) {
    const {position:p, done} = state;
    if (p === paintedPosition && done === paintedDone && preview === paintedPreview) return;
    const redraw = p !== paintedPosition || done !== paintedDone;
    paintedPosition = p; paintedDone = done; paintedPreview = preview;
    const stamp = clock ? '03:' + String(p).padStart(2,'0') : String(Math.floor(p/60)).padStart(2,'0') + ':' + String(p%60).padStart(2,'0');
    if (redraw) drawing.innerHTML = cup ? _cupIllustration(p) : clock ? _clockIllustration(p) : _tapeIllustration(p,done);
    reading.textContent = cup ? ['第四个圈空着','缺口朝上','缺口向右','缺口朝下','缺口向左'][p]
      : clock ? '描图纸 ' + stamp + ' ｜ 手表 03:14' : (done ? '06:59 → 07:00 …' : stamp + ' ／ 标记 06:59');
    if (clock) {
      drawing.setAttribute('aria-valuenow',p);
      drawing.setAttribute('aria-valuetext',stamp);
    }
    if (tape) {
      tape.value = p; tape.disabled = done; tape.setAttribute('aria-valuetext',stamp);
    }
    left.disabled = done || (cup ? p === 0 : p === spec.min);
    right.disabled = done || (cup ? p === 0 : p === spec.max);
    if (action) action.hidden = cup && p > 0;
    if (done && tape) action.textContent = '再听一遍';
    hintBox.hidden = done;
    if (done && hintBox.open) hintBox.open = false;
    caption.dataset.observed = String(done);
    if (cup) caption.textContent = done ? '蓝边杯挨着另外三只，缺口恰好对上那道蓝痕。'
      : p ? '蓝痕在最下边。缺口还差一点，再转转。' : '三只杯子挨在一起。蓝边的那只，靠在窗框旁。';
    else if (clock) caption.textContent = done ? '两行字隔了七分钟。挂钟没走，写字的人看的是自己的手表。'
      : '两根针相隔 ' + (p-7) + ' 格。黑针是停电的时刻，蓝针只在纸上走。';
    else caption.textContent = done ? '〔雨声变轻，磁带还在转〕过了七分钟，后面还有一段。'
      : preview ? (p < spec.target ? '〔雨点敲窗〕还早一点，往后找。' : '〔带子沙沙响〕退回白线经过虚线的地方。')
        : p === spec.target ? '白线和虚线重合了。按“试听这里”。' : '移动白线，或用下方按钮逐秒寻找。';
  }
  function move(value, preview = false) {
    if (!alive()) return;
    const before = StoryProps.get(data);
    if (!before) return;
    const state = StoryProps.move(data,value,preview);
    paint(state,preview);
    if (typeof SFX !== 'undefined' && SFX.on) {
      if (tape && preview) {
        SFX.noise(.48,.08,1350,'ui');
        if (state.done) SFX.noise(.35,.04,950,'ui',.38);
      } else if (cup && state.position !== before.position) {
        SFX.tone(before.position ? 468 : 355,.11,'sine',.055,-46,'ui');
      } else if (clock && state.position !== before.position) {
        SFX.tone(210,.04,'triangle',.03,-30,'ui');
      }
    }
    // Keep the next usable control under the keyboard after a step hides the
    // focused button. Never close automatically or require sound to solve it.
    if (state.done && !before.done) {
      caption.tabIndex = -1; caption.focus?.();
    } else if (cup && !before.position && state.position) right.focus?.();
  }
  function step(n) {
    if (!alive()) return;
    const p = StoryProps.get(data)?.position;
    if (Number.isInteger(p)) move(cup ? (p-1+n+4)%4+1 : Math.max(spec.min,Math.min(spec.max,p+n)));
  }
  left.onclick = () => step(-1); right.onclick = () => step(1);
  if (action) action.onclick = () => move(cup ? 1 : +tape.value,true);
  if (tape) tape.oninput = () => move(+tape.value);
  if (clock) {
    drawing.setAttribute('role','slider'); drawing.tabIndex = 0;
    drawing.setAttribute('aria-label','蓝色分针'); drawing.setAttribute('aria-valuemin',spec.min);
    drawing.setAttribute('aria-valuemax',spec.max);
    drawing.onkeydown = e => {
      if (['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'Home' || e.key === 'End') move(e.key === 'Home' ? spec.min : spec.max);
        else step(['ArrowLeft','ArrowDown'].includes(e.key) ? -1 : 1);
      }
    };
    const turn = e => {
      const bounds = drawing.getBoundingClientRect();
      const x = (e.clientX-bounds.left)/bounds.width-.5, y = (e.clientY-bounds.top)/bounds.height-.5;
      if (x*x+y*y < .012 || x < 0) return;
      move(Math.round(Math.atan2(x,-y)*30/Math.PI));
    };
    drawing.onpointerdown = e => {
      if (e.button !== 0 || !e.isPrimary) return;
      drawing.setPointerCapture(e.pointerId); turn(e);
    };
    drawing.onpointermove = e => { if (drawing.hasPointerCapture(e.pointerId)) turn(e); };
  }
  const state = StoryProps.get(data);
  paint(state,false);
  (state.done ? back : cup ? (state.position ? right : action) : clock ? drawing : tape).focus?.({preventScroll:true});
}

// A single reading viewport owns the long text and the optional film.
// Controls remain outside it, so enlarging text never hides the last answer.
let _storyReadingObserver = null;
function _storyScrollCue() {
  const reading = $('storyReading'), cue = $('storyScrollCue');
  if (!reading || !cue) return;
  const overflow = reading.scrollHeight - reading.clientHeight;
  cue.hidden = !currentStory || !(overflow > 1);
  if (!cue.hidden) cue.textContent = overflow - reading.scrollTop > 2
    ? (document.body.classList.contains('phone-ui') ? '↓ 还有下文 · 向上滑动' : '↓ 还有下文 · 滚动或按 ↓')
    : '↑ 已读到末尾 · 向上回看';
}
function _observeStoryReading() {
  const reading = $('storyReading');
  if (!reading) return;
  _storyReadingObserver?.disconnect();
  reading.scrollTop = 0;
  reading.onscroll = _storyScrollCue;
  if (typeof ResizeObserver === 'function') {
    _storyReadingObserver = new ResizeObserver(_storyScrollCue);
    for (const el of [reading, $('storyText'), $('storyEcho'), $('storyMedia')]) if (el) _storyReadingObserver.observe(el);
  }
  _storyScrollCue();
}
let _storyReturnFocus = null;
// Native controls retain their keyboard defaults. Only the active, blocking
// dialog owns Tab so a space/Enter cannot silently buy or use a battle item.
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const panel = $('storyDialog');
  if (panel?.dataset.inputLocked !== 'true') return;
  const items = [...panel.querySelectorAll('button:not(:disabled),input:not(:disabled),summary,[tabindex="0"]')]
    .filter(el => el.getClientRects().length && !el.hidden);
  if (!items.length) return;
  const first = items[0], last = items.at(-1), active = document.activeElement;
  if (e.shiftKey && (active === first || !items.includes(active))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (active === last || !items.includes(active))) { e.preventDefault(); first.focus(); }
}, true);

function _processStoryQueue() {
  // A queued introduction becomes stale if the boss has already fallen.
  if (G?.finalTransition) storyQueue = storyQueue.filter(row => !row.bossIntro);
  // Once the earned finite victory is waiting for its final answer, do not
  // layer a late intro from the defeated boss over that answer or the result.
  if (G?.mode !== 'unlimited' && G?.finalTransition?.ready && currentStory &&
      StoryFlow.key(currentStory) === 'wave:60' && StoryFlow.state().events['wave:60']?.status !== 'pending') {
    hideStoryDialog(); return;
  }
  if (!storyQueue.length) { hideStoryDialog(); return; }
  const data = storyQueue.shift();
  currentStory = data;
  if (!StoryFlow.allowed()) { StoryFlow.skip(data); _processStoryQueue(); return; }
  const panel = $('storyDialog');
  if (!panel) return;
  _closeStoryInspect();
  panel.style.display = 'flex';
  panel.scrollTop = 0;
  if (typeof Music !== 'undefined') Music.setDucking(true);
  // 所有主线、选择与视频都暂停战斗；普通无选项的战场台词照常播放。
  const hasChoices = !!(data.choices && data.choices.length);
  const mediaSlots = typeof STORY_VIDEO_SLOTS !== 'undefined' ? STORY_VIDEO_SLOTS : null;
  const mediaSlot = mediaSlots && data && data.sceneId ? mediaSlots[data.sceneId] : null;
  const hasVideo = !!(mediaSlot && typeof mediaSlot.video === 'string' && mediaSlot.video.trim());
  if (hasChoices || hasVideo || StoryFlow.key(data).startsWith('wave:') || panel.dataset.inputLocked === 'true') {
    if (!_storyReturnFocus && document.activeElement && !panel.contains(document.activeElement)) _storyReturnFocus = document.activeElement;
    panel.dataset.inputLocked = 'true';
    _pauseForStory();
  } else {
    delete panel.dataset.inputLocked;
  }
  // 暗角效果
  const vig = $('storyVignette');
  if (vig) { vig.style.display = ''; requestAnimationFrame(() => vig.style.opacity = '1'); }
  // 角色氛围
  const sp = STORY_SPEAKERS[data.speaker] || STORY_SPEAKERS['???'];
  panel.style.setProperty('--sp-c', sp.color || '#a78bfa');
  panel.style.setProperty('--sp-glow', sp.glow || 'rgba(167,139,250,.16)');
  const spEl = $('storySpeaker');
  const avatar = $('storyAvatar');
  const storyMeta = $('storyMeta');
  if (avatar) {
    if (typeof UiArt !== 'undefined') avatar.innerHTML = UiArt.character(data.speaker);
    else avatar.textContent = sp.icon || '◌';
    avatar.style.setProperty('--sp-c', sp.color || '#a78bfa');
    avatar.style.setProperty('--sp-glow', sp.glow || 'rgba(167,139,250,.35)');
    avatar.setAttribute('aria-label', (data.speaker || '未知声音') + '的头像');
  }
  const act=StoryPresentation.forDialog(data),rail=$('storyArc');
  panel.style.setProperty('--story-accent',act?act.accent:'#c9b77f');
  panel.style.setProperty('--story-ground',act?act.ground:'#20363d');
  if(act)panel.dataset.storyAct=act.id;else delete panel.dataset.storyAct;
  if(rail){
    rail.hidden=!act;
    rail.innerHTML=act?['I','II','III','IV','V'].map((label,i)=>'<span aria-hidden="true" data-stage="'+(i<act.index?'past':i===act.index?'current':'later')+'">'+label+'</span>').join(''):'';
    rail.setAttribute('aria-label',act?'主线第'+(act.index+1)+'幕，共5幕':'主线章节');
  }
  if (storyMeta) storyMeta.textContent = [act?act.title:data.actTitle, data.wave ? '第' + data.wave + '波' : '梦境记录 · 未知时间'].filter(Boolean).join(' / ');
  if (spEl) {
    spEl.textContent = data.speaker || '???';
    spEl.style.color = sp.color;
  }
  panel.classList.toggle('narration', data.speaker === '旁白');
  // 氛围光
  const deco = panel.querySelector('.story-deco');
  if (deco) deco.style.background = 'linear-gradient(90deg,' + sp.glow + ',transparent)';
  // 角色小档案（来自 story.js，沉浸感：说话的人是谁）
  if (deco && sp.desc) deco.title = (data.speaker || '') + '：' + sp.desc;
  const textEl = $('storyText'), echo = $('storyEcho');
  if (echo) { echo.textContent = StoryFlow.echo(data); echo.hidden = !echo.textContent; }
  _renderStoryMedia(data);
  textEl.textContent = '';
  textEl.scrollTop = 0;
  const choicesEl = $('storyChoices');
  choicesEl.innerHTML = '';
  choicesEl.style.display = '';
  const nextEl = $('storyNext');
  nextEl.style.display = hasChoices ? 'none' : '';
  storyTyping = true;
  _observeStoryReading();
  textEl.classList.add('typing');

  // 打字机效果
  const text = data.text || '';
  let i = 0;
  if (_storyTimer) { clearInterval(_storyTimer); _storyTimer = null; }
  _storyTimer = setInterval(() => {
    if (i < text.length) {
      textEl.textContent += text[i++];
      // The reader owns the scroll position, including during typewriter playback.
    } else {
      clearInterval(_storyTimer); _storyTimer = null;
      storyTyping = false;
      textEl.classList.remove('typing');
      if (hasChoices) _renderStoryChoices(data);
      else nextEl.style.display = '';
    }
  }, 32);

  const finishTyping = () => {
    if (storyTyping) {
      clearInterval(_storyTimer); _storyTimer = null;
      storyTyping = false;
      textEl.classList.remove('typing');
      textEl.textContent = text;
      textEl.scrollTop = 0;
      if (hasChoices) _renderStoryChoices(data);
      else nextEl.style.display = '';
      return true;
    }
    return false;
  };
  const run = G, skipEl = $('storySkip');
  if (skipEl) {
    skipEl.hidden = false;
    skipEl.onclick = ev => {
      if (G !== run || data !== currentStory || panel.dataset.inspecting || ev?.detail > 1) return;
      StoryFlow.skip(data);
      _processStoryQueue();
    };
  }
  textEl.title = '点击或按回车显示完整对话';
  textEl.onclick = () => { if (G === run && data === currentStory) finishTyping(); };
  textEl.onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); textEl.onclick(); return; }
    const reading = $('storyReading');
    if (!reading) return;
    const page = Math.max(44,reading.clientHeight-32), y = reading.scrollTop;
    const to = {ArrowDown:y+36,ArrowUp:y-36,PageDown:y+page,PageUp:y-page,Home:0,End:reading.scrollHeight}[e.key];
    if (Number.isFinite(to)) { e.preventDefault(); e.stopPropagation(); reading.scrollTop = to; }
  };
  if (panel.dataset.inputLocked === 'true') textEl.focus?.({preventScroll:true});
  nextEl.onclick = () => {
    if (G !== run || data !== currentStory || hasChoices) return;
    if (!finishTyping()) { StoryFlow.acknowledge(data); _processStoryQueue(); }
  };
}

/** 渲染回答；不从选项文本推断任何战斗效果。 */
function _renderStoryChoices(data) {
  const box = $('storyChoices');
  const nextEl = $('storyNext');
  if (!box) return;
  _offerStoryInspect(data);
  const run = G;
  box.style.display = '';
  box.scrollTop = 0;
  box.innerHTML = data.choices.map((c, idx) =>
    '<button class="story-choice" data-idx="' + idx + '">' + (c.text || '…') + '</button>'
  ).join('');
  if (nextEl) nextEl.style.display = 'none';
  box.querySelectorAll('.story-choice').forEach(btn => {
    btn.onclick = () => {
      if (G !== run || currentStory !== data || $('storyDialog').dataset.inspecting) return;
      const choice = data.choices[+btn.dataset.idx];
      _applyStoryChoice(choice, data);
    };
  });
}

// Only the visible scene can accept a click; stale detached buttons from a
// different queue or run must not answer on the player's behalf.
function _applyStoryChoice(choice, data) {
  if (!choice || data !== currentStory || !StoryFlow.settle(data, choice, 'manual')) return;
  _closeStoryInspect();
  if ($('storySkip')) { $('storySkip').hidden = true; $('storySkip').onclick = null; }
  _showChoiceResult(choice.effect || '你点了点头。', 4600);
}

/** 展示选择结果，并自动/手动继续对话 */
function _showChoiceResult(line, autoMs) {
  const box = $('storyChoices');
  const nextEl = $('storyNext');
  if (box) {
    box.innerHTML = '<div class="story-result" role="status"></div>';
    box.querySelector('.story-result').textContent = line;
    box.style.display = '';
  }
  const run = G, data = currentStory;
  const advance = () => {
    if (G !== run || currentStory !== data) return;
    clearTimeout(_storyAutoNext);
    _processStoryQueue();
  };
  if (nextEl) {
    nextEl.style.display = '';
    nextEl.onclick = advance;
    nextEl.focus?.();
  }
  clearTimeout(_storyAutoNext);
  _storyAutoNext = setTimeout(advance, autoMs || 4600);
}

function hideStoryDialog() {
  currentStory = null;
  _storyReadingObserver?.disconnect(); _storyReadingObserver = null;
  if ($('storyReading')) $('storyReading').onscroll = null;
  if ($('storyScrollCue')) $('storyScrollCue').hidden = true;
  _closeStoryInspect();
  const echo = $('storyEcho');
  if (echo) { echo.hidden = true; echo.textContent = ''; }
  if ($('storyText')) { $('storyText').onclick = null; $('storyText').onkeydown = null; }
  if ($('storyNext')) $('storyNext').onclick = null;
  if ($('storySkip')) $('storySkip').onclick = null;
  if (_storyTimer) { clearInterval(_storyTimer); _storyTimer = null; }
  clearTimeout(_storyAutoNext);
  _clearStoryMedia();
  const panel = $('storyDialog');
  if (panel) {
    panel.style.display = 'none';
    delete panel.dataset.storyAct;if($('storyArc'))$('storyArc').hidden=true;
    panel.style.borderColor = '';
    panel.style.boxShadow = '';
    const d = panel.querySelector('.story-deco');
    if (d) { d.style.background = ''; d.title = ''; }
  }
  // 隐藏暗角
  const vig = $('storyVignette');
  if (vig) { vig.style.opacity = '0'; setTimeout(() => { if (!currentStory) vig.style.display = 'none'; }, 400); }
  storyQueue = [];
  storyTyping = false;
  if (panel) delete panel.dataset.inputLocked;
  if (typeof Music !== 'undefined') Music.setDucking(false);
  _resumeAfterStory();
  if (_storyReturnFocus?.isConnected && !G?.over && $('overlay')?.style.display !== 'flex')
    _storyReturnFocus.focus?.({preventScroll:true});
  _storyReturnFocus = null;
  const pendingFinal = G?.finalTransition;
  if (pendingFinal?.ready && !G.over) {
    // Defer until reset/newGame/applySave has had the chance to replace G.
    setTimeout(() => {
      if (G?.finalTransition === pendingFinal && !G.over && !currentStory) resolveFinalWave();
    },0);
  }
  // 剧情读完后，把排队等着的第四面墙演出放出来
  _flushPendingFourthWall();
}

// === 日记面板 ===
function showDiaryPanel() {
  const panel = $('diaryPanel');
  if (!panel) return;
  if (typeof DreamEngine !== 'undefined') {
    const snap = DreamEngine.getSnapshot();
    const rate = snap.diary ? snap.diary.completion : 0;
    const bar = $('diaryBar');
    if (bar) bar.style.width = rate + '%';
    const list = $('diaryList');
    if (list) {
      // 最新在前，便于回看刚发生的事
      const entries = (typeof DreamDiary !== 'undefined' ? DreamDiary.getEntries() : []).reverse();
      if (entries.length) {
        list.innerHTML = entries.map(e => {
          const td = DreamDiary.ENTRY_TYPES[e.type] || DreamDiary.ENTRY_TYPES.custom;
          return '<div class="diary-entry">' +
            '<div class="diary-head">' +
              '<span class="diary-badge" style="background:' + td.color + '1f;color:' + td.color + ';border:1px solid ' + td.color + '44">' + td.icon + ' ' + td.name + '</span>' +
              '<span class="diary-date">' + (e.wave ? '第 ' + e.wave + ' 波' : '梦境之外') + '</span>' +
            '</div>' +
            '<div class="diary-text"></div></div>';
        }).join('');
        // 正文用 textContent 填充，避免剧情文案里的特殊字符破坏结构
        list.querySelectorAll('.diary-entry').forEach((el, i) => {
          const t = el.querySelector('.diary-text');
          if (t && entries[i]) t.textContent = entries[i].content || '';
        });
      } else {
        list.innerHTML = '<div class="diary-entry locked">还没有任何记录…去冒险吧。</div>';
      }
    }
  }
  panel.style.display = '';
  const startPanel = $('startPanel');
  if (startPanel) startPanel.style.display = 'none';
}

// === 主线结局档案 ===
function showEndingArchive() {
  const panel = $('endingsPanel'), list = $('endingList'), progress = $('endingProgress');
  if (!panel || !list) return;
  const unlocked = new Set(META.endingIds || []);
  const count = STORY_ENDINGS.filter(ending => unlocked.has(ending.id)).length;
  if (progress) progress.textContent = count + ' / ' + STORY_ENDINGS.length + ' 段结尾已显影';
  list.innerHTML = STORY_ENDINGS.map(ending => {
    const found = unlocked.has(ending.id);
    return '<article class="ending-card' + (found ? ' revealed' : ' locked') + '" data-ending="' + ending.id + '">' +
      '<div class="ending-card-head"><b>' + (found ? ending.title : '未显影结局') + '</b><span>' + (found ? '已抵达' : '???') + '</span></div>' +
      '<p></p></article>';
  }).join('');
  list.querySelectorAll('.ending-card').forEach(card => {
    const ending = STORY_ENDINGS.find(item => item.id === card.dataset.ending);
    const body = card.querySelector('p');
    if (body) body.textContent = unlocked.has(card.dataset.ending)
      ? ending.text
      : '完成第 55 波与第 60 波的不同回答，结尾会在醒来后留存在这里。';
  });
  $('startPanel').style.display = 'none';
  panel.style.display = '';
}

// === NPC面板（人格名/职能 + 真实驻守状态） ===
function showNPCPanel() {
  const panel = $('npcPanel');
  if (!panel) return;
  if (typeof NPCGuardians !== 'undefined') {
    const list = $('npcList');
    if (list) {
      const allNPCs = NPCGuardians.NPC_DATA || [];
      const recruited = NPCGuardians.getRecruited();
      const abilityNames = { heal: '治疗', atkBoost: '攻击增幅', slowEnemy: '减速', goldGen: '产金', shield: '护盾', reveal: '侦测' };
      list.innerHTML = allNPCs.map(npc => {
        // 驻守判定必须用「定义 ID」比对实例，否则永远显示未招募
        const inst = recruited.find(n => n.def && n.def.id === npc.id);
        const dialog = (typeof NPC_DIALOG !== 'undefined') ? NPC_DIALOG.find(d => d && d.abilityId === npc.id) : null;
        const persona = (dialog && dialog.name) || '';
        const role = (dialog && dialog.role) || '';
        return '<div class="npc-card' + (inst ? ' stationed' : '') + '">' +
          '<div class="npc-avatar">' + uiIcon(npc.ability,npc.icon || '👤') + '</div>' +
          '<div class="npc-name">' + npc.name + (persona ? '<span class="npc-persona">' + persona + '</span>' : '') + '</div>' +
          '<div class="npc-role">' + (role ? role + ' · ' : '') + (abilityNames[npc.ability] || npc.ability || '') + '</div>' +
          '<div class="npc-ability">' + (npc.desc || '') +
            (dialog && dialog.stationed ? '<span class="npc-stationed">' + dialog.stationed + '</span>' : '') + '</div>' +
          (inst ? '<div class="npc-room">驻守中</div>' :
            '<div class="npc-room">' + (npc.id === 'healer_npc' ? '第 11 波自动驻守' : '居民档案 · 未驻守') + '</div>') +
          '</div>';
      }).join('');
    }
  }
  panel.style.display = '';
  const startPanel = $('startPanel');
  if (startPanel) startPanel.style.display = 'none';
}

// === 碎片画廊（卡片可点开读全文，长段落不再被 155px 卡片截断） ===
const FRAG_RARITY_NAMES = { common: '普通', rare: '稀有', epic: '史诗', legendary: '传说' };
const FRAG_RARITY_COLORS = { common: '#cbd5e1', rare: '#60a5fa', epic: '#a78bfa', legendary: '#fbbf24' };

function showFragmentGallery() {
  const panel = $('fragmentGallery');
  if (!panel) return;
  if (typeof DreamFragments !== 'undefined') {
    const defs = DreamFragments.FRAGMENT_DEFS || [];
    const collected = DreamFragments._collected;
    const list = $('fragmentList');
    const sub = panel.querySelector('.dream-panel-sub');
    const unlockedCount = defs.filter(f => collected && collected.has(f.id) && DreamFragments.isRevealed(f)).length;
    const collectedCount=defs.filter(f=>collected && collected.has(f.id)).length;
    if (sub) sub.textContent = '已收集 '+collectedCount+'/'+defs.length+' · 已显影 '+unlockedCount+' · 模糊记忆需阅读对应剧情';
    if (list) {
      list.innerHTML = defs.map(f => {
        const spoilerLocked = !DreamFragments.isRevealed(f);
        const unlocked = !spoilerLocked && !!(collected && collected.has(f.id));
        const rarity = unlocked ? DreamFragments.rarityOf(f) : 'locked';
        const rc = FRAG_RARITY_COLORS[rarity] || '#cbd5e1';
        return '<div class="fragment-card ' + rarity + '" data-id="' + f.id + '">' +
          '<div class="fico">' + uiIcon(unlocked?'gem':'lock',unlocked ? (f.icon || '💎') : '❓') + '</div>' +
          '<div class="fname">' + (unlocked ? (f.name || '') : '???') + '</div>' +
          '<div class="fdesc"></div>' +
          (unlocked
            ? '<span class="frag-rarity" style="background:' + rc + '22;color:' + rc + '">' + (FRAG_RARITY_NAMES[rarity] || rarity) + '</span>' +
              '<span class="fmore">点击读全文</span>'
            : '<span class="fmore">'+(collected && collected.has(f.id)?'已收集 · 待剧情显影':'尚未拾得')+'</span>') +
          '</div>';
      }).join('');
      // 正文用 textContent 填充（碎片文案里有引号等字符）
      const cards = list.querySelectorAll('.fragment-card');
      defs.forEach((f, i) => {
        const d = cards[i] && cards[i].querySelector('.fdesc');
        if (!d) return;
        const unlocked = !!(collected && collected.has(f.id));
        const spoilerLocked = !DreamFragments.isRevealed(f);
        d.textContent = spoilerLocked ? '记录尚未显影' : unlocked ? (f.story || f.desc || '') : '未解锁';
      });
      cards.forEach(card => {
        if (card.classList.contains('locked')) return;
        card.onclick = () => openFragmentDetail(card.dataset.id);
      });
    }
  }
  panel.style.display = '';
  const startPanel = $('startPanel');
  if (startPanel) startPanel.style.display = 'none';
}

/**
 * 打开碎片全文浮层
 * @param {string} id - 碎片 ID
 */
function openFragmentDetail(id) {
  const box = $('fragmentDetail');
  if (!box || typeof DreamFragments === 'undefined') return;
  const f = (DreamFragments.FRAGMENT_DEFS || []).find(x => x.id === id);
  if (!f) return;
  if (!DreamFragments.isRevealed(f) || !DreamFragments._collected || !DreamFragments._collected.has(id)) return;
  const rarity = DreamFragments.rarityOf(f);
  const rc = FRAG_RARITY_COLORS[rarity] || '#cbd5e1';
  box.innerHTML =
    '<div class="fd-ico"></div>' +
    '<div class="fd-name"></div>' +
    '<span class="fd-rar" style="background:' + rc + '22;color:' + rc + '">' + (FRAG_RARITY_NAMES[rarity] || rarity) + ' 记忆碎片</span>' +
    '<div class="fd-text"></div>' +
    '<button class="fd-close">关 闭</button>';
  box.querySelector('.fd-ico').textContent = f.icon || '💎';
  box.querySelector('.fd-name').textContent = f.name || '';
  box.querySelector('.fd-text').textContent = (f.story || f.desc || '') +
    (f.desc && f.story ? '\n\n—— ' + f.desc : '');
  box.querySelector('.fd-close').onclick = () => box.classList.remove('show');
  box.classList.add('show');
}

// === 第四面墙效果（引擎只广播，演出全部在这里） ===
let fourthWallActive = false;
let _fwCrashTimer = null, _fwChatTimer = null, _fwRevertTimer = null;
/** 剧情框正展示时，全屏第四面墙演出先排队（避免盖住玩家正在读的剧情与选项） */
let _fwPending = null;

/** 剧情框是否正在展示 */
function _storyPanelOpen() {
  const p = $('storyDialog');
  return !!(p && p.style.display === 'flex');
}

/**
 * 假崩溃：剧情进行中则排队，等剧情框收起再演
 * （第 30 波「最后一夜」的选择做完之后，才轮到蓝屏）
 * @param {object} [data] - { title, content }
 */
function showFakeCrash(data) {
  if (!StoryFlow.allowed()) return;
  if (_storyPanelOpen()) {
    _fwPending = data || {};
    return;
  }
  _playFakeCrash(data);
}

/** 释放排队的第四面墙演出 */
function _flushPendingFourthWall() {
  if (!StoryFlow.allowed() || G.over) return;
  if (!_fwPending) return;
  const d = _fwPending;
  _fwPending = null;
  _playFakeCrash(d);
}

/**
 * 假崩溃演出（蓝屏风格，多行文案完整展示）
 * @param {object} [data] - { title, content }
 */
function _holdFullScreenStory() {
  if (typeof WatchUI !== 'undefined') WatchUI.close();
  if (typeof TouchControls !== 'undefined' && TouchControls.sheetOpen()) TouchControls.closeSheet();
  _clearActCard();
  _pauseForStory();
  if ($('storyDialog')) $('storyDialog').dataset.inputLocked = 'true';
}
function _releaseFullScreenStory() {
  if (_fwCrashTimer || _deepTransTimer || _storyPanelOpen()) return;
  if ($('storyDialog')) delete $('storyDialog').dataset.inputLocked;
  _resumeAfterStory();
}
function _playFakeCrash(data) {
  const overlay = $('fourthWallOverlay');
  if (!overlay) return;
  _holdFullScreenStory();
  fourthWallActive = true;
  overlay.innerHTML =
    '<div class="bsod-icon">:(</div>' +
    '<div class="bsod-title"></div>' +
    '<div class="bsod-content"></div>' +
    '<div class="bsod-bar"><i></i></div>' +
    '<div class="bsod-hint">这只是梦境在跟你开玩笑。</div>';
  overlay.querySelector('.bsod-title').textContent = (data && data.title) || '梦境崩溃';
  overlay.querySelector('.bsod-content').textContent =
    (data && data.content) || '梦境遇到了问题，需要重新启动。\n错误代码：REALITY_NOT_FOUND';
  overlay.style.display = 'flex';
  // 进度条走满，像真的在「收集错误信息」
  const bar = overlay.querySelector('.bsod-bar i');
  requestAnimationFrame(() => { if (bar) bar.style.width = '100%'; });
  clearTimeout(_fwCrashTimer);
  // Own the 3 s deadline here; an old run's engine notification cannot
  // dismiss a later run's overlay or a scene deferred while reading.
  _fwCrashTimer = setTimeout(() => hideFakeCrash(), 3000);
}

function hideFakeCrash(handOff = false) {
  if (!_fwCrashTimer) return;
  clearTimeout(_fwCrashTimer); _fwCrashTimer = null;
  const overlay = $('fourthWallOverlay');
  if (overlay) overlay.style.display = 'none';
  fourthWallActive = false;
  if (!handOff) _releaseFullScreenStory();
}

/**
 * UI 篡改：金币倒置 / 按钮改名 / 全屏反色 / 故障抖动
 * @param {object} data - { type|subType, title, content }
 */
function applyUICorrupt(data) {
  if (!StoryFlow.allowed()) return;
  if (!data) return;
  const type = data.subType || data.type;
  if (!type) return;
  fourthWallActive = true;
  const wrap = document.getElementById('wrap');
  if (type === 'goldInvert') {
    const g = $('hudGold');
    if (g) g.style.transform = 'scaleY(-1)';
  } else if (type === 'colorInvert') {
    if (wrap) wrap.style.filter = 'invert(1) hue-rotate(180deg)';
  } else if (type === 'glitch') {
    if (wrap) wrap.classList.add('fourth-wall-glitch');
  } else if (type === 'buttonReplace') {
    const cursed = ['逃跑', '投降', '放弃', '梦魇', '虚无', '混沌', '???', '错误', '迷失', '深渊', '绝望', '腐朽'];
    document.querySelectorAll('#buildBar .card .nm').forEach((el, i) => {
      if (!el._orig) el._orig = el.textContent;
      el.textContent = cursed[i % cursed.length];
    });
  }
  // 让玩家知道「这是梦在做怪」，而不是真的 bug
  // （若同波剧情框已经讲过同一段话，就只保留视觉演出，不重复弹文案）
  if (data.content && !data.silent) pushDreamToast('👁 ' + (data.title || '数据错乱'), data.content, 'red', 5.5);
  // 15 秒后自动恢复（与引擎的 corruptTimer 对齐）
  clearTimeout(_fwRevertTimer);
  _fwRevertTimer = setTimeout(() => revertFourthWall(), 15100);
}

/**
 * 梦魇在游戏画面里说话（长文案按长度延长停留时间）
 * @param {object} data - { text, title }
 */
function showChatMessage(data) {
  if (!StoryFlow.allowed()) return;
  const chat = $('fourthWallChat');
  if (!chat) return;
  // 同波剧情框已经讲过这段话 → 不再重复一次气泡
  if (data && data.silent) return;
  const text = (data && (data.text || data.msg)) || '...';
  const sender = (data && data.title) || '梦魇';
  chat.innerHTML = '<div class="fw-sender"></div><div class="fw-msg"></div>';
  chat.querySelector('.fw-sender').textContent = '💀 ' + sender;
  chat.querySelector('.fw-msg').textContent = text;
  chat.style.display = '';
  chat.style.transition = '';
  chat.style.opacity = '1';
  clearTimeout(_fwChatTimer);
  const hold = Math.min(12000, 2800 + text.length * 60);
  _fwChatTimer = setTimeout(() => {
    chat.style.transition = 'opacity 1.2s ease-out';
    chat.style.opacity = '0';
    _fwChatTimer = setTimeout(() => { chat.style.display = 'none'; chat.style.transition = ''; }, 1200);
  }, hold);
}

/**
 * 存档损坏演出：屏幕故障抖动 + 长文案提示
 * @param {object} [data] - { title, content }
 */
function showSaveCorrupt(data) {
  if (!StoryFlow.allowed()) return;
  const wrap = document.getElementById('wrap');
  if (wrap) {
    wrap.classList.add('fourth-wall-glitch');
    setTimeout(() => { if (!fourthWallActive) wrap.classList.remove('fourth-wall-glitch'); }, 1500);
  }
  if (typeof SFX !== 'undefined' && SFX.zap) { try { SFX.zap(); } catch (e) { /* 忽略音频错误 */ } }
  if (!data || !data.silent) {
    pushDreamToast('💾 ' + ((data && data.title) || '存档损坏'),
      (data && data.content) || '存档损坏。\n数据：████████████\n恢复失败。', 'red', 8);
  }
}

/** 恢复所有第四面墙篡改 */
function revertFourthWall() {
  clearTimeout(_fwRevertTimer);
  fourthWallActive = false;
  const wrap = document.getElementById('wrap');
  if (wrap) { wrap.style.filter = ''; wrap.classList.remove('fourth-wall-glitch'); }
  const g = $('hudGold');
  if (g) g.style.transform = '';
  document.querySelectorAll('#buildBar .card .nm').forEach(el => {
    if (el._orig) { el.textContent = el._orig; delete el._orig; }
  });
  document.querySelectorAll('button').forEach(btn => {
    if (btn._originalText) { btn.textContent = btn._originalText; delete btn._originalText; }
  });
}

// === 梦中梦过渡（深层梦境入场，电影感） ===
let _deepTransTimer = null;

/**
 * 坠入深层梦境的转场演出
 * @param {object} data - 深层关卡定义（story.js DEEP_DREAM_LEVELS 编译而来）
 */
function showDeepDreamTransition(data) {
  if (!StoryFlow.allowed()) return;
  const overlay = $('deepDreamTransition');
  if (!overlay || _storyPanelOpen()) return;
  _holdFullScreenStory();
  const text = overlay.querySelector('.deep-dream-text');
  const sub = overlay.querySelector('.deep-dream-sub');
  if (text) text.textContent = data && data.name ? ('正在坠入「' + data.name + '」…') : '正在坠入深层梦境…';
  if (sub) sub.textContent = (data && data.desc) || '你感到意识在下沉';
  // 规则与目标：让玩家入场就知道这层有什么不一样
  let rules = overlay.querySelector('.deep-dream-rules');
  if (!rules) {
    rules = document.createElement('div');
    rules.className = 'deep-dream-sub deep-dream-rules';
    rules.style.cssText = 'font-size:11.5px;max-width:680px;text-align:center;line-height:2;color:#8b7fb8';
    overlay.appendChild(rules);
  }
  rules.textContent = [data && data.rules, data && data.goal ? ('目标：' + data.goal) : '']
    .filter(Boolean).join('\n');
  overlay.style.display = 'flex';
  clearTimeout(_deepTransTimer);
  _deepTransTimer = setTimeout(() => hideDeepDreamTransition(), 4200);
}

/** 收起深层转场（进入战斗或提前退出时） */
function hideDeepDreamTransition(handOff = false) {
  if (!_deepTransTimer) return;
  clearTimeout(_deepTransTimer); _deepTransTimer = null;
  const overlay = $('deepDreamTransition');
  if (overlay) overlay.style.display = 'none';
  if (!handOff) _releaseFullScreenStory();
}

// === 碎片弹出 ===
function showFragmentPopup(data) {
  if (!StoryFlow.allowed()) return;
  if (!data) return;
  if (typeof DreamFragments !== 'undefined') data = DreamFragments.visibleFragment(data);
  if (typeof addText === 'function' && data.x != null && data.y != null) {
    addText(data.x, data.y - 40, (data.icon || '💎') + ' ' + (data.name || data.title || '记忆碎片') + '！', '#fbbf24', true);
  }
  if (data.story || data.text) {
    pushDreamToast('💎 拾得碎片 · ' + (data.name || data.title || ''), (data.story || data.text), 'gold', 6);
  }
}

// 将同一段回声放在一页，避免连续排队三次、跳过或恢复时卡在半句。
function showMercyDialog(data) {
  if (!StoryFlow.allowed()) { StoryFlow.cancelMercy(); return; }
  if (!data?.encounter || typeof MercyPath === 'undefined') return;
  const encounter = data.encounter;
  const lines = MercyPath.getDialogueLines();
  const text = lines.length ? lines.map(line => line.speaker + '：' + line.text).join('\n') : encounter.desc;
  showStoryDialog({
    storyId: 'mercy:' + encounter.id, mercyId: encounter.id,
    speaker: encounter.name, text,
    choices: [
      { text: '在心里答一声“听见了”。', effect: '你的声音绕过走廊，轻轻落回自己耳边。' },
      { text: '陪这段回声安静一会儿。', effect: '那句话慢慢散了。玻璃上，又有一滴雨开始往下走。' },
    ],
  });
}

// === 绑定梦境菜单按钮 ===
function wireDreamMenuButtons() {
  const btnDiary = $('btnDiary');
  const btnNPC = $('btnNPC');
  const btnFragments = $('btnFragments');
  if (btnDiary) btnDiary.onclick = () => showDiaryPanel();
  if (btnNPC) btnNPC.onclick = () => showNPCPanel();
  if (btnFragments) btnFragments.onclick = () => showFragmentGallery();

  // 返回按钮
  const diaryClose = $('diaryClose');
  const npcClose = $('npcClose');
  const fragClose = $('fragClose');
  if (diaryClose) diaryClose.onclick = () => { $('diaryPanel').style.display = 'none'; showMenu(); };
  if (npcClose) npcClose.onclick = () => { $('npcPanel').style.display = 'none'; showMenu(); };
  if (fragClose) fragClose.onclick = () => { $('fragmentGallery').style.display = 'none'; showMenu(); };
}

/* ==================================================================
 *  梦境委托（任务系统）UI
 *  数据与引擎在 quest.js（QuestSystem），这里只负责"看得见、点得开"：
 *    · 幕卡演出 showActCard —— 接取/完成委托时的一秒仪式感
 *    · 委托面板 —— 当前目标进度 + 信物背包 + 六章进度
 *    · 信物详情 —— 点开读全文（lore），这是"掉落物也有叙事"的关键
 * ================================================================== */
let _actTimer = null, _actHideTimer = null;

function _clearActCard() {
  clearTimeout(_actTimer); clearTimeout(_actHideTimer);
  _actTimer = _actHideTimer = null;
  const el = $('actCard');
  if (el) { el.style.display = 'none'; el.classList.remove('show', 'out'); }
}

/** 章节卡演出：先暂停游戏，避免全屏遮住时被偷家 */
function showActCard(act, title, sub) {
  if (_firstRunSession || !StoryFlow.allowed() || _fwCrashTimer || _deepTransTimer || _storyPanelOpen() || (G.finalTransition && G.mode !== 'unlimited')) return;
  const el = $('actCard');
  if (!el) return;
  // A note opened before the delayed card owns a separate pause. Restore its
  // prior state before covering it, otherwise the story inherits a false pause.
  if (typeof WatchUI !== 'undefined') WatchUI.close();
  _clearActCard();
  _pauseForStory();
  const panel = $('storyDialog');
  if (panel) panel.dataset.inputLocked = 'true';
  $('acAct').textContent = act || '';
  $('acTitle').textContent = title || '';
  $('acSub').textContent = sub || '';
  el.style.display = 'flex';
  void el.offsetWidth;
  el.classList.add('show');
  _actTimer = setTimeout(hideActCard, 2300);
}

function hideActCard() {
  const el = $('actCard');
  const finish = () => {
    _clearActCard();
    if (_storyPanelOpen()) return;
    const panel = $('storyDialog');
    if (panel) delete panel.dataset.inputLocked;
    _resumeAfterStory();
  };
  clearTimeout(_actTimer); clearTimeout(_actHideTimer); _actTimer = null;
  if (el && el.style.display !== 'none') {
    el.classList.remove('show');
    el.classList.add('out');
    _actHideTimer = setTimeout(finish, 620);
  } else finish();
}

/** 渲染委托面板（打开时与每次进度变化后调用） */
let _questPanelSig = '';
function renderQuestPanel(force) {
  if (typeof QuestSystem === 'undefined' || !$('questPanel')) return;
  const snap = QuestSystem.getSnapshot();
  // 面板可能在游戏进行中被 updateHUD 反复刷新：数据没变就别重建 DOM
  const _sig = G.wave + '|' + QuestSystem._s.idx + '|' + QuestSystem.totalItems() + '|' + JSON.stringify(QuestSystem._s.chapters);
  if (!force && _sig === _questPanelSig) return;
  _questPanelSig = _sig;

  // ---- 当前委托 ----
  const cur = $('questCurrent');
  if (snap.active) {
    const d = snap.active.def, it = QUEST_ITEMS[d.item];
    const en = d.from;
    const p = clamp(snap.active.items / Math.max(1, d.need), 0, 1);
    cur.innerHTML =
      '<div class="qcur">' +
        '<div class="qa">' + d.act + '　·　进行中</div>' +
        '<div class="qt">' + it.icon + ' ' + d.title + '</div>' +
        '<div class="qg">目标：击杀 <b>' + en + '</b>，收集 <b>' + it.name + '</b><br>' +
        '信物 <b>' + snap.active.items + ' / ' + d.need + '</b>　已击杀 <b>' + snap.active.kills + '</b> 只　（掉落来源：' + it.from + '）</div>' +
        '<div class="qbar"><i style="width:' + (p * 100).toFixed(0) + '%"></i></div>' +
      '</div>';
  } else if (snap.finished) {
    cur.innerHTML = '<div class="qcur"><div class="qa">全 篇 终</div><div class="qt">🔔 六件信物，一场雨夜</div>' +
      '<div class="qg">信物已经集齐。那七分钟里留下的线索，都收在下面的背包里。</div></div>';
  } else {
    const nx = QuestSystem.getNext();
    cur.innerHTML = '<div class="qcur"><div class="qa">等 待 解 锁</div><div class="qt">📜 下一份委托尚未出现</div>' +
      '<div class="qg">' + (nx ? '第 <b>' + Math.max(nx.unlockWave, G.wave + 1) + '</b> 波开始时接取下一份委托。' : '全部委托已完成。') + '</div></div>';
  }

  // ---- 信物背包 ----
  const items = snap.items;
  $('questItemCount').textContent = QuestSystem.totalItems() + ' 件';
  const iel = $('questItems');
  // 进度变化不用重建信物按钮。掉落改变背包时，键盘焦点留在原来的那一件。
  const itemSig = items.map(x => x.id + ':' + x.count).join('|');
  if (iel.dataset.items !== itemSig) {
    const focused = document.activeElement;
    const keep = focused && iel.contains(focused) && focused.dataset.item;
    iel.dataset.items = itemSig;
    iel.innerHTML = items.length
      ? items.map(x => {
          const r = (typeof RARITY !== 'undefined' && RARITY[x.def.rare]) ? RARITY[x.def.rare] : { color: '#94a3b8' };
          return '<button type="button" class="qitem" data-item="' + x.id + '" aria-haspopup="dialog" aria-controls="itemDetail" style="border-color:' + r.color + '55" title="查看全文">' +
            '<span class="qi" aria-hidden="true">' + x.def.icon + '</span>' +
            '<span class="qn" style="color:' + r.color + '">' + x.def.name + '</span>' +
            '<span class="qc">×' + x.count + '</span></button>';
        }).join('')
      : '<div class="qempty">还没有信物。接取委托后，击杀上方目标中的梦魇有机会找到信物。</div>';
    iel.querySelectorAll('[data-item]').forEach(el => {
      el.onclick = () => openQuestItem(el.dataset.item);
      if (el.dataset.item === keep) el.focus({preventScroll:true});
    });
  }

  // ---- 六章进度 ----
  $('questProg').textContent = snap.doneCount + ' / ' + snap.total + ' 完成';
  $('questList').innerHTML = snap.chapters.map(c => {
    if (!c.current && !c.done) return '<div class="qrow locked"><span class="qi2">🔒</span>' +
      '<div><div class="qn2">' + c.def.title + '</div><div class="qd2">' +
      (c.idx ? '需先完成上一章' : '第一章') + '</div></div><span class="qs">第 ' + c.def.unlockWave + ' 波起</span></div>';
    const it = QUEST_ITEMS[c.def.item];
    const cls = c.done ? 'done' : 'cur';
    const st = c.done ? '✅ 已完成' : ('进行中 ' + c.items + '/' + c.def.need);
    return '<div class="qrow ' + cls + '">' +
      '<span class="qi2">' + (c.done ? '✅' : it.icon) + '</span>' +
      '<div><div class="qn2">' + c.def.title + '</div>' +
      '<div class="qd2">' + c.def.act + '　·　' + it.name + ' ×' + c.def.need + '（' + it.from + '）</div></div>' +
      '<span class="qs">' + st + '</span></div>';
  }).join('');
}

function showQuestPanel() {
  const el = $('questPanel');
  if (!el) return;
  _closeOtherPanels('questPanel');
  renderQuestPanel();
  el.style.display = '';
  el.classList.add('open');
}

function closeQuestPanel() {
  const el = $('questPanel');
  if (!el) return;
  closeQuestItem(false);
  el.style.display = 'none';
  el.classList.remove('open');
}

/** 信物详情浮层（"可以查看"的落点） */
function openQuestItem(id) {
  const d = (typeof QUEST_ITEMS !== 'undefined') ? QUEST_ITEMS[id] : null;
  if (!d || !QuestSystem.getItems().some(item=>item.id===id)) return;
  const r = (typeof RARITY !== 'undefined' && RARITY[d.rare]) ? RARITY[d.rare] : { name: '普通', color: '#94a3b8' };
  $('itemIco').textContent = d.icon;
  $('itemName').textContent = d.name;
  $('itemName').style.color = r.color;
  $('itemFrom').innerHTML = '来自「' + d.from + '」　·　' +
    '<span style="color:' + r.color + '">' + r.name + '</span>';
  $('itemDesc').textContent = d.desc;
  $('itemLore').textContent = d.lore;
  const el = $('itemDetail');
  el.dataset.questItem = id;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-labelledby', 'itemName');
  el.setAttribute('aria-describedby', 'itemFrom itemDesc itemLore');
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  el.scrollTop = 0;
  $('itemClose').focus?.({preventScroll:true});
  el.onkeydown = e => {
    if ($('storyDialog')?.dataset.inputLocked === 'true') return;
    if (e.key === 'Tab') { e.preventDefault(); $('itemClose').focus(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeQuestItem(); }
  };
}

function closeQuestItem(restoreFocus = true) {
  const el = $('itemDetail');
  if (!el) return;
  const id = el.dataset.questItem;
  el.classList.remove('show');
  delete el.dataset.questItem;
  if (restoreFocus && id && $('questPanel')?.classList.contains('open'))
    $('questItems').querySelector('[data-item="' + id + '"]')?.focus?.({preventScroll:true});
}

/** HUD 上的委托进度小条（随时能看到"还差几件"） */
let _questHudSig = '';
function updateQuestHUD() {
  const el = $('hudQuest');
  if (!el) return;
  if (typeof QuestSystem === 'undefined' || typeof G === 'undefined' || !G || !G.quest) {
    if (el.style.display !== 'none') { el.style.display = 'none'; _questHudSig = ''; }
    return;
  }
  const act = QuestSystem.getActive();
  if (!act) {
    if (el.style.display !== 'none') { el.style.display = 'none'; _questHudSig = ''; }
    return;
  }
  const it = QUEST_ITEMS[act.def.item];
  const sig = act.def.id + '|' + act.prog.items + '|' + act.def.need + '|' + act.prog.kills;
  if (sig === _questHudSig) return;
  _questHudSig = sig;
  const done = act.prog.items >= act.def.need;
  el.style.display = '';
  el.innerHTML = '<span class="chi">📜</span><b>' + it.name + '</b>' +
    '<span class="chp ' + (done ? 'ok' : 'no') + '">' + act.prog.items + '/' + act.def.need + '</span>';
  const en = act.def.from;
  el.title = '【' + act.def.act + '】' + act.def.title + '\n目标：击杀 ' + en + ' 收集 ' + it.name +
    '（已击杀 ' + act.prog.kills + ' 只）\n点击查看全部委托（L）';
}

/* ==================================================================
 *  BOSS 血条横幅：把「正在打谁、打到哪一阶段」搬到屏幕顶部，
 *  小怪血条再密也不会和 BOSS 信息抢视线。
 * ================================================================== */
let _bossBarSig = '';
function updateBossBar() {
  const el = $('bossBar');
  if (!el || typeof G === 'undefined' || !G) return;
  const { boss, cue } = priorityBossThreat();
  if (!boss) {
    if (_bossBarSig !== '') {
      _bossBarSig = ''; el.classList.remove('show'); el.style.display = 'none';
      delete el.dataset.casting; delete el.dataset.boss;
    }
    return;
  }
  const hp = clamp(boss.hp / boss.maxHp, 0, 1);
  const bdef = (typeof BOSS_DEFS !== 'undefined' && BOSS_DEFS[boss.bossKey]) ? BOSS_DEFS[boss.bossKey] : null;
  const phN = bdef ? ((bdef.phases[boss.phase] || {}).name || '') : '';
  const transitioning=(boss.phaseBarrier || 0)>0;
  const guard=boss.encounter && boss.encounter.controlGuard || 0;
  const status=transitioning?' · 转换护甲':cue?' · '+cue.label+' '+cue.left.toFixed(1)+'秒':guard>0?' · 武器眩晕抵抗 '+guard.toFixed(1)+'秒':'';
  const sig = [boss.bossKey, boss.maxHp, Math.round(hp * 1000), boss.phase, status, boss.shield, boss.shieldMax].join('|');
  if (sig === _bossBarSig) return;
  _bossBarSig = sig;
  if (el.dataset.boss !== boss.bossKey) el.dataset.boss = boss.bossKey;
  if (el.dataset.casting !== String(!!cue)) el.dataset.casting = String(!!cue);
  el.style.display = 'block';
  requestAnimationFrame(() => { if (_bossBarSig) el.classList.add('show'); });
  $('bbName').textContent = (bdef ? bdef.name : boss.def.name);
  $('bbPhase').textContent = phN+status;
  $('bbPhase').style.display = phN ? '' : 'none';
  $('bbHp').textContent = fmt(boss.hp) + ' / ' + fmt(boss.maxHp) + '　(' + Math.round(hp * 100) + '%)';
  el.title=BossEncounters.defs[boss.bossKey]?.hint || '';
  $('bbFill').style.width = (hp * 100).toFixed(1) + '%';
  const sh = (boss.shieldMax > 0) ? Math.max(0, boss.shield / boss.shieldMax) * 100 : 0;
  $('bbShield').style.width = sh.toFixed(1) + '%';
}

/* ==================================================================
 *  存档管理面板
 *  槽位：0 = 自动存档，1~3 = 手动槽。数据层全在 save.js 的 SaveSystem。
 * ================================================================== */
let _svToastTimer = null;
let _svRunStamp = null;
let _svPending = null;

// 初始化首页也会 newGame() 绘制背景。只有玩家开局、继续或载入后才允许从面板保存。
// 首波前的真实备战（包括手动暂停）可写，不能拿 wave > 0 判定。
function setSaveSession(run) {
  _svRunStamp = run ? run.runStamp : null;
  closeSavePanel();
}
function canSaveSession() {
  return _svRunStamp !== null && !!G && !G.over && G.runStamp === _svRunStamp &&
    (G.state === 'build' || G.state === 'wave') && $('overlay')?.style.display === 'none';
}
// 一个面板只允许一个操作待确认；关闭、换按钮、换存档内容或超时都失效。
function cancelSaveConfirmation() {
  if (!_svPending) return;
  const pending = _svPending;
  _svPending = null;
  clearTimeout(pending.timer);
  pending.button.textContent = pending.label;
  pending.button.removeAttribute('aria-label');
  if ($('svToast')?.textContent === pending.message) $('svToast').classList.remove('show');
}

function svToast(msg, tone) {
  const el = $('svToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('show', 'warn', 'err');
  if (tone) el.classList.add(tone);
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(_svToastTimer);
  _svToastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function renderSavePanel() {
  const el = $('saveSlots');
  if (!el || typeof SaveSystem === 'undefined') return;
  cancelSaveConfirmation();
  const panel = $('savePanel');
  panel.onclick = e => { if (_svPending && e.target !== _svPending.button) cancelSaveConfirmation(); };
  const canSave = canSaveSession();
  const owner = _svRunStamp;
  const raw = [], slots = SaveSystem.list(raw);
  const slotName = s => s === 0 ? '自动存档' : '槽 ' + s;
  function current(button) {
    if (!panel.classList.contains('open') || !panel.contains(button)) return false;
    // 先核对所有槽（含空串、坏档与空槽），再开始写入；localStorage 本身不支持多键事务。
    if (raw.some((value, s) => value === undefined || SaveSystem._slotRaw(s) !== value)) {
      renderSavePanel(); svToast('槽位已变化或无法读取，请重新确认', 'warn'); return false;
    }
    return true;
  }
  function confirmAction(button, action, target, message) {
    const pending = _svPending;
    cancelSaveConfirmation();
    if (pending && pending.raw === raw && pending.button === button &&
        pending.target === target && pending.action === action && performance.now() < pending.until) return true;
    const timer = setTimeout(() => {
      cancelSaveConfirmation();
      if (panel.classList.contains('open')) svToast('确认已超时，未执行' + action + target, 'warn');
    }, 4000);
    _svPending = { button, action, target, raw, label: button.textContent, message, timer, until: performance.now() + 4000 };
    button.textContent = '确认' + action + (button.id === 'svWipe' ? target : '');
    button.setAttribute('aria-label', '确认' + action + target);
    svToast(message, 'warn');
    return false;
  }
  const DIFF_ICON = { normal: '🌙', hard: '🔥', hell: '💀', admin: '👑' };
  const MODE_ICON = { limited: '⏳', unlimited: '♾️' };

  el.innerHTML = slots.map(s => {
    const tag = s.auto ? '自动' : ('槽 ' + s.slot);
    const cls = 'svrow' + (s.auto ? ' auto' : '') + (s.info ? '' : ' empty');
    if (!s.info) {
      return '<div class="' + cls + '"><span class="svtag">' + tag + '</span>' +
        '<div class="svmain"><div class="svname">空槽位</div>' +
        '<div class="svmeta">把当前进度存到这里' + (canSave ? '' : '（当前没有进行中的对局）') + '</div></div>' +
        '<div class="svacts"><div class="r1">' +
        '<button class="svbtn" data-save="' + s.slot + '"' + (canSave ? '' : ' disabled') + '>存入</button>' +
        '</div></div></div>';
    }
    if (s.info.broken) {
      const blocked = s.info.unavailable;
      return '<div class="' + cls + '"><span class="svtag">' + tag + '</span>' +
        '<div class="svmain"><div class="svname">' + (blocked ? '暂时无法读取本机存档' : '存档数据无法识别') + '</div>' +
        '<div class="svmeta">原始数据已保留，导入不会覆盖此槽。</div></div>' +
        (blocked ? '' : '<button class="svbtn red" data-del="' + s.slot + '">删除</button>') + '</div>';
    }
    const m = s.info;
    const chips = [
      '<span class="svchip">' + (MODE_ICON[m.mode] || '⏳') + (m.mode === 'unlimited' ? ' 无限模式' : ' 有限模式') + '</span>',
      m.resumeWave ? '<span class="svchip">↻ 读档后从本波重新开始</span>' : '',
      m.tooNew ? '<span class="svchip">🆕 来自新版本，暂不支持读取</span>' : '',
      m.quest ? '<span class="svchip q">📜 委托 ' + m.quest + '/6</span>' : '',
      m.dream ? '<span class="svchip d">💎 梦境 ' + m.dream + ' 项</span>' : '',
      m.kills ? '<span class="svchip">⚔ ' + m.kills + ' 杀</span>' : '',
    ].filter(Boolean).join('');
    return '<div class="' + cls + '"><span class="svtag">' + tag + '</span>' +
      '<div class="svmain">' +
        '<div class="svname">第 ' + m.wave + ' 波 · ' + (DIFF_ICON[m.diff] || '') + ' ' + ((DIFFS[m.diff] || {}).name || m.diff) +
          (m.name ? '　<span style="font-size:10.5px;color:#8b85a8;font-weight:400">' + (typeof SaveSystem !== 'undefined' ? SaveSystem._safeName(m.name) : String(m.name).replace(/[<>&"'`]/g, '')) + '</span>' : '') + '</div>' +
        '<div class="svmeta">💰 <b>' + fmt(m.gold) + '</b>　🏗 ' + m.buildings + ' 座　🕒 ' + SaveSystem.fmtTime(m.at) + '</div>' +
        '<div class="svchips">' + chips + '</div>' +
      '</div>' +
      '<div class="svacts">' +
        '<div class="r1">' +
          '<button class="svbtn" data-load="' + s.slot + '"' + (m.tooNew ? ' disabled title="存档来自新版本"' : '') + '>载入</button>' +
          (s.auto ? '' : '<button class="svbtn blue" data-save="' + s.slot + '"' + (canSave ? '' : ' disabled') + '>覆盖</button>') +
        '</div>' +
        '<div class="r1">' +
          '<button class="svbtn blue" data-export="' + s.slot + '">导出</button>' +
          '<button class="svbtn red" data-del="' + s.slot + '">删除</button>' +
        '</div>' +
      '</div></div>';
  }).join('');

  el.querySelectorAll('[data-save]').forEach(b => b.onclick = () => {
    const slot = +b.dataset.save;
    if (!current(b)) return;
    if (!canSave || owner !== _svRunStamp || !canSaveSession()) {
      cancelSaveConfirmation(); svToast('当前没有可保存的对局', 'warn'); return;
    }
    if (raw[slot] !== null && !confirmAction(b, '覆盖', slotName(slot),
        slotName(slot) + ' 的第 ' + slots[slot].info.wave + ' 波存档将被替换，4 秒内再点确认覆盖')) return;
    const r = SaveSystem.write(slot, SaveSystem.capture(), slot === 0 ? '自动存档' : '手动存档');
    if (r.ok) {
      renderSavePanel();
      svToast('✅ 已保存到' + (slot === 0 ? '自动存档' : '槽 ' + slot) + (G.state === 'wave' || G.resumeWave ? '；读档后从本波开头重新开始' : ''));
      SFX.coin();
    }
    else svToast(r.reason === 'quota' ? '❌ 浏览器存储空间已满' : '❌ 保存失败', 'err');
  });
  el.querySelectorAll('[data-load]').forEach(b => b.onclick = () => {
    const slot = +b.dataset.load;
    if (!current(b) || b.disabled) return;
    if (canSaveSession() && !confirmAction(b, '载入', slotName(slot),
        '载入' + slotName(slot) + ' 将替换当前进度，4 秒内再点确认载入')) return;
    const data = SaveSystem.read(slot);
    if (data) doLoadSlot(slot, data);
    else svToast('这个槽位无法载入', 'warn');
  });
  el.querySelectorAll('[data-export]').forEach(b => b.onclick = () => {
    if (SaveSystem.exportFile(+b.dataset.export)) svToast('📥 已导出存档文件');
    else svToast('❌ 导出失败', 'err');
  });
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const slot = +b.dataset.del;
    if (!current(b) || !confirmAction(b, '删除', slotName(slot),
        '即将删除' + slotName(slot) + '，4 秒内再点确认删除')) return;
    SaveSystem.remove(slot);
    if (slot === 0 && $('overlay')?.style.display === 'flex') syncContinueFromStorage();
    renderSavePanel();
    if (SaveSystem._slotRaw(slot) === null) svToast('🗑 已删除' + slotName(slot));
    else svToast('删除未完成，请检查本机存储', 'err');
  });
  const wipe = $('svWipe');
  if (wipe) wipe.onclick = function clearAll() {
    if (wipe.onclick !== clearAll || !current(wipe) || !confirmAction(wipe, '清空', '所有槽位',
        '即将清空自动存档和全部手动槽，4 秒内再点确认清空')) return;
    raw.forEach((value, s) => { if (value !== null) SaveSystem.remove(s); });
    if ($('overlay')?.style.display === 'flex') syncContinueFromStorage();
    renderSavePanel();
    if (raw.every((_, s) => SaveSystem._slotRaw(s) === null)) svToast('🗑 已清空全部槽位');
    else svToast('清空未完成，请检查本机存储', 'err');
  };
}

// 旧的按槽载入入口复用同一个按钮与确认状态，不能绕过面板的内容检查。
function loadSaveSlot(slot) {
  if (!$('savePanel')?.classList.contains('open')) showSavePanel();
  $('saveSlots')?.querySelector('[data-load="' + Number(slot) + '"]')?.click();
}

function doLoadSlot(slot, d) {
  try {
    const restartingWave = !!(d && d.run && (d.run.state === 'wave' || d.run.resumeWave));
    newGame(d);                       // newGame 内部会 applySave → SaveSystem.restore
    if (typeof Music !== 'undefined') { Music.unlock(); Music.play(Music.trackForWave(G.wave)); }
    // 从主菜单载入时要把菜单收起来
    const ov = $('overlay');
    if (ov) ov.style.display = 'none';
    paused = false;
    if ($('btnPause')) $('btnPause').textContent = '⏸';
    if ($('adminBar')) $('adminBar').style.display = G.admin ? 'flex' : 'none';
    if (G.admin && $('adWave')) $('adWave').value = Math.max(1, Math.min(999, G.wave));
    setSaveSession(G);
    syncStoryPlaybackUI();
    if (typeof updateHUD === 'function') { hudT = 0; updateHUD(0.1); }
    setTip('已载入存档：第 ' + G.wave + ' 波 · ' + ((DIFFS[G.diffKey] || {}).name || G.diffKey) +
      (G.recoveredFinal ? '；旧档在结算前中断，按原波初记录重开终局' :
        restartingWave ? '；重开前可布阵，暂停产出和冷却，不重复奖励金币' : ''), 6);
    if (typeof SFX !== 'undefined' && SFX.up) SFX.up();
  } catch (e) {
    console.error('[Save] 载入失败:', e);
    svToast('❌ 载入失败：' + e.message, 'err');
  }
}

function showSavePanel() {
  const el = $('savePanel');
  if (!el) return;
  _closeOtherPanels('savePanel');
  renderSavePanel();
  el.style.display = '';
  el.classList.add('open');
}

function closeSavePanel() {
  cancelSaveConfirmation();
  const el = $('savePanel');
  if (!el) return;
  el.style.display = 'none';
  el.classList.remove('open');
}

function toggleSavePanel() {
  const el = $('savePanel');
  if (!el) return;
  if (el.classList.contains('open')) closeSavePanel(); else showSavePanel();
}

/** Dispose presentation timers before a settings change, load or restart. */
function resetStoryPresentation(settle) {
  if (settle && G) {
    if (currentStory) StoryFlow.skip(currentStory);
    storyQueue.forEach(data => StoryFlow.skip(data));
  }
  StoryFlow.cancelMercy();
  _fwPending = null;
  clearTimeout(_fwCrashTimer); clearTimeout(_fwChatTimer); clearTimeout(_fwRevertTimer);
  _clearActCard();
  hideStoryDialog();
  hideFakeCrash();
  revertFourthWall();
  hideDeepDreamTransition();
  if ($('fourthWallChat')) $('fourthWallChat').style.display = 'none';
  const toast = $('dreamToast');
  if (toast) toast.innerHTML = '';
  if (typeof FourthWall !== 'undefined' && FourthWall._state) {
    FourthWall._state.activeEffects = [];
    FourthWall._state.chatMessages = [];
    FourthWall._state.corruptTimer = 0;
  }
  if (!settle) _storyPausedByUI = false;
}
function showCombatVictory() {
  const elapsed = Math.max(0, Math.round((performance.now() - G.startTime) / 1000));
  const score = G.wave * 1500 + G.stats.kills * 15 + Math.floor(G.stats.goldTotal) + G.stats.bossKills * 800 + 20000;
  const grade = G.stats.leaks === 0 ? 'S' : G.stats.leaks <= 3 ? 'A' : 'B';
  const summary = [
    [Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0'), '耗时'],
    [G.stats.kills, '击杀'], [fmt(G.stats.dmg), '总输出'],
    [fmt(G.gold), '剩余金币'], [fmt(G.power), '剩余电力'], [fmt(G.souls), '剩余灵魂'],
    [G.stats.leaks || 0, '破门次数'], [Math.round(G.bed.hp / G.bed.maxHp * 100) + '%', '床铺剩余'],
    [grade + ' · ' + fmt(score), '评分'],
  ];
  if (typeof Music !== 'undefined') Music.play('morning');
  const overlay = $('overlay');
  overlay.style.display = 'flex';
  overlay.innerHTML = '<div class="panel win"><h1>防线守住了</h1>' +
    '<div class="sub">' + (G.experience === 'combat' ? '纯战斗模式' : '剧情模式 · 演出已跳过') + ' · 第 ' + G.wave + ' 波通关</div>' +
    '<div class="grid">' + summary.map(row => '<div><b>' + row[0] + '</b><span>' + row[1] + '</span></div>').join('') + '</div>' +
    runReviewMarkup() + '<div class="metabar">本局获得金币：+' + (G.lastReward || 0) + '</div>' +
    '<div class="btns"><button class="big" id="restartCombat" type="button">再守一次</button>' +
    '<button class="big" id="toMenu2" type="button">返回主菜单</button></div></div>';
  $('restartCombat').onclick = () => {
    const entry = runEntry(G.trialId, G);
    if (entry.trial) startRun(entry.trial.id, entry); // one-click trial retry
    else requestNewRun(entry, $('restartCombat'));
  };
  $('toMenu2').onclick = showMenu;
}
