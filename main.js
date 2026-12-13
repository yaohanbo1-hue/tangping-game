function cellFromXY(x, y) {
  if (x < ROOM_X0 || x > ROOM_X1 || y < ARENA_TOP || y > ARENA_BOT) return null;
  return { c: clamp(Math.floor((x - ROOM_X0) / CW), 0, COLS - 1), r: clamp(Math.floor((y - ARENA_TOP) / CH), 0, ROWS - 1) };
}
function toCanvas(e) {
  const r = cv.getBoundingClientRect();
  // 竖屏兜底布局把整个画布旋转了 90°，触点坐标需要先逆变换回画布坐标。
  if (typeof Mobile !== 'undefined' && Mobile.rotated && isPortrait()) {
    if (Mobile.rotated === 90) {
      return {
        x: (e.clientY - r.top) * (W / r.height),
        y: (r.right - e.clientX) * (H / r.width),
      };
    }
    return {
      x: (r.bottom - e.clientY) * (W / r.height),
      y: (e.clientX - r.left) * (H / r.width),
    };
  }
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}
/* ------------------------------------------------------------------
 * 指针输入（桌面鼠标 + 手机触摸共用一套逻辑）
 *   桌面：移动预览 + 左键操作 + 右键取消
 *   手机：在 pointerup 结算轻触，抑制随后兼容 click，避免拖动后漏点或重复建造；
 *         触摸拖动时同步悬停预览（否则看不到放置预览）；
 *         长按 520ms 取消当前选择，替代桌面端的右键。
 *   统一用 Pointer Events：iOS Safari 13+ / Android Chromium / 华为浏览器 / 微信 X5 都支持。
 * ------------------------------------------------------------------ */
const CANCEL_HOLD_MS = 520;
let _holdTimer = null, _holdStart = null, _holdFired = false, _lastTouchAt = 0;
function cancelSelection() {
  selectedBuildKey = null; selected = null; syncCards();
}
function applyCanvasPointer(x, y) { mouse.x = x; mouse.y = y; hoverCell = cellFromXY(x, y); }
/** 点按（鼠标左键 / 轻触）的落点判定 */
function handleCanvasTap(x, y) {
  if (typeof WatchUI !== 'undefined' && WatchUI.isOpen()) return;
  if (x > WALL_X - 44 && x < ROOM_X0 + 30) {
    for (const D of G.doors) {
      const L = LANES[D.lane];
      if (Math.abs(y - D.y) < L.doorHalf + 12) { selected = { isDoor: true, door: D }; selectedBuildKey = null; syncCards(); return; }
    }
  }
  const cell = cellFromXY(x, y);
  if (!cell) { cancelSelection(); return; }
  if (inBed(cell.c, cell.r)) { selected = { isBed: true }; selectedBuildKey = null; syncCards(); return; }
  const occ = G.grid[cell.r * COLS + cell.c];
  if (occ && occ !== 'bed') { selected = occ; selectedBuildKey = null; syncCards(); return; }
  if (selectedBuildKey) {
    if (Cmd.build(selectedBuildKey, cell.c, cell.r)) {   // 经命令层派发（联机时客机只发意图）
      if (!G.admin && G.gold < BUILD_DEFS[selectedBuildKey].cost.gold) { selectedBuildKey = null; syncCards(); }
    }
    return;
  }
  selected = null;
}
function clearHold() { if (_holdTimer) { clearTimeout(_holdTimer); _holdTimer = null; } }
cv.addEventListener('mousemove', e => { const p = toCanvas(e); applyCanvasPointer(p.x, p.y); });
cv.addEventListener('mouseleave', () => { hoverCell = null; mouse.x = -999; });
cv.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') {
    _lastTouchAt = 0; _holdFired = false; clearHold(); _holdStart = null;
    return;      // 鼠标/触控板继续走下面的 click
  }
  _lastTouchAt = Date.now();
  SFX.init();
  const p = toCanvas(e);
  applyCanvasPointer(p.x, p.y);
  _holdStart = { x: e.clientX, y: e.clientY, moved: false };
  _holdFired = false;
  clearHold();
  _holdTimer = setTimeout(() => {
    _holdTimer = null;
    if (_holdStart && !_holdStart.moved) { _holdFired = true; cancelSelection(); setTip('已取消选择', 1.6); }
  }, CANCEL_HOLD_MS);
});
cv.addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') return;
  const p = toCanvas(e);
  applyCanvasPointer(p.x, p.y);
  // 手指移动超过阈值就算拖动（放预览），不再触发长按取消
  if (_holdStart && !_holdStart.moved && Math.hypot(e.clientX - _holdStart.x, e.clientY - _holdStart.y) > 12) {
    _holdStart.moved = true; clearHold();
  }
});
cv.addEventListener('pointerup', e => {
  if (e.pointerType !== 'touch') return;
  _lastTouchAt = Date.now();
  const tapped = _holdStart && !_holdStart.moved && !_holdFired;
  _holdFired = true;
  clearHold(); _holdStart = null;
  if (tapped) {
    const p = toCanvas(e);
    applyCanvasPointer(p.x, p.y);
    handleCanvasTap(p.x, p.y);
  }
});
cv.addEventListener('pointercancel', e => {
  if (e.pointerType !== 'touch') return;
  _lastTouchAt = Date.now();
  _holdFired = true;
  clearHold(); _holdStart = null; hoverCell = null;
});
cv.addEventListener('click', e => {
  SFX.init();
  const touchClick = e.pointerType === 'touch' || e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents;
  if (touchClick || _holdFired || Date.now() - _lastTouchAt < 800) { _holdFired = false; return; }
  const p = toCanvas(e);
  handleCanvasTap(p.x, p.y);
});
cv.addEventListener('contextmenu', e => {
  e.preventDefault();
  clearHold();
  // 只有「触摸长按」合成的 contextmenu 才标记吞掉随后的 click；
  // 鼠标右键取消若也置位，桌面端右键后紧接的第一次左键点按会被静默吃掉
  if (_holdStart || Date.now() - _lastTouchAt < 800) _holdFired = true;   // 安卓长按会同步触发 contextmenu：与 520ms 计时器互斥，避免重复取消
  cancelSelection();
});
const SKILL_MAP = { q: 'meteor', w: 'freeze', e: 'overclock', r: 'mend', t: 'repel', f: 'siphon' };
// The battlefield is still drawn behind the title screen, but its controls
// must not be reachable or activated by keyboard while that screen is open.
const MENU_BACKGROUND = '#hud,#bottom,#detail,#adminBar,.slide,#runePanel,#questPanel,#phoneDock,#phoneGuide,#phoneSheet';
function keepMenuInputSeparate() {
  const overlay = $('overlay');
  if (!overlay || typeof MutationObserver === 'undefined') return;
  const sync = () => {
    const covered = overlay.style.display === 'flex';
    for (const node of document.querySelectorAll(MENU_BACKGROUND)) node.inert = covered;
  };
  new MutationObserver(sync).observe(overlay, { attributes: true, attributeFilter: ['style'] });
  sync();
}
window.addEventListener('keydown', e => {
  if ($('lampDrill')?.open) return; // the optional native dialog owns its keys
  if (typeof WatchUI !== 'undefined' && WatchUI.isOpen()) {
    if (e.key === 'Escape') { e.preventDefault(); WatchUI.close(); }
    return;
  }
  const tutorial = $('tutorialOverlay');
  if (tutorial && tutorial.style.display === 'flex') {
    if (e.repeat && ['Enter',' ','Escape'].includes(e.key)) {
      e.preventDefault();
    } else if (e.key === 'Escape') {
      e.preventDefault(); closeFirstRunTutorial();
    } else if (e.key === 'Tab') {
      const keys = [...tutorial.querySelectorAll('button:not(:disabled)')].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
      const first = keys[0], last = keys.at(-1), active = document.activeElement;
      if (e.shiftKey && (active === first || !keys.includes(active))) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && (active === last || !keys.includes(active))) { e.preventDefault(); first?.focus(); }
    } else if (!tutorial.contains(e.target)) e.preventDefault();
    return; // native Enter/Space on a tutorial button, never the game's hotkeys
  }
  if (e.key === 'Escape' && $('overlay')?.style.display === 'flex' && $('savePanel')?.classList.contains('open')) {
    e.preventDefault(); closeSavePanel(); return;
  }
  const target = e.target;
  if ($('overlay')?.style.display === 'flex' && target?.closest?.(MENU_BACKGROUND)) {
    if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
    return;
  }
  // 文本输入（含可编辑区）里的按键一律让给输入框
  if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
  // 焦点停在按钮/链接上时，空格回车等让给按钮自身触发；但 ESC 必须始终生效，
  // 否则鼠标点完任意按钮（焦点留在按钮上）再按 ESC 就无法关面板/取消选择
  if (target && (e.key === ' ' || e.key === 'Enter') &&
    (/^(BUTTON|A)$/.test(target.tagName) || (target.closest && target.closest('[role="button"]')))) return;
  // 保留浏览器的 Ctrl/Alt/Meta 系统快捷键（例如 Ctrl+S 保存网页、Ctrl+P 打印）。
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  // 菜单、抽奖、仓库和结算画面打开时，不能让按键操作被遮住的游戏场景。
  const overlay = $('overlay');
  if (overlay && overlay.style.display === 'flex') return;
  // 剧情选择弹窗暂停了模拟；按键不能穿透弹窗去解除暂停或施放技能。
  const storyDialog = $('storyDialog');
  if (storyDialog && storyDialog.dataset.inputLocked === 'true') {
    if (e.key === ' ') e.preventDefault();
    return;
  }
  if (e.repeat) return; // 这些都是单次动作快捷键，长按不应重复施放或反复切换暂停。
  const k = e.key;
  if (k === 'Escape') {
    selectedBuildKey = null; selected = null; syncCards();
    // 与 togglePanel 的互斥逻辑保持一致：滑出面板撤 .open，内联面板走 togglePanel 收起
    ['techPanel', 'achPanel', 'helpPanel', 'lotPanel'].forEach(p => { if ($(p)) $(p).classList.remove('open'); });
    if ($('itemDetail') && $('itemDetail').classList.contains('show')) { closeQuestItem(); return; }
    ['questPanel', 'runePanel', 'savePanel'].forEach(p => { if ($(p) && $(p).classList.contains('open')) togglePanel(p); });
    return;
  }
  if (k === ' ') { e.preventDefault(); Cmd.skipPrep(); return; }
  if (k === 'p' || k === 'P') { paused = !paused; $('btnPause').textContent = paused ? '▶' : '⏸'; return; }
  const sk = SKILL_MAP[k.toLowerCase()];
  if (sk) { Cmd.skill(sk); return; }
  const bk = BUILD_KEYS.find(key => BUILD_DEFS[key].key.toLowerCase() === k.toLowerCase());
  if (bk) { selectBuild(bk); return; }
  if (k === 'u' || k === 'U') { Cmd.upgradeSelection(selected); return; }
  if (k === 'x' || k === 'X') { Cmd.sellSelection(selected); return; }
  if (k === 'b' || k === 'B') { togglePanel('lotPanel'); return; }
  if (k === 'g' || k === 'G') { togglePanel('runePanel'); return; }
  if (k === 'l' || k === 'L') { togglePanel('questPanel'); return; }
  if (k === 'k' || k === 'K') { toggleSavePanel(); return; }
  if (k === 's' || k === 'S') { if (saveGame(0)) { setTip(G.state === 'wave' || G.resumeWave ? '💾 已保存；读档后会从本波开头重新开始。' : '💾 已保存到自动存档', 3); SFX.coin(); } return; }
  if (k.toLowerCase() === 'm') {
    if (e.shiftKey) Cmd.upgradeAllMax();
    else Cmd.maxSelection(selected);
    return;
  }
});
function bindUI() {
  if($('gameGraphicsQuality'))$('gameGraphicsQuality').onchange=ev=>Graphics.set(ev.target.value);
  for(const [id,bus]of [['gameMasterVolume','master'],['gameMusicVolume','music'],['gameCombatVolume','combat'],['gameUiVolume','ui'],['gameAmbienceVolume','ambience']]) {
    if($(id)){$(id).oninput=ev=>bus==='music'?Music.setVolume(ev.target.value,false):Music.setBusVolume(bus,ev.target.value,false);$(id).onchange=()=>Music.persist();}
  }
  $('btnSkip').onclick = () => Cmd.skipPrep();
  $('btnSkip2').onclick = () => Cmd.skipPrep();
  $('btnTech').onclick = () => togglePanel('techPanel');
  $('btnTech2').onclick = () => togglePanel('techPanel');
  $('btnAch').onclick = () => togglePanel('achPanel');
  $('btnHelp').onclick = () => togglePanel('helpPanel');
  $('btnLot').onclick = () => togglePanel('lotPanel');
  $('btnLot2').onclick = () => togglePanel('lotPanel');
  $('lotClose').onclick = () => $('lotPanel').classList.remove('open');
  $('btnDraw1').onclick = () => doDraw(1, 'gold');
  $('btnDraw10').onclick = () => doDraw(10, 'gold');
  $('btnDrawS').onclick = () => doDraw(1, 'soul');
  $('btnUpAll').onclick = () => Cmd.upgradeAll(false);
  $('runeClose').onclick = () => togglePanel('runePanel');
  if ($('btnQuest')) $('btnQuest').onclick = () => togglePanel('questPanel');
  if ($('questClose')) $('questClose').onclick = () => togglePanel('questPanel');
  if ($('itemClose')) $('itemClose').onclick = () => closeQuestItem();
  if ($('hudQuest')) $('hudQuest').onclick = () => togglePanel('questPanel');
  $('btnRune').onclick = () => togglePanel('runePanel');
  $('btnMaxSel').onclick = () => { if (selected) Cmd.maxSelection(selected); else setTip('请先点击一个建筑、床或门', 3); };
  $('btnMaxAll').onclick = () => Cmd.upgradeAllMax();
  $('btnUpTower').onclick = () => Cmd.upgradeAll(true);
  $('btnHelp2').onclick = () => togglePanel('helpPanel');
  $('btnPause').onclick = () => {
    const storyDialog = $('storyDialog');
    if (storyDialog && storyDialog.dataset.inputLocked === 'true') return;
    paused = !paused; $('btnPause').textContent = paused ? '▶' : '⏸';
  };
  $('btnStoryPlayback').onclick = () => StoryFlow.setPlayback(!StoryFlow.playback);
  $('btnSound').onclick = () => Music.setSfx(!SFX.on);
  $('btnSpeed').onclick = () => { timeScale = timeScale === 1 ? 2 : timeScale === 2 ? 3 : 1; $('btnSpeed').textContent = timeScale + '×'; };
  $('btnSave').onclick = () => toggleSavePanel();
  if ($('saveClose')) $('saveClose').onclick = () => closeSavePanel();
  if ($('svToast')) $('svToast').setAttribute('role', 'status');
  const importError = reason => {
    if (reason === 'full') { svToast('手动槽已满，请先导出备份，再腾出一槽', 'warn'); return; }
    const messages = { invalid: '存档结构异常', format: '格式或版本不支持', json: '不是合法 JSON',
      quota: '浏览器存储空间已满', 'storage-blocked': '无法访问本机存档' };
    svToast('❌ 导入失败：' + (messages[reason] || '文件不可读'), 'err');
  };
  if ($('svImport')) $('svImport').onclick = () => {
    const dest = SaveSystem.importSlot();
    if (!dest.ok) { renderSavePanel(); importError(dest.reason); return; }
    $('svFile')?.click();
  };
  if ($('svFile')) $('svFile').onchange = (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    SaveSystem.importFile(file, null, r => {
      renderSavePanel();
      if (r.ok) { svToast('📥 已导入到槽 ' + r.slot + '（第 ' + r.meta.wave + ' 波）'); SFX.achieve(); }
      else importError(r.reason);
    });
    ev.target.value = '';
  };
  // 其他同源页面改档时立即撤销确认。旧浏览器/当前页写入另有点击时的逐槽复核。
  window.addEventListener('storage', e => {
    if ((e.key === null || e.key === SaveSystem.KEY(0)) && $('overlay')?.style.display === 'flex' && $('startPanel')) {
      syncContinueFromStorage();
    }
    if (!_svPending) return;
    if (e.key !== null && !_svPending.raw.some((_, s) => e.key === SaveSystem.KEY(s))) return;
    cancelSaveConfirmation();
    svToast('其他页面已更改存档，请重新确认', 'warn');
  });
  $('techClose').onclick = () => $('techPanel').classList.remove('open');
  $('achClose').onclick = () => $('achPanel').classList.remove('open');
  $('helpClose').onclick = () => $('helpPanel').classList.remove('open');
}
function buildHelp() {
  const el = $('helpBody');
  el.innerHTML =
    '<h4>伤害类型克制</h4>' +
    '<table class="htab"><tr><th>类型</th><th>来源</th><th>克制</th><th>被抗</th></tr>' +
    '<tr><td style="color:#9ef01a">🔫 动能</td><td>机枪塔</td><td>飞行怪 +45%</td><td>重甲 -45%</td></tr>' +
    '<tr><td style="color:#7fdfff">❄️ 冰霜</td><td>冰霜塔</td><td>自爆、狂暴 +50%</td><td>吸血 -40%</td></tr>' +
    '<tr><td style="color:#ff5d8f">🔆 能量</td><td>激光塔</td><td>重甲、吸血 +35%</td><td>盾卫 -50%</td></tr>' +
    '<tr><td style="color:#c77dff">⚡ 电磁</td><td>电磁塔</td><td>盾卫 +55%</td><td>—</td></tr>' +
    '<tr><td style="color:#ff8c42">🔥 火焰</td><td>火焰塔</td><td>幽灵、治疗 +40%</td><td>自爆 -50%</td></tr>' +
    '</table>' +
    '<div class="hnote">右下角圆点标示炮塔的伤害类型。抗性可被「能量超载」科技削减。</div>' +
    '<h4>精英词缀</h4><div class="afflist">' +
    AFFIX_KEYS.map(k => '<span class="aff" style="border-color:' + AFFIX[k].color + '55">' + AFFIX[k].icon + ' <b style="color:' + AFFIX[k].color + '">' + AFFIX[k].name + '</b> ' + AFFIX[k].desc + '<small class="enemy-counter">应对：'+EnemyCounterplay.affixes[k]+'</small></span>').join('') +
    '</div>' +
    '<h4>敌人特殊机制</h4><div class="afflist">' +
    '<span class="aff">🦔 <b>钻地</b> 无视铁门，直接从地下潜入房间</span>' +
    '<span class="aff">📴 <b>EMP</b> 周期性瘫痪附近炮塔数秒，优先集火</span>' +
    '<span class="aff">🎭 <b>拟态</b> 未靠近建筑时无法被锁定</span>' +
    '<span class="aff">☠️ <b>诅咒</b> 死亡后留下持续伤害建筑的区域</span>' +
    '<span class="aff">🪱 <b>寄生</b> 0.6秒前摇后汲取8秒，冻结／眩晕或超出260范围可打断</span>' +
    '<span class="aff">👁️ <b>守望</b> 为周围友军持续附加护盾</span>' +
    '<span class="aff">💀 <b>亡魂复活</b> 定期复活小怪</span>' +
    '<span class="aff">🐺 <b>霜噬</b> 减速附近炮塔射速</span>' +
    '<span class="aff">⚔️ <b>建筑克星</b> 对建筑造成数倍伤害（战争机器 / 收割者 / 深渊巨口）</span>' +
    '</div>' +
    '<h4>元素反应</h4><div class="afflist">' +
    '<span class="aff">💨 <b>蒸汽爆破</b>：火焰 + 冰霜 → 瞬间汽化，额外伤害</span>' +
    '<span class="aff">💥 <b>过载爆轰</b>：电磁 + 火焰 → 小范围爆炸</span>' +
    '<span class="aff">☠️ <b>剧毒燃烧</b>：剧毒 + 火焰 → 毒层翻倍并持续灼烧</span>' +
    '<span class="aff">⚡ <b>超导易伤</b>：冰霜 + 电磁 → 受到伤害提升</span>' +
    '<span class="aff">🧊 <b>寒霜结晶</b>：剧毒 + 冰霜 → 定身梦魇</span>' +
    '<span class="aff">🧬 <b>能量腐蚀</b>：能量 + 剧毒 → 永久降低全抗性</span>' +
    '</div>' +
    '<h4>炮塔共鸣</h4><div class="afflist">' +
    '<span class="aff">🎵 <b>相邻不同元素炮塔互相增幅</b>：2 种 +12% 伤害；3 种 +26% 伤害/射速 +10%；最高 6 种 +85% 伤害/射速 +34%</span>' +
    '<span class="aff">📍 <b>怎么看出来</b>：正在共鸣的炮塔会亮起一圈<b>虚线光环</b>，格子左上角显示 <b>🎵元素种类数</b>；点开建筑详情可看到具体倍率与附加效果</span>' +
    '<span class="aff">🔥 <b>爆燃弹药</b>：动能 + 火焰 → 攻击附加灼烧</span>' +
    '<span class="aff">⚡ <b>导电冰霜</b>：冰霜 + 电磁 → 攻击附带小范围溅射</span>' +
    '<span class="aff">🧬 <b>腐蚀光斑</b>：能量 + 剧毒 → 攻击削减敌人抗性</span>' +
    '<span class="aff">☠️ <b>毒焰</b>：火焰 + 剧毒 → 攻击附加毒层</span>' +
    '<span class="aff">🧊 <b>碎冰弹</b>：冰霜 + 动能 → 概率定身</span>' +
    '<span class="aff">🌩️ <b>弧光场</b>：能量 + 电磁 → 攻击额外弹射一个目标</span>' +
    '</div>' +
    '<h4>Boss 机制与反制</h4><div class="afflist">' +
    Object.entries(BossEncounters.defs).map(([key,def])=>
      '<span class="aff boss-counter" data-boss-counter="'+key+'">'+
        '<span class="boss-counter-icon" aria-hidden="true">'+uiEnemy(key,BOSS_DEFS[key].icon)+'</span>'+
        '<span class="boss-counter-head"><b>'+BOSS_DEFS[key].name+' · '+def.name+'</b>：<span>蓄力'+def.windup+'秒。</span></span>'+
        '<span class="boss-counter-tip">'+def.hint+'</span></span>').join('')+
    '<span class="aff">Boss韧性：武器眩晕累计1.2秒后抵抗武器眩晕4秒，主动时间冻结仍可完整生效并打断。弱点显露：打断后受到伤害增加20%；机械核心过热时增加50%。阶段突破提供抢修或冷却返还，每波每Boss阶段只领取一次，读档不重复。</span></div>'+
    '<h4>新增炮塔</h4><div class="afflist">' +
    '<span class="aff">🧪 <b>毒液喷射塔</b>：叠加毒层持续掉血，无视护盾侵蚀生命</span>' +
    '<span class="aff">📢 <b>声波共振塔</b>：扇形声波同时打击射程内全部梦魇并击退</span>' +
    '<span class="aff">🚀 <b>导弹发射塔</b>：追踪导弹，命中后大范围爆炸</span>' +
    '<span class="aff">🕳️ <b>引力奇点塔</b>：持续拉扯敌人聚拢并大幅减速（控场）</span>' +
    '<span class="aff">🔺 <b>棱镜分裂塔</b>：光束分裂，一次攻击打击多个目标</span>' +
    '</div>' +
    '<h4>新增梦魇</h4><div class="afflist">' +
    '<span class="aff">🪞 <b>镜面</b>：反弹 28% 远程伤害给开火的炮塔</span>' +
    '<span class="aff">🦠 <b>窃金</b>：每次攻击窃取你当前金币的 6%</span>' +
    '<span class="aff">⏳ <b>时空</b>：光环内友军移速 +50%</span>' +
    '<span class="aff">🚫 <b>虚无</b>：光环内炮塔伤害 -55%</span>' +
    '<span class="aff">🗿 <b>巨像</b>：三段护盾，每段需持续输出打破</span>' +
    '<span class="aff">🔧 <b>破坏</b>：无视铁门，直扑你的建筑</span>' +
    '<span class="aff">🧬 <b>适应</b>：每次受伤对该伤害类型产生抗性（最高 70%）</span>' +
    '<span class="aff">🐝 <b>孵化母虫</b>：持续孵化梦魇幼虫</span>' +
    '</div>' +
    '<h4>符文系统</h4><div class="afflist">' +
    '<span class="aff">🔮 <b>掉落</b>：击杀梦魇有几率掉落符文，波次越高掉率与品质越好</span>' +
    '<span class="aff">🎨 <b>五档品质</b>：普通(1词条) 精良(2) 稀有(2) 史诗(3) 传说(4)，品质越高数值越强</span>' +
    '<span class="aff">💠 <b>镶嵌</b>：每座建筑 2 个符文槽（符文宗师每级 +1），按 <b>G</b> 打开背包镶嵌</span>' +
    '<span class="aff">⬆️ <b>强化</b>：消耗灵魂强化符文，每级效果 +12%；多余符文可分解换灵魂</span>' +
    '<span class="aff">📋 <b>词条</b>：伤害 / 射速 / 射程 / 暴击率 / 暴击伤害 / 穿透 / 减速 / 金币 / 发电</span>' +
    '</div>' +
    '<h4>波次挑战</h4><div class="afflist">' +
    '<span class="aff">⚡ <b>疾风清场</b>：限时清波　🚪 <b>铁壁无损</b>：门不受伤　🧱 <b>秋毫无犯</b>：不损建筑</span>' +
    '<span class="aff">🔥 <b>烈焰专精</b>：火焰击杀数　🤫 <b>静默作战</b>：不用技能　🗡️ <b>连环斩杀</b>：连杀数</span>' +
    '<span class="aff">🎁 达成奖励大量灵魂，HUD 实时显示进度</span>' +
    '</div>' +
    '<h4>胜负条件</h4><div class="afflist">' +
    '<span class="aff">💀 <b>失败</b>：床铺生命归零，美梦被打断</span>' +
    '<span class="aff">👑 <b>胜利</b>：第 <b>60 波</b>击败最终 BOSS【终焉梦魇】即可通关，之后可继续无尽模式</span>' +
    '<span class="aff">😈 <b>BOSS 轮换</b>：梦魇领主 → 深渊巨口 → 机械核心 → 虚空之影 →（终焉梦魇）</span>' +
    '</div>' +
    '<h4>敌人图鉴</h4><div class="afflist">' +
    Object.keys(ENEMY_DEFS).map(k => {
      const d = ENEMY_DEFS[k];
      const rw = [];
      if (d.res) Object.keys(d.res).forEach(t => rw.push('<i style="color:#8ef6ff">' + DMG[t].icon + '-' + (d.res[t] * 100) + '%</i>'));
      if (d.weak) Object.keys(d.weak).forEach(t => rw.push('<i style="color:#ffe066">' + DMG[t].icon + '+' + (d.weak[t] * 100) + '%</i>'));
      const sp = [];
      if (d.flying) sp.push('飞行·无视门'); if (d.stealth) sp.push('隐身'); if (d.heal) sp.push('治疗光环');
      if (d.burrow) sp.push('钻地·无视门'); if (d.emp) sp.push('EMP瘫痪'); if (d.mimic) sp.push('拟态');
      if (d.curse) sp.push('亡语诅咒'); if (d.parasite) sp.push('寄生'); if (d.ward) sp.push('守望护盾');
      if (d.revive) sp.push('残骸复苏·可打断'); if (d.freezeTower) sp.push('冻缓炮塔'); if (d.swarm) sp.push('群体');
      if (d.buildingBonus) sp.push('建筑克星x' + d.buildingBonus); if (d.devour) sp.push('吞噬');
      if (d.summon) sp.push('召唤'); if (d.split) sp.push('分裂'); if (d.explode) sp.push('自爆');
      if (d.shieldself) sp.push('自带护盾'); if (d.vamp) sp.push('吸血'); if (d.frenzy) sp.push('残血狂暴');
      return '<span class="aff enemy-entry">' + uiEnemy(k,d.icon) + '<span><b>' + d.name + '</b> ' + rw.join(' ') + (sp.length ? ' <em>' + sp.join('·') + '</em>' : '') + '<small class="enemy-counter">应对：'+enemyCounterHint(k)+'</small></span></span>';
    }).join('') +
    '</div>' +
    '<h4>经济规则</h4><div class="hnote">' +
    '<b>所有建筑</b>：每升 1 级，花费 = 上一级的 <b>2 倍</b><br>' +
    '<b>床 / 矿机</b>：Lv1—8 产出每级 <b>2 倍</b>，此后每级 <b>1.8 倍</b>。' +
    '后期投资的回本时间逐渐增加，需要在扩产与防御间取舍<br>' +
    '<b>炮塔 / 门 / 其他</b>：属性按<b>原线性设计</b>成长，但成本同样翻倍 —— ' +
    '所以它们的升级性价比会随等级下降，高级升级是<b>奢侈品</b>，通常优先铺数量<br>' +
    '<b>银行</b>：每波利息最多为存款15%，且不超过当前18秒产出（最低上限60金币）<br>' +
    '<b>科技</b>：第5/15/30波开启第二/三/四层，等级上限随波次推进' +
    '</div>' +
    '<h4>电力规则</h4><div class="hnote">' +
    '<b>开局 0 金币、0 电量</b> —— 一切都得从零攒起<br>' +
    '<b>电量 = 第二种货币</b>：只用于 <b>Lv8 以上升级</b>，与机器能否运行完全无关<br>' +
    '<b>持续发电来源 = 发电机</b>：每级发电速率 x2，升级永不耗电；局内摇奖也能一次性补电<br>' +
    '<b>炮塔</b>：建造与运行均不耗电，<b>没电也照常开火</b><br>' +
    '开局提示：先靠床的金币产出攒钱，尽快建出第一台发电机' +
    '</div>' +
    '<h4>操作</h4><div class="hnote">' +
    '1-9/0/- 选择建筑并点击空位建造 · 点击已有建筑/铁门/床铺查看与升级<br>' +
    'Q/W/E/R/T/F 释放技能 · 空格 提前召唤下一波 · P 暂停 · 右键/ESC 取消<br>' +
    '建筑 / 床 / 铁门均可升到 <b>50 级</b>，<b>每级都有专属名字</b>（如激光塔 → 末影激光塔）<br>' +
    '<b>U</b> 升级选中 · <b>M</b> 升满选中 · <b>Shift+M</b> 全体升满 · <b>X</b> 出售选中<br>' +
    '床躺着不再自动涨金币 —— 想提高产出就必须<b>升级床</b>；挂机会累积「发育」，提升灵魂获取<br>' +
    '铁门 50 级终极形态为 <b>金钟罩</b><br>' +
    '建筑达到 Lv' + BRANCH_AT + ' 可在详情面板转职（二选一），转职后属性大幅提升<br>' +
    '进度每波自动保存，也可手动点 💾 保存；开局可选择「继续梦境」' +
    '</div>';
}
/* ------------------------------------------------------------------
 * 屏幕适配（桌面 + 手机）
 *   1) 尺寸优先取 visualViewport：手机浏览器地址栏会动态遮挡，
 *      innerHeight 会把被遮住的部分也算进去，直接用会让画布被顶出屏幕。
 *   2) 刘海 / 灵动岛 / 底部横条的安全区要从可用尺寸里扣掉，否则横屏时
 *      左边的 HUD 会被刘海压住；两侧留白不等时再做居中偏移补偿。
 * ------------------------------------------------------------------ */
function viewportSize() {
  const vv = window.visualViewport;
  const w = (vv && vv.width) ? vv.width : window.innerWidth;
  const h = (vv && vv.height) ? vv.height : window.innerHeight;
  return { w: w || 1280, h: h || 720 };
}
function safeInset() {
  let t = 0, r = 0, b = 0, l = 0;
  try {
    const cs = getComputedStyle(document.documentElement);
    const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
    t = num(cs.getPropertyValue('--sat')); r = num(cs.getPropertyValue('--sar'));
    b = num(cs.getPropertyValue('--sab')); l = num(cs.getPropertyValue('--sal'));
  } catch (e) { /* 不支持 env() 的老浏览器：当 0 处理 */ }
  return { t, r, b, l };
}
function isPortrait() { const vp = viewportSize(); return vp.h > vp.w; }

/* ---------------- 手机端（触摸设备）适配 ---------------- */
const Mobile = {
  /** 是否触摸设备。maxTouchPoints 兜底：部分安卓浏览器不带 ontouchstart。 */
  isTouch: ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0,
  /** 短边 ≤ 500px 才算手机。平板竖屏（iPad mini 744）画布已经够大，不打扰。 */
  isPhone: false,
  /** 判定阈值：手机竖屏宽度最大约 430（iPhone Pro Max），留些余量到 500。 */
  PHONE_SHORT_SIDE: 500,
  /** 玩家已经处理过竖屏提示，不再自动弹出。 */
  hintDismissed: false,
  /** 是否处于全屏。 */
  fullscreenOn: false,
  /** 「旋转画面」竖屏模式的角度：0 = 关闭，90 / -90 = 两个旋转方向。
   *  为什么需要两个方向：系统开了「旋转锁定」时浏览器只能报告竖屏，
   *  拿不到手机的真实物理朝向，所以给玩家一个「翻转方向」按钮兜底。 */
  rotated: 0,

  /** 进入全屏：安卓 / 华为 / 小米等 Chromium 内核可用；iPhone Safari 不支持，返回 false。 */
  enterFullscreen() {
    const el = document.documentElement;
    const fn = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.msRequestFullscreen;
    if (!fn) return Promise.resolve(false);
    try {
      const r = fn.call(el, { navigationUI: 'hide' });
      return Promise.resolve(r).then(() => { this.fullscreenOn = true; return true; }, () => false);
    } catch (e) { return Promise.resolve(false); }
  },
  exitFullscreen() {
    const fn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if (fn) { try { const r = fn.call(document); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
    this.fullscreenOn = false;
  },
  /** 锁定横屏。安卓 Chromium 要求先进入全屏；iPhone Safari 不支持。 */
  lockLandscape() {
    try {
      const o = screen.orientation;
      if (o && o.lock) return Promise.resolve(o.lock('landscape')).then(() => true, () => false);
    } catch (e) { /* 不支持或未全屏 */ }
    return Promise.resolve(false);
  },
  /** 手机上的「开始玩」：全屏 + 锁横屏，失败就退回提示 / 旋转画面。 */
  goFullscreenLandscape() {
    return this.enterFullscreen().then(fs => {
      return (fs ? this.lockLandscape() : Promise.resolve(false)).then(lk => {
        if (!lk) {
          setTip(fs
            ? '已全屏。请把手机横过来 —— 如果没反应，说明开了旋转锁定，可改用「旋转画面」'
            : '这个浏览器不支持全屏，请手动把手机横过来，或用「旋转画面」', 7);
        }
        this.dismissHint();
        refitAll();
        return { fs, lk };
      });
    });
  },
  /** 竖屏兜底方案：把游戏整体转 90°，可用空间从 390×844 变成 844×390，尺寸和横屏一样大。 */
  useRotatedLayout() {
    this.rotated = 90;
    document.body.classList.add('rotated');
    this.dismissHint();
    refitAll();
    setTimeout(refitAll, 320);
  },
  /** 画面上下颠倒时翻转 180°（旋转锁定下无法自动判断方向，只能让玩家点一下） */
  flipRotate() {
    this.rotated = this.rotated === 90 ? -90 : 90;
    refitAll();
    setTimeout(refitAll, 320);
  },
  /** 退出旋转，回到普通竖屏，并把选择权交还给玩家 */
  exitRotated() {
    this.rotated = 0;
    document.body.classList.remove('rotated');
    this.hintDismissed = false;
    const el = $('rotateHint'); if (el) el.classList.add('show');
    refitAll();
  },
  showHint() { const el = $('rotateHint'); if (el) el.classList.add('show'); },
  dismissHint() {
    this.hintDismissed = true;
    const el = $('rotateHint'); if (el) el.classList.remove('show');
    refitAll();
    setTimeout(refitAll, 250);
  },
  /** 竖屏 + 手机 才提醒横屏 */
  refreshHint() {
    if (typeof TouchControls !== 'undefined' && TouchControls.active()) return;
    if (!this.isTouch || this.hintDismissed) return;
    const vp = viewportSize();
    this.isPhone = Math.min(vp.w, vp.h) <= this.PHONE_SHORT_SIDE;
    if (vp.h > vp.w && this.isPhone && !this.rotated) this.showHint();
    else { const el = $('rotateHint'); if (el) el.classList.remove('show'); }
  },
  /** 触摸设备把键盘快捷键提示换成触摸操作说明（同时腾出高度给加大的按钮） */
  applyHintText() {
    const el = $('hint'); if (!el || !this.isTouch) return;
    // 控制在 3 行以内：#hint 是 flex:1 + overflow:hidden，超出会被切掉最后一行
    el.innerHTML = '<b>建造</b> 点卡片选中 → 点格子放置<br>' +
      '<b>取消</b> 长按画面　<b>升级</b> 点建筑 / 铁门<br>' +
      '<b>技能</b> 点右侧格子，波次会自动推进';
  },
  toggleFullscreen() {
    if (this.fullscreenOn || document.fullscreenElement || document.webkitFullscreenElement) this.exitFullscreen();
    else this.goFullscreenLandscape();
  },
};

function fit() {
  const wrap = document.getElementById('wrap');
  if (!wrap) return;
  const vp = viewportSize();
  const p = safeInset();
  const phone = typeof TouchControls !== 'undefined' && TouchControls.playing();
  const reserve = typeof TouchControls !== 'undefined' ? TouchControls.insets() : {t:0,b:0};
  const portrait = vp.h > vp.w;
  wrap.style.top = '';
  if (Mobile.rotated && portrait) {
    // 竖屏 + 旋转模式：把可用宽高对调（旋转 90° 后 844×390 就变成「宽 844、高 390」）
    const availW = Math.max(180, vp.h - p.t - p.b);
    const availH = Math.max(140, vp.w - p.l - p.r);
    const s = Math.min(availW / 1280, availH / 720);
    wrap.style.transform = 'translate(-50%,-50%) rotate(' + Mobile.rotated + 'deg) scale(' + s.toFixed(5) + ')';
    return;
  }
  // 竖屏不需要给侧边刘海留白（横屏才需要），底部横条始终留
  const insL = portrait && !phone ? 0 : p.l, insR = portrait && !phone ? 0 : p.r;
  const availW = Math.max(180, vp.w - insL - insR);
  const availH = Math.max(140, vp.h - p.t - p.b - reserve.t - reserve.b);
  const s = Math.min(availW / 1280, availH / (phone ? 490 : 720));
  const dx = (insL - insR) / 2, dy = (p.t + reserve.t - p.b - reserve.b) / 2;
  if (phone && portrait) {
    const boardTop=p.t+reserve.t+12;
    wrap.style.top=boardTop+'px';
    wrap.style.transform='translate(calc(-50% + '+dx.toFixed(2)+'px),0) scale('+s.toFixed(5)+')';
    // The origin is the native board centre; compensate for scale before anchoring its top.
    wrap.style.top=(boardTop-(490-490*s)/2)+'px';
    document.body.style.setProperty('--phone-guide-top',(boardTop+490*s+18)+'px');
    return;
  }
  wrap.style.transform = 'translate(calc(-50% + ' + dx.toFixed(2) + 'px), calc(-50% + ' + dy.toFixed(2) + 'px)) scale(' + s.toFixed(5) + ')';
}

function initMobile() {
  if (!Mobile.isTouch) return;                 // 桌面端完全不受影响
  document.body.classList.add('touch');
  if (typeof TouchControls !== 'undefined') TouchControls.init();
  Mobile.applyHintText();
  const bf = $('btnFull'); if (bf) bf.onclick = () => Mobile.toggleFullscreen();
  const rhFull = $('rhFull'); if (rhFull) rhFull.onclick = () => Mobile.goFullscreenLandscape();
  const rhRot = $('rhRotate'); if (rhRot) rhRot.onclick = () => Mobile.useRotatedLayout();
  const rhSkip = $('rhSkip'); if (rhSkip) rhSkip.onclick = () => Mobile.dismissHint();
  const rotFlip = $('rotFlip'); if (rotFlip) rotFlip.onclick = () => Mobile.flipRotate();
  const rotExit = $('rotExit'); if (rotExit) rotExit.onclick = () => Mobile.exitRotated();
  // iOS Safari：拦掉页面级双指缩放（面板内部的滚动不受影响）
  ['gesturestart', 'gesturechange'].forEach(t =>
    document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  Mobile.refreshHint();
}
function fitHUD() {
  var h = document.getElementById('hud');
  h.classList.remove('compact', 'ultra');
  if (h.scrollWidth > h.clientWidth + 1) h.classList.add('compact');
  if (h.scrollWidth > h.clientWidth + 1) h.classList.add('ultra');
}
function applyCompactBar() {
  var bar = document.getElementById('buildBar'); if (!bar) return;
  var cards = bar.children; if (!cards.length) return;
  var available = bar.clientWidth - 10;
  var need = cards.length * 88 + (cards.length - 1) * 6;
  // 卡片最少可压到 54px：只要放得下就整行均分，避免底部出现横向滚动条
  var minNeed = cards.length * 54 + (cards.length - 1) * 4;
  if (available >= need || available >= minNeed) { bar.classList.add('wide'); } else { bar.classList.remove('wide'); }
}
function updateBuildBarOverflow() {
  var el = document.getElementById('buildBar'); if (!el) return;
  requestAnimationFrame(function () {
    if (el.scrollWidth > el.clientWidth + 1) el.classList.add('canScroll');
    else el.classList.remove('canScroll');
  });
}
function scrollBuildKeyIntoView(k) {
  var el = document.getElementById('buildBar'); if (!el) return;
  var card = el.querySelector('.card[data-k="' + k + '"]');
  if (card && card.scrollIntoView) card.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
}
function refitAll() { if (typeof TouchControls !== 'undefined') TouchControls.layout(); fit(); fitHUD(); updateBuildBarOverflow(); applyCompactBar(); Mobile.refreshHint(); }
window.addEventListener('resize', refitAll);
// 手机转屏 / 进出全屏后浏览器上报的尺寸有延迟，补两次再算一遍
window.addEventListener('orientationchange', function () { refitAll(); setTimeout(refitAll, 120); setTimeout(refitAll, 450); });
['fullscreenchange', 'webkitfullscreenchange'].forEach(t =>
  document.addEventListener(t, function () {
    Mobile.fullscreenOn = !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
    setTimeout(refitAll, 120); setTimeout(refitAll, 450);
  }));
// 地址栏收放 / 软键盘弹出：只重算缩放，不触发别的布局
if (window.visualViewport) {
  // 地址栏、全屏和方向变化都可能只触发 visualViewport；重算完整触屏状态，
  // 确保旋转提示、HUD 紧凑态和画布缩放一起更新。
  window.visualViewport.addEventListener('resize', refitAll);
  window.visualViewport.addEventListener('scroll', fit);
}
initMobile();
refitAll();

let last = performance.now();
const FIXED_DT = 1 / 60;   // 固定模拟步长（联机/复现的前提：模拟结果与帧率无关）
let simAcc = 0;
function resetFrameClock() {
  last = performance.now();
  simAcc = 0;
  clearHold(); _holdStart = null; _holdFired = false;
  hoverCell = null; mouse.x = -999;
}
// Visibility is separate from the player/story pause, so returning cannot dismiss a choice
// or undo a manual pause. Discard elapsed wall time instead of catching up the battle.
document.addEventListener('visibilitychange', () => { resetFrameClock(); Music.setBackground(document.hidden); });
window.addEventListener('pageshow', resetFrameClock);
function loop(now) {
  // 先把下一帧排上：任何一帧里抛出的异常都不会再让主循环「静默死掉」——
  // 之前 render() 里一个 NaN 半径（过载爆轰的 boom 缺 max 字段）就能把整个游戏永久冻结。
  requestAnimationFrame(loop);
  if (document.hidden) { last = now; simAcc = 0; return; }
  let dt = (now - last) / 1000; last = now;
  if (!isFinite(dt) || dt < 0) dt = 0;
  dt = Math.min(dt, 0.25);          // 切后台回来不要一次追几百帧
  T += dt;
  // 面板属性缓存按帧失效：一帧内（含 2×/3× 倍速的多次 step）bstat 只算一次
  statFrame++;
  try {
    // 固定步长累加器：无论 30/60/144Hz，模拟都按 1/60 秒推进，帧率只影响画面平滑度
    if (G && !G.over && !paused) {
      simAcc += dt * timeScale;
      let n = 0;
      while (simAcc >= FIXED_DT && n < 15) {
        step(FIXED_DT); simAcc -= FIXED_DT; n++;
        // 剧情或结算可在某个子步中途暂停；不要再补跑本帧余下的战斗。
        if (paused || G.over) { simAcc = 0; break; }
      }
      if (n >= 15) simAcc = 0;      // 追不上就丢掉欠帧，避免雪崩
    } else simAcc = 0;
    if (G) { render(dt); updateHUD(dt); if (typeof WatchUI !== 'undefined') WatchUI.update(dt); }   // 帧时长传给渲染层，动画衰减按真实时间推进
  } catch (err) {
    if (G) G.loopErrors = (G.loopErrors || 0) + 1;
    console.error('[loop]', err);
  }
}
let LAST_SAVE = null;
function init() {
  Music.init();
  Accessibility.init();
  Graphics.init();
  const unlockAudio = () => { Music.unlock(); SFX.init(); };
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('keydown', unlockAudio, { once: true });
  newGame();
  buildBuildBar(); buildSkillBar(); buildTechPanel(); buildAchPanel(); buildHelp(); buildLottery(); bindUI();
  paused = true;
  $('bestWave').textContent = +Store.get('tangping_best', 0) || 0;
  const sv = loadSave();
  // 快照的波次在 run 段里（读顶层 wave 恒为 undefined）
  const svRun = (sv && sv.run) || null;
  $('btnContinue').style.display = svRun && svRun.wave > 0 ? '' : 'none';
  if (svRun && svRun.wave > 0) $('saveInfo').textContent = '存档：第 ' + svRun.wave + ' 波 · ' + (sv.buildings ? sv.buildings.length : 0) + ' 座建筑';
  LAST_SAVE = sv;
  MENU_HTML = $('overlay').innerHTML;
  wireMenu();
  wireDreamMenuButtons();
  initDreamUI();
  if (typeof WatchUI !== 'undefined') WatchUI.init();
  showMenu();
  keepMenuInputSeparate();
  syncAudioUI();
  requestAnimationFrame(loop);
}
// 启动兜底：单 script 拼接下任一模块顶层抛错都会白屏，至少要把错误亮出来
try {
  init();
} catch (err) {
  console.error('[init]', err);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#141225;color:#f87171;font-size:16px;z-index:9999;text-align:center;padding:24px';
  box.innerHTML = '<div style="font-size:40px">⚠️</div><div>游戏启动失败，请刷新页面重试。</div>' +
    '<div style="color:#9d96c9;font-size:12px;max-width:560px;word-break:break-all">' + String(err && err.message || err).replace(/[<>&]/g, '') + '</div>';
  document.body.appendChild(box);
}
