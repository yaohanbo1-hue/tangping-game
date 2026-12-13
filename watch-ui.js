// Native, non-blocking entry to the night's decisions and small discoveries.
const WatchUI = (() => {
  let root, entry, open = false, tab = 'watch', previousFocus = null, pauseGame = null, previousPause = true;
  let observedGame = null, refresh = 0, lastWave = -1, interactionText = '', propKey = '';
  const byId = id => document.getElementById(id);
  const text = (el, value) => { const next = String(value == null ? '' : value); if (el.textContent !== next) el.textContent = next; };
  const visible = el => !!el && !el.hidden && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
  const node = (tag, cls, value) => { const el = document.createElement(tag); if (cls) el.className = cls; if (value != null) text(el, value); return el; };
  const messageText = value => typeof value === 'string' ? value : value?.text ? [value.speaker,value.text].filter(Boolean).join(' · ') : '';
  function game() { return typeof G !== 'undefined' ? G : null; }
  function watchView() { return typeof NightWatch !== 'undefined' ? NightWatch.view() : {}; }
  function secretView() { return typeof HiddenSecrets !== 'undefined' ? HiddenSecrets.view() : {}; }
  function blocked() {
    return ['overlay','tutorialOverlay','storyDialog','npcPanel','diaryPanel','fragmentGallery','fragmentDetail','itemDetail','actCard','deepDreamTransition'].some(id=>visible(byId(id))) ||
      !!document.querySelector('.slide.open, #questPanel.open, #runePanel.open, #savePanel.open') ||
      (typeof TouchControls !== 'undefined' && TouchControls.sheetOpen());
  }
  function setTab(value, focus = false) {
    tab = ['watch', 'room', 'finds'].includes(value) ? value : 'watch';
    byId('watchQuickLive').hidden = tab !== 'watch' || game()?.experience !== 'story';
    root.querySelector('.watch-pages').scrollTop = 0;
    for (const button of root.querySelectorAll('[data-watch-tab]')) {
      const selected = button.dataset.watchTab === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      if (selected && focus) button.focus();
    }
    for (const panel of root.querySelectorAll('[data-watch-page]')) panel.hidden = panel.dataset.watchPage !== tab;
  }
  function init() {
    if (root?.isConnected) return;
    entry = node('button', 'watch-entry'); entry.type = 'button'; entry.id = 'watchEntry';
    entry.innerHTML = UiArt.icon('book')+'<span>守夜手记</span><i aria-hidden="true"></i>';
    entry.hidden = true; entry.onclick = () => api.open();
    // Anchor to the brand slot, not the viewport: HUD and board scale together.
    document.querySelector('#hud .logo').before(entry);
    root = node('div', 'watch-backdrop'); root.id = 'watchNotebook'; root.hidden = true;
    root.innerHTML = '<section class="watch-notebook" role="dialog" aria-modal="true" aria-labelledby="watchTitle">'+
      '<header class="watch-heading"><div><small>值夜记录 · 灯还亮着</small><h2 id="watchTitle">守夜手记</h2></div><button id="watchClose" type="button" aria-label="关闭守夜手记">关闭</button></header>'+
      '<button type="button" id="watchQuickLive" class="watch-live-link" hidden></button>'+
      '<nav class="watch-tabs" role="tablist" aria-label="手记栏目"><button type="button" role="tab" id="watchTabWatch" data-watch-tab="watch" aria-controls="watchPageWatch">这一夜</button><button type="button" role="tab" id="watchTabRoom" data-watch-tab="room" aria-controls="watchPageRoom">宿舍角落</button><button type="button" role="tab" id="watchTabFinds" data-watch-tab="finds" aria-controls="watchPageFinds">发现册 <span id="watchFoundCount"></span></button></nav>'+
      '<div class="watch-pages"><section id="watchPageWatch" role="tabpanel" aria-labelledby="watchTabWatch" data-watch-page="watch"><div class="watch-scene-line"><span class="watch-lamp" aria-hidden="true"></span><small id="watchWave"></small></div><h3 id="watchOfferTitle"></h3><p id="watchOfferDescription"></p><p id="watchOfferHint" class="watch-muted"></p><div id="watchChoices" class="watch-choices"></div><section id="watchActive" class="watch-active" hidden><b></b><p></p><small></small></section><p id="watchResult" class="watch-result" hidden></p><blockquote id="watchRoommate" class="watch-roommate"></blockquote><details id="watchPast"><summary>之前的守夜记录</summary><ol id="watchHistory"></ol></details></section>'+
      '<section id="watchPageRoom" role="tabpanel" aria-labelledby="watchTabRoom" data-watch-page="room" hidden><div class="watch-room-links" id="watchRoomLinks"><button type="button" id="watchEnterLive" class="watch-live-link"></button><button type="button" id="watchEnterLedger" class="watch-live-link"></button><button type="button" id="watchEnterKnocks" class="watch-live-link"></button></div><p class="watch-muted">也能留在手记里慢慢看，战斗保持暂停。</p><div id="watchProps" class="watch-props"></div><p id="watchPropDescription" class="watch-prop-description"></p><p id="watchInteraction" class="watch-response" role="status" aria-live="polite">选择一处角落，听听它的回应。</p></section>'+
      '<section id="watchPageFinds" role="tabpanel" aria-labelledby="watchTabFinds" data-watch-page="finds" hidden><section id="watchStoryClues" class="watch-story-clues" aria-labelledby="watchStoryCluesTitle" hidden><h3 id="watchStoryCluesTitle">亲眼见过的线索</h3><ol></ol></section><div id="watchPrintAlbum" class="rain-album"></div><div id="watchLedgerAlbum" class="ledger-album"></div><div id="watchKnockAlbum" class="ledger-album"></div><h3>夹在本子里的小事</h3><p class="watch-muted">未发现的页只留下线索。慢慢来，没有倒计时。</p><div id="watchFinds" class="watch-finds"></div></section></div>'+
      '<footer class="watch-footer"><span>翻开手记时战斗暂停，合上后保持原来的节奏。</span><button id="watchResume" type="button">合上手记</button></footer></section>';
    document.body.appendChild(root);
    byId('watchQuickLive').onclick = byId('watchEnterLive').onclick = () => showLive();
    byId('watchEnterLedger').onclick = () => showLive('ledger');
    byId('watchEnterKnocks').onclick = () => showLive('knocks');
    byId('watchClose').onclick = byId('watchResume').onclick = () => api.close();
    root.addEventListener('click', event => { if (event.target === root) api.close(); });
    for (const button of root.querySelectorAll('[data-watch-tab]')) {
      button.onclick = () => setTab(button.dataset.watchTab);
      button.onkeydown = event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault(); const all = [...root.querySelectorAll('[data-watch-tab]')], index = all.indexOf(button);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? all.length-1 : (index+(event.key === 'ArrowRight' ? 1 : -1)+all.length)%all.length;
        setTab(all[next].dataset.watchTab, true);
      };
    }
    document.addEventListener('keydown', event => {
      if (!open && !liveGame) return;
      const dialog = liveGame ? live : root;
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); api.close(); return; }
      if (event.key === 'Tab') {
        const items = [...dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),summary,[tabindex="0"]')].filter(el => el.tabIndex >= 0 && el.getClientRects().length);
        const first = items[0], last = items.at(-1), active = document.activeElement;
        if (event.shiftKey && (active === first || !dialog.contains(active))) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && (active === last || !dialog.contains(active))) { event.preventDefault(); first?.focus(); }
      }
      // Keep gameplay shortcuts out while retaining normal button/arrow defaults.
      if (!dialog.contains(event.target) || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) event.stopPropagation();
    }, true);
    setTab('watch');
  }
  function syncChoices(view) {
    const host = byId('watchChoices'), choices = view.available ? view.choices || [] : [];
    const keys = choices.map(c => String(c.id)).join('|');
    if (host.dataset.keys !== keys) {
      host.replaceChildren(); host.dataset.keys = keys;
      for (const choice of choices) {
        const card = node('div', 'watch-choice'), button = node('button', 'watch-choice-action');
        button.type = 'button'; button.dataset.choice = choice.id;
        button.append(node('b'), node('span'));
        card.append(button); host.appendChild(card);
        button.onclick = () => { if (typeof NightWatch !== 'undefined') {
          const accepted = NightWatch.choose(button.dataset.choice); render();
          if (accepted) {
            const active = byId('watchActive'), result = byId('watchResult'), destination = !active.hidden ? active : !result.hidden ? result : byId('watchRoommate');
            destination.tabIndex = -1; destination.focus({preventScroll:true}); destination.scrollIntoView({block:'nearest'});
          }
        } };
      }
    }
    for (let i = 0; i < choices.length; i++) {
      const choice = choices[i], card = host.children[i], button = card.querySelector('button');
      text(button.querySelector('b'), choice.title); text(button.querySelector('span'), choice.description);
    }
  }
  function renderWatch(view) {
    text(byId('watchRoommate'), messageText(view.roomMessage) || '纸页轻轻翻动，没有人催你。');
    text(byId('watchWave'), '第 '+(view.wave || game()?.wave || 1)+' 波 · '+(game()?.state === 'build' ? '备战灯下' : '防线进行中'));
    text(byId('watchOfferTitle'), view.title || '这一夜才刚刚开始');
    text(byId('watchOfferDescription'), view.description || '先守住眼前的防线。等到备战时，再来看看有什么需要你决定。');
    text(byId('watchOfferHint'), view.hint || '翻到这一页时，想留下什么？'); syncChoices(view);
    const active = byId('watchActive'); active.hidden = !view.active;
    if (view.active) {
      text(active.querySelector('b'), view.active.title); text(active.querySelector('p'), view.active.description);
      text(active.querySelector('small'), '第 ' + view.active.wave + ' 波过后，回来读回信。');
    }
    const result = byId('watchResult'); result.hidden = !view.result;
    if (view.result) { text(result, [view.result.title, view.result.description].filter(Boolean).join(' · ')); }
    const history = (view.history || []).slice().reverse(), list = byId('watchHistory');
    const signature = JSON.stringify(history);
    if (list.dataset.signature !== signature) { list.dataset.signature = signature; list.replaceChildren(...history.map(r => node('li','', '第'+r.wave+'波 · '+r.title+'：'+(r.description||'')))); }
    byId('watchPast').hidden = !history.length;
  }
  function renderSecrets(view) {
    renderAlbum(); renderLedgerAlbum(); renderKnockAlbum();
    const cluePanel = byId('watchStoryClues'), clueList = cluePanel.querySelector('ol');
    const clues = StoryProps.observations(game());
    const clueKey = clues.map(clue => clue.wave).join(',');
    cluePanel.hidden = !clues.length;
    if (cluePanel.dataset.clues !== clueKey) {
      cluePanel.dataset.clues = clueKey;
      clueList.replaceChildren(...clues.map(clue => {
        const card = node('li','watch-story-clue');
        card.append(node('small','','第 '+clue.wave+' 波'),node('strong','',clue.name),node('p','',clue.note));
        return card;
      }));
    }
    text(byId('watchFoundCount'), (view.found||0)+'/'+(view.total||0));
    const props = view.props || [], host = byId('watchProps'), keys = props.map(p => p.key || p.id).join('|');
    const drawings = {
      window:'<path d="M7 6h38v39H7zM26 6v39M7 25h38M4 46h44M13 12l-2 6m10-4-2 6m15-8-2 6m9 11-2 6m-22-4-2 6"/>',
      lamp:'<path d="M24 5h4m-2 0v7M18 13h16l6 22H12zM19 13l-2 22m16-22 2 22M26 13v22M12 35h28M26 35v9m-9 3h18"/><path d="M22 24q4-9 8 0v6h-8z" fill="currentColor" opacity=".35"/>',
      clock:'<rect x="5" y="15" width="42" height="24" rx="3"/><path d="M11 39v4m30-4v4M9 10h7m20 0h7"/><text x="26" y="31" text-anchor="middle" stroke="none" fill="currentColor" font-size="10" font-family="monospace">03:07</text>',
      cat:'<path d="M11 45V16l9 9 6-5 6 5 9-9v29zM11 16l15 20 15-20M19 33h1m12 0h1M23 40l3 2 3-2M26 36v6M7 47h38"/>',
      door:'<path d="M8 46V6h35v40M14 46V12h23v34M5 47h41M30 28v5M18 39h10M18 42h7"/>'
    };
    if (host.dataset.keys !== keys) {
      host.dataset.keys = keys; host.replaceChildren();
      for (const prop of props) {
        const key = prop.key || prop.id, button = node('button', 'watch-prop'); button.type = 'button'; button.dataset.prop = key;
        const symbol = node('i', 'watch-prop-symbol'); symbol.setAttribute('aria-hidden','true');
        symbol.innerHTML = '<svg viewBox="0 0 52 52" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(drawings[key]||'<path d="M26 8l18 18-18 18L8 26z"/>')+'</svg>';
        button.append(symbol, node('b','',prop.name)); host.appendChild(button);
        button.onclick = () => {
          propKey = key;
          if (typeof HiddenSecrets !== 'undefined') { const result = HiddenSecrets.interact(key); interactionText = result?.message || '你仔细看了一会儿。'; }
          render();
          const response = byId('watchInteraction'), viewport = root.querySelector('.watch-pages');
          const r = response.getBoundingClientRect(), v = viewport.getBoundingClientRect();
          if (r.top < v.top || r.bottom > v.bottom) response.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});
        };
      }
    }
    for (const button of host.children) button.setAttribute('aria-pressed', String(button.dataset.prop === propKey));
    const selected = props.find(p => (p.key || p.id) === propKey);
    text(byId('watchPropDescription'), selected ? [selected.description,selected.hint].filter(Boolean).join(' ') : '不必急着找到所有东西。熟悉一处角落，也算有了收获。');
    text(byId('watchInteraction'), interactionText || view.message || view.lastMessage || '选择一处角落，听听它的回应。');
    const finds = view.discoveries || view.entries || [], list = byId('watchFinds');
    const signature = JSON.stringify(finds);
    if (list.dataset.signature !== signature) {
      list.dataset.signature = signature; list.replaceChildren(...finds.map(item => {
        const found = !!(item.discovered || item.found), card = node('article', 'watch-find'); card.dataset.found = String(found);
        card.append(node('small','',found ? '已夹入手记' : '一页空白'), node('h4','', found ? item.name || item.title : '尚未记录'), node('p','',found ? item.text : item.hint)); return card;
      }));
    }
  }
  function render() { if (!root) return; renderWatch(watchView()); renderSecrets(secretView()); }
  function roommate() {
    const g = game(); if (!g || g.wave === lastWave) return; lastWave = g.wave;
    const authored = messageText(watchView().roomMessage); if (authored) { text(byId('watchRoommate'), authored); return; }
    const damaged = g.bed && g.bed.hp < g.bed.maxHp*.45, broken = (g.doors||[]).filter(d=>d.broken).length;
    const line = damaged ? '室友把床沿的东西收好：“先护住这里，我帮你看着门。”' : broken ? '有人搬来一把椅子：“这边门线松了。别硬撑，修好再说。”' :
      ['走廊又静了一点。室友压低声音：“下一波你来安排，我不乱跑。”','有人把窗边的水擦掉：“雨还没停。你刚才那套布置，挺稳的。”','你听见身后一声轻轻的“嗯”。不是每次回应都需要很多话。'][Math.abs(g.wave||0)%3];
    text(byId('watchRoommate'), line);
  }
  // The paper notebook owns a pause. The observatory is a different, explicitly
  // entered surface: it restores the old state and never ticks the world itself.
  let live, liveGame = null, previewClock = 0, selectedProp = '', hintOn = false;
  let roomMode = 'prints', recalled = '';
  const canUseEntry = g => !!g && !g.over && (g.experience === 'story' || g.wave >= 2);
  function liveHeading() {
    const status = previousPause ? '保持暂停' : '战斗继续';
    text(byId('watchEnterLive'), '进宿舍找拓印 · '+status+'  ›');
    const quick = byId('watchQuickLive');
    const story = game()?.experience === 'story';
    for (const id of ['watchRoomLinks','watchEnterLive','watchEnterLedger','watchEnterKnocks','watchPrintAlbum','watchLedgerAlbum','watchKnockAlbum']) byId(id).hidden=!story;
    text(byId('watchEnterLedger'), '倒转值夜表 · '+status+'  ›');
    text(byId('watchEnterKnocks'), '三次轻响 · '+status+'  ›');
    text(byId('watchPageRoom').querySelector('.watch-muted'),story ? '也能留在手记里慢慢看，战斗保持暂停。' : '选择一处角落，听听它的回应。');
    text(quick, '雨夜拓印 · '+status+'  ›');
  }
  function initLive() {
    if (live) return;
    live = node('section','rain-room'); live.id='rainRoom'; live.hidden=true;
    live.setAttribute('role','dialog'); live.setAttribute('aria-modal','true'); live.setAttribute('aria-labelledby','rainTitle');
    live.innerHTML = `
      <div class="rain-layout">
        <div class="rain-explore">
          <header class="rain-mast">
            <div><small>守夜手记　/　宿舍角落</small><h2 id="rainTitle">雨夜拓印</h2></div>
            <div class="rain-nav"><button type="button" id="rainBook">手记</button><button type="button" id="rainPause">暂停</button></div>
          </header>
          <div class="rain-scene">
            <div class="rain-stage" id="rainStage">${roomIllustration()}
              <button type="button" id="knockPin" aria-label="听听三次轻响"><span>三次轻响</span></button>
              <button type="button" id="ledgerPin"><span>值夜表</span></button>
            </div>
          </div>
          <div class="rain-inspection" role="status" aria-live="polite" id="rainInspection"></div>
        </div>
        <button type="button" class="rain-monitor" id="rainReturn" aria-label="返回防线" aria-keyshortcuts="Escape">
          <span class="rain-telemetry"><b id="rainState"></b><span id="rainHealth"></span></span>
          <canvas width="512" height="196" id="rainLens" aria-hidden="true"></canvas>
          <span class="rain-home"><span id="rainAlert"></span><b>返回防线　↗</b></span>
        </button>
        <div class="rain-case" id="rainPrintCase">
          <div class="rain-count"><span>纸船三联印</span><b id="rainCount"></b></div>
          <nav class="rain-plates" id="rainPlates" aria-label="选择一张拓印"></nav>
          <div class="rain-task" id="rainTask">
            <strong id="rainStep"></strong>
            <p id="rainClue" aria-live="polite"></p>
            <div class="rain-answers" id="rainAnswers"></div>
            <button type="button" id="rainHint" aria-pressed="false">标出线索</button>
            <button type="button" id="rainNext" hidden>下一张拓印</button>
          </div>
          <p class="rain-coda" id="rainCoda"></p>
        </div>
        <div class="rain-case ledger-sheet" id="ledgerPanel" hidden>
          <div class="ledger-top"><span id="ledgerChapter"></span><b id="ledgerCount"></b></div>
          <div class="rain-task ledger-page">
            <h3 tabindex="-1" id="ledgerTitle"></h3>
            <p id="ledgerClue" aria-live="polite"></p>
            <ol id="ledgerStamps" aria-label="复写纸上的三格墨迹" hidden></ol>
            <div class="ledger-actions">
              <button type="button" id="ledgerHint" aria-pressed="false">标出线索</button>
              <button type="button" id="ledgerBack">退一步</button>
              <button type="button" id="ledgerReplay">重新读表</button>
              <button type="button" id="ledgerContinue">回到这一夜</button>
            </div>
          </div>
          <p class="rain-coda" id="ledgerFooter"></p>
        </div>
        <div class="rain-case ledger-sheet" id="knockPanel" hidden>
          <div class="ledger-top"><span id="knockChapter"></span><b id="knockWeather"></b></div>
          <div class="rain-task ledger-page">
            <h3 tabindex="-1" id="knockTitle"></h3>
            <p id="knockClue" aria-live="polite"></p>
            <div id="knockControls" hidden>
              <div id="knockNotes">
                <span id="knockBars" aria-hidden="true"><i></i><i></i><i></i></span>
                <b id="knockPitch"></b>
                <button type="button" id="knockListen" aria-label="再听一次，或查看三声的高低"><span id="knockSound">再听</span></button>
              </div>
              <label class="knock-handle"><span id="knockAim"></span>
                <input id="knockBeam" aria-label="左右移动灯柄" type="range" min="0" max="100" step="1" value="42">
              </label>
            </div>
            <div class="ledger-actions" id="knockChoices" hidden>
              <button type="button" data-knock-place="window">推开雨窗</button>
              <button type="button" data-knock-place="cat">留在纸猫身边</button>
            </div>
            <div class="ledger-actions" id="knockActions">
              <button type="button" id="knockShine" hidden>照一照</button>
              <button type="button" id="knockHint" aria-pressed="false">标出线索</button>
              <button type="button" id="knockRefold" hidden>换个去处</button>
              <button type="button" id="knockReplay" hidden>重听本波</button>
              <button type="button" id="knockContinue" hidden>回到这一夜</button>
            </div>
          </div>
          <p class="rain-coda" id="knockTail"></p>
        </div>
      </div>`;
    document.body.appendChild(live);
    byId('rainReturn').onclick = () => api.close();
    byId('rainBook').onclick = () => {
      const section = recalled ? 'finds' : 'room'; api.close(); api.open(section);
    };
    bindLedger();bindKnocks();
    byId('rainPause').onclick = () => { if (liveReady()) { byId('btnPause').click(); preview(); } };
    const props = secretView().props || [];
    for (const prop of props) {
      const b = node('button','rain-mark');
      b.type = 'button'; b.dataset.rainProp = prop.key; b.dataset.name=prop.name; b.setAttribute('aria-label',prop.name);
      b.append(node('span','',prop.name));
      b.onclick = () => {
        if (!liveReady()) return;
        if (roomMode==='ledger') { inspectLedger(prop.key); return; }
        if (roomMode==='knocks') { inspectKnocks(prop.key); return; }
        selectedProp = propKey = prop.key;
        const item = HiddenSecrets.interact(prop.key);
        interactionText = item.message;
        const advanced = RainPrints.inspect(prop.key);
        if (advanced) hintOn=false;
        const found = item.discovered.length ? '发现「'+HiddenSecrets.definitions.find(d=>d.id===item.discovered[0]).name+'」' : '';
        renderLive(found || (advanced ? '记下了「'+prop.name+'」的印痕。' : item.message));
      };
      byId('rainStage').appendChild(b);
    }
    for (const page of RainPrints.view().pages) {
      const b = node('button','rain-plate'); b.type='button'; b.dataset.rainPlate=page.id;
      const icon = node('i',''); icon.setAttribute('aria-hidden','true'); icon.innerHTML=sealIcon(page.id);
      b.append(icon, node('b','',page.title), node('small',''));
      b.onclick = () => { if (liveReady() && roomMode==='prints' && RainPrints.select(page.id)) resetRoom(); };
      byId('rainPlates').appendChild(b);
    }
    for (let i=0; i<3; i++) {
      const b = node('button',''); b.type='button'; b.dataset.rainAnswer = i;
      b.onclick = () => {
        if (!liveReady() || roomMode!=='prints') return;
        const result = RainPrints.answer(i);
        if (!result) return;
        if (result.ok) hintOn=false;
        renderLive(result.message);
        if (result.ok) byId('rainHint').focus({preventScroll:true});
      };
      byId('rainAnswers').appendChild(b);
    }
    byId('rainHint').onclick = () => {
      if (!liveReady() || roomMode!=='prints') return;
      hintOn = !hintOn;
      const key = RainPrints.view().target;
      const prop = props.find(p=>p.key===key);
      renderLive(hintOn && prop ? '看这里：'+prop.name+'。' : '');
      if (hintOn && prop) live.querySelector('[data-rain-prop="'+key+'"]').focus({preventScroll:true});
    };
    byId('rainNext').onclick = () => {
      if (!liveReady() || roomMode!=='prints') return;
      const page = RainPrints.view().pages.find(p=>p.step<4);
      if (page && RainPrints.select(page.id)) {
        resetRoom(); live.querySelector('[data-rain-plate="'+page.id+'"]').focus({preventScroll:true});
      }
    };
  }
  function resetRoom() {
    hintOn=false; selectedProp=''; live.querySelector('.rain-case').scrollTop=0;
    renderLive('点亮物件上的小标记，找齐船底、风帆和航灯。');
  }
  function renderLive(feedback) {
    const state = RainPrints.view();
    if (!state) return;
    const done = state.step===4, all = state.count===3;
    live.dataset.sailed=String(all);
    byId('rainTask').dataset.done=String(done);
    text(byId('rainCount'),state.count+' / 3');
    text(byId('rainStep'),done ? '已拓下 · '+state.title : state.title+'　/　'+(state.step===2 ? '辨认拓印' : '第 '+(state.step+1)+' 步'));
    text(byId('rainClue'),state.clue);
    text(byId('rainInspection'),feedback || '试着按线索观察房间里的东西。');
    const answers = byId('rainAnswers'); answers.hidden = !state.labels.length;
    state.labels.forEach((label,i)=>text(answers.children[i],label));
    for (const b of byId('rainPlates').children) {
      const page = state.pages.find(p=>p.id===b.dataset.rainPlate);
      b.setAttribute('aria-pressed',String(page.id===state.id)); b.dataset.complete=String(page.step===4);
      text(b.lastElementChild,page.step===4 ? '已拓' : page.step+' / 4');
    }
    for (const b of live.querySelectorAll('[data-rain-prop]')) {
      b.dataset.hint=String(hintOn && b.dataset.rainProp===state.target);
      b.dataset.selected=String(b.dataset.rainProp===selectedProp);
    }
    const hint=byId('rainHint');
    hint.hidden = !state.target; hint.setAttribute('aria-pressed',String(hintOn));
    text(hint,hintOn ? '收起提示' : '标出线索');
    byId('rainNext').hidden = !done || all;
    text(byId('rainCoda'),all ? '《寄往天亮》　窗上多了一只纸船。三张拓印，拼成一条回家的路。' :
      state.labels.length ? '纸上的线索取自刚才的防线，不会随战斗改变。' : '只留下拓印，不消耗资源。');
  }
  function renderAlbum() {
    const state=RainPrints.view(), host=byId('watchPrintAlbum');
    if (!state || !host) return;
    const signature = state.pages.map(p=>p.step).join('.');
    if (host.dataset.signature===signature) return;
    host.dataset.signature=signature;
    const list=node('div','rain-album-pages');
    for (const p of state.pages) {
      const item=node('article',''); item.dataset.done=String(p.step===4);
      const mark=node('i',''); mark.innerHTML=sealIcon(p.id); mark.setAttribute('aria-hidden','true');
      item.append(mark,node('b','',p.title),node('p','',p.story || '尚未拓印 · '+p.step+'/4')); list.appendChild(item);
    }
    host.replaceChildren(node('h3','',state.count===3 ? '寄往天亮 · 已集齐' : '雨夜拓印 · '+state.count+'/3'),list);
  }
  // Switch the paper on the same desk; the preview and pause owner are shared.
  function setRoomMode(mode,recall='') {
    const ledger=mode==='ledger',knocks=mode==='knocks';
    quietKnocks();
    roomMode=ledger||knocks?mode:'prints'; recalled=roomMode==='prints'?'':recall;
    hintOn=false; selectedProp='';
    live.dataset.wind=live.dataset.lane=live.dataset.knockStep=live.dataset.nextBeat='';
    live.dataset.mode=roomMode;
    live.dataset.face=live.dataset.ending=live.dataset.inverse='';
    live.dataset.sailed=String(RainPrints.view().count===3);
    text(byId('rainTitle'),ledger?'倒转值夜表':knocks?'三次轻响':'雨夜拓印');
    setDial('03:07',false);
    const pin=byId('ledgerPin');
    text(pin.firstElementChild,roomMode==='prints'?'值夜表':'拓印');
    pin.setAttribute('aria-label',roomMode==='prints'?'翻看倒转值夜表':'回到雨夜拓印');
    byId('knockPin').hidden=roomMode!=='prints';
    byId('rainPrintCase').hidden=roomMode!=='prints';
    byId('ledgerPanel').hidden=!ledger;
    byId('knockPanel').hidden=!knocks;
    for (const b of live.querySelectorAll('[data-rain-prop]')){
      b.hidden=false;text(b.firstElementChild,b.dataset.name);b.setAttribute('aria-label',b.dataset.name);
    }
    if(knocks){byId('knockPanel').scrollTop=0;return renderKnocks();}
    placeFirefly(ThreeKnocks.view());
    if (!ledger) return resetRoom();
    byId('ledgerPanel').scrollTop=0;
    renderLedger();
  }
  function setDial(time,inverse) {
    const b=live.querySelector('[data-rain-prop="clock"]');
    text(byId('rainDial'),time);
    text(b.firstElementChild,inverse?'钟的倒影':'停下的钟');
    b.setAttribute('aria-label',inverse?'钟的倒影 '+time:'停下的钟');
  }
  function bindLedger() {
    const active=()=>liveReady() && roomMode==='ledger' && !recalled;
    byId('ledgerPin').onclick=()=>{
      if(liveReady())setRoomMode(roomMode==='prints'?'ledger':'prints');
    };
    for(let i=0;i<3;i++) {
      const strip=node('li','');
      strip.append(node('time',''),node('b',''),node('small',''));
      byId('ledgerStamps').appendChild(strip);
    }
    byId('ledgerHint').onclick=()=>{
      if(!active())return;
      hintOn=!hintOn;renderLedger(hintOn?'看金色虚线圈出的地方。':'');
      if(hintOn)live.querySelector('[data-hint=true][data-rain-prop]')?.focus({preventScroll:true});
    };
    const revisit=action=>{
      if(!active()||!action())return;
      hintOn=false;selectedProp='';renderLedger();
      byId('ledgerPanel').scrollTop=0;
      byId('ledgerTitle').focus({preventScroll:true});
    };
    byId('ledgerBack').onclick=()=>revisit(NightLedger.back);
    byId('ledgerReplay').onclick=()=>revisit(NightLedger.replay);
    byId('ledgerContinue').onclick=()=>{
      if(liveReady() && recalled) {
        setRoomMode('ledger');byId('ledgerTitle').focus({preventScroll:true});
      }
    };
  }
  function inspectLedger(key) {
    if(recalled)return;
    const result=NightLedger.inspect(key);
    if(!result)return;
    selectedProp=key;
    if(result.ok)hintOn=false;
    renderLedger(result.message);
    if(live.dataset.ending)byId('ledgerTitle').focus({preventScroll:true});
  }
  function renderLedger(message='') {
    const v=NightLedger.view(recalled);
    if(!v)return;
    const complete=v.stage===4;
    live.dataset.face=v.face;
    live.dataset.ending=v.ending;
    live.dataset.inverse=String(v.stage===2||v.stage===3);
    setDial(v.clock,v.stage===2||v.stage===3);
    text(byId('ledgerChapter'),v.reading?'发现册 · 回看':['第一章 · 门后','第一章 · 门后','第二章 · 逆雨','第三章 · 余白','值夜表 · 终页'][v.stage]);
    text(byId('ledgerCount'),'收藏 '+v.count+' / 4');
    text(byId('ledgerTitle'),v.title);text(byId('ledgerClue'),v.clue);
    text(byId('rainInspection'),message || (complete?'折好的这一页，夹在发现册里。':'触碰房间里的物件，读这张纸。'));
    const stamps=byId('ledgerStamps');
    stamps.hidden=!v.rows.length;
    v.rows.forEach((r,i)=>{
      const li=stamps.children[i];
      text(li.children[0],r.time);text(li.children[1],r.name);
      text(li.children[2],r.marked?'第 '+r.order+' 印':'待印');
      li.dataset.marked=String(r.marked);
      li.dataset.next=String(hintOn&&v.targets.includes(r.key));
    });
    for (const b of live.querySelectorAll('[data-rain-prop]')) {
      b.hidden=complete;
      b.dataset.hint=String(hintOn&&v.targets.includes(b.dataset.rainProp));
      b.dataset.selected=String(b.dataset.rainProp===selectedProp);
    }
    const hint=byId('ledgerHint'),back=byId('ledgerBack');
    hint.hidden=complete;hint.setAttribute('aria-pressed',String(hintOn));
    text(hint,hintOn?'收起提示':'标出线索');
    back.hidden=v.stage===0||v.reading;text(back,complete?'换个折法':'退一步');
    byId('ledgerReplay').hidden=!complete||v.reading;
    byId('ledgerContinue').hidden=!v.reading;
    text(byId('ledgerFooter'),v.reading?'只看收藏，不会改动这一夜的进度。':
      complete?(v.count===4?'灯与雨 · 四张折页已合订。':'换个折法可保留已收下的这一页。'):
      v.stage===2?(v.phase==='wave'?'交战':'备战')+'时留下的倒影。钟只在纸上倒走。':'另一种读法也有结尾。只收藏，不消耗资源。');
  }
  function renderLedgerAlbum() {
    const host=byId('watchLedgerAlbum');
    if(!host||host.hidden)return;
    const v=NightLedger.view();
    if(!v)return;
    const signature=String(previousPause)+v.cards.map(c=>Number(c.collected)).join('');
    if(host.dataset.signature===signature)return;
    host.dataset.signature=signature;
    const list=node('div','ledger-cards');
    v.cards.forEach((card,i)=>{
      const button=node('button','');
      button.type='button';button.disabled=!card.collected;button.dataset.ledgerCard=card.id;
      button.append(node('small','',String(i+1).padStart(2,'0')),node('b','',card.title||'未拆封'));
      if(card.collected)button.onclick=()=>showLive('ledger',card.id);
      list.appendChild(button);
    });
    host.replaceChildren(node('h3','',v.count===4?'灯与雨 · 四页合订':'倒转值夜表 · '+v.count+'/4'),list);
    if(v.count)host.append(node('p','watch-muted','点折页回看。进入宿舍后'+(previousPause?'仍保持暂停。':'战斗继续。')));
  }
  // A single, short user-triggered ambient voice. Keep the existing mixer's
  // limiter, volume, mute, background and voice limits. No second AudioContext,
  // autonomous timer, borrowed sample or use of the combat random stream.
  let knockVoice=null;
  const knockBuffers=new Map();
  function quietKnocks() {
    if(knockVoice)SFX._dispose(knockVoice,true);
    knockVoice=null;
  }
  function soundPolicy() {
    const g=liveGame;
    if(!g||g.over||!SFX.on||SFX.background||document.hidden||!SFX.ctx||
       SFX.ctx.state==='closed'||SFX.masterVolume<=0||SFX.ambienceVolume<=0)return '已静音';
    if(g.waveTransition?.t>0||g.state==='build'&&g.prepTimer<2||
        g.state==='wave'&&g.waveTime<.75||g.bed.hp<g.bed.maxHp*.45||
        g.doors.some(d=>d.broken||d.hp<=d.maxHp*.3)||
        g.enemies.some(e=>!e.dead&&(e.boss||e.raiseCast||e.parasiteWindup>0)))return '战斗优先';
    const t=SFX.ctx.currentTime;
    for(const [name,when] of SFX.gates){
      if(t-when<.65&&(name.startsWith('alert:')||name==='boom'||name==='ui:wave'))return '战斗优先';
    }
    for(const voice of SFX.voices){
      if(voice!==knockVoice&&voice.bus==='ambience'&&voice.end>t)return '环境音优先';
    }
    return '';
  }
  function soundBuffer(notes){
    const id=notes.join('');
    if(knockBuffers.has(id))return knockBuffers.get(id);
    const rate=22050,length=Math.ceil(rate*.86);
    const buffer=SFX.ctx.createBuffer(2,length,rate),l=buffer.getChannelData(0),r=buffer.getChannelData(1);
    const pan=[.29,.5,.71][notes[0]];
    let seed=307;
    // A wooden knock, then the brass rim ringing quietly. The three pitches
    // always have a textual and a shape equivalent, including on silent devices.
    for(let beat=0;beat<3;beat++){
      const offset=Math.floor(beat*.25*rate),w=2*Math.PI*[289,385,514][notes[beat]];
      for(let i=0;i<rate*.31;i++){
        const t=i/rate,env=Math.min(t/.004,1)*Math.exp(-19*t)*Math.min(1,(.31-t)/.015);
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const tap=(seed/2147483648-1)*.27*Math.exp(-86*t);
        const value=.155*env*(Math.sin(w*t)+.24*Math.sin(2.04*w*t)+tap);
        l[offset+i]+=value*(1-pan);r[offset+i]+=value*pan;
      }
    }
    knockBuffers.set(id,buffer);return buffer;
  }
  function playKnocks(notes) {
    if(roomMode!=='knocks'||!notes.length||soundPolicy())return;
    const ctx=SFX.ctx;
    if(knockVoice&&SFX.voices.has(knockVoice)&&ctx.currentTime-knockVoice.start<.15)return;
    quietKnocks();
    try {
      const audio=soundBuffer(notes);
      const slot=SFX._reserve('ambience',audio.duration);if(!slot)return;
      const source=ctx.createBufferSource();source.buffer=audio;source.connect(slot.output);
      knockVoice=SFX._track(slot,source,[source]);
    } catch (_) { quietKnocks(); } // sound is never mandatory for play
  }
  function tickKnockVoice(){
    if(knockVoice && (!SFX.voices.has(knockVoice)||soundPolicy()))quietKnocks();
  }
  const laneName=n=>['上路','中路','下路'][n];
  function bindKnocks() {
    const active=()=>liveReady()&&roomMode==='knocks'&&!recalled;
    byId('knockPin').onclick=()=>{if(liveReady()){setRoomMode('knocks');focusKnockPage();}};
    byId('knockBeam').oninput=event=>{
      if(!active()||!ThreeKnocks.aim(event.currentTarget.valueAsNumber))return;
      const v=ThreeKnocks.view();
      aimLight(v);
      text(byId('rainInspection'),v.focus?'光斑落在'+v.focus+'。':'慢慢转动灯柄，找有声纹的物件。');
    };
    byId('knockListen').onclick=()=>{
      if(!active())return;
      const v=ThreeKnocks.view();
      if(v.stage!==1)return;
      playKnocks(v.notes);pulseNotes();
      text(byId('rainInspection'),(soundPolicy()||'灯罩里的三声')+' · '+v.pattern);
    };
    byId('knockShine').onclick=()=>{
      if(!active())return;
      const result=ThreeKnocks.shine();if(!result)return;
      if(result.ok){hintOn=false;selectedProp='';}
      renderKnocks(result.message);
      if(result.ok)focusKnockPage();
    };
    byId('knockHint').onclick=()=>{
      if(!active())return;
      hintOn=!hintOn;renderKnocks(hintOn?'金色的虚线里，有一丝光。':'');
      if(hintOn)live.querySelector('[data-hint=true][data-rain-prop]')?.focus({preventScroll:true});
    };
    for(const b of live.querySelectorAll('[data-knock-place]'))b.onclick=()=>{
      if(!active()||!ThreeKnocks.choose(b.dataset.knockPlace))return;
      renderKnocks('纸萤安顿好了。这一页已经收入发现册。');focusKnockPage();
      playKnocks(b.dataset.knockPlace==='window'?[0,1,2]:[1,2,1]);
    };
    byId('knockRefold').onclick=()=>{
      if(active()&&ThreeKnocks.refold()){quietKnocks();setRoomMode('knocks');focusKnockPage();}
    };
    byId('knockReplay').onclick=()=>{
      if(active()&&ThreeKnocks.replay()){quietKnocks();setRoomMode('knocks');focusKnockPage();}
    };
    byId('knockContinue').onclick=()=>{
      if(liveReady()&&recalled){setRoomMode('knocks');focusKnockPage();}
    };
  }
  function pulseNotes(){
    const notes=byId('knockNotes');
    notes.dataset.beat=notes.dataset.beat==='a'?'b':'a';
  }
  function focusKnockPage(){
    byId('knockPanel').scrollTop=0;
    byId('knockTitle').focus({preventScroll:true});
  }
  function inspectKnocks(key) {
    if(recalled)return;
    const was=ThreeKnocks.view().stage;
    const result=ThreeKnocks.inspect(key);if(!result)return;
    selectedProp=key;if(result.ok)hintOn=false;
    renderKnocks(result.message);
    if(!result.ok)return;
    if(was===0){
      const v=ThreeKnocks.view();
      playKnocks(v.notes);pulseNotes();
      const quiet=soundPolicy();
      if(quiet)text(byId('rainInspection'),quiet+' · 三声的高低：'+v.pattern);
      byId('knockBeam').focus({preventScroll:true});
    } else if(was===2)focusKnockPage();
  }
  function aimLight(v) {
    const meter=byId('knockBeam');
    meter.value=v.aim;
    const label=v.focus?'照向'+v.focus:'空处';
    meter.setAttribute('aria-valuetext',label);text(byId('knockAim'),label);
    const x=v.aim*9;
    const y=v.aim<=24?186:v.aim<59?186-(v.aim-24)*52/35:134+Math.min(26,v.aim-59)*148/26;
    const dx=x-535,dy=y-370,scale=56/Math.hypot(dx,dy);
    byId('knockRay').setAttribute('d','M535 370L'+(x+dy*scale)+' '+(y-dx*scale)+' '+(x-dy*scale)+' '+(y+dx*scale)+'Z');
    byId('knockPool').setAttribute('transform','translate('+x+' '+y+')');
    live.dataset.aimed=String(!!v.on);
  }
  function placeFirefly(v){
    const shown=v.stage>=2 && (roomMode==='knocks'||roomMode==='prints'&&v.ending);
    live.dataset.firefly=shown?v.ending||'letter':'';
    if(!shown)return;
    const spot=v.ending==='cat'?[383,257,.72]:v.ending==='window'?[286,121,.83]:
      v.stage===3?[372,235,1.46]:[[224,154,1],[538,60,1],[755,286,1]][v.heard.lane];
    byId('knockFirefly').setAttribute('transform','translate('+spot[0]+' '+spot[1]+') scale('+spot[2]+')');
  }
  function updateKnockWeather(){
    if(roomMode!=='knocks')return;
    const now=ThreeKnocks.current();if(!now)return;
    const wind=now.hp===0?'open':now.hp<=55?'worn':'held';
    if(live.dataset.wind!==wind)live.dataset.wind=wind;
    const lane=String(now.lane);
    if(live.dataset.lane!==lane)live.dataset.lane=lane;
    text(byId('knockWeather'),(now.phase==='wave'?'交战':'备战')+' '+now.wave+' · '+laneName(now.lane)+(now.hp===0?'破门':' '+now.hp+'%'));
    const step=live.dataset.knockStep;
    if(step==='1')text(byId('knockSound'),soundPolicy()?'看声纹':'再听');
    if(step==='4'&&!recalled){
      const cat=live.dataset.firefly==='cat';
      const later=Number(live.dataset.knockWave)!==now.wave||live.dataset.knockPhase!==now.phase;
      text(byId('knockTail'),wind==='open'?(cat?'风钻进来。纸猫弯下耳朵，把它护在身边。':'门外的风更大了，窗外那点光没有灭。'):
        later?(cat?'换班了。桌角留下了一小圈暖光。':'防线换了班，远处的灯也亮起来了。'):
        '回到宿舍角落，还能看见它。');
      if(live.dataset.nextBeat!==String(later))live.dataset.nextBeat=String(later);
    }
  }
  function renderKnocks(message='') {
    const v=ThreeKnocks.view(recalled);if(!v)return;
    const step=v.stage,listen=step===1;
    live.dataset.knockStep=String(step);
    live.dataset.knockWave=String(v.seen?.wave||0);
    live.dataset.knockPhase=v.seen?.phase||'';
    live.dataset.nextBeat='false';
    text(byId('knockChapter'),v.reading?'发现册 · 回看':['第一响','第二响','第三响','回信','收灯'][step]);
    text(byId('knockTitle'),v.title);text(byId('knockClue'),v.clue);
    text(byId('rainInspection'),message||['灯罩下面，像有什么东西想出来。','灯柄可以左右滑。也能直接点房里的物件。','薄翅上有封没展开的信。','这回，该你回信了。','纸萤还在。'][step]);
    byId('knockControls').hidden=!listen;
    byId('knockShine').hidden=!listen;
    byId('knockChoices').hidden=step!==3;
    byId('knockReplay').hidden=byId('knockRefold').hidden=step!==4||v.reading;
    byId('knockContinue').hidden=!v.reading;
    const hint=byId('knockHint');
    hint.hidden=step>2;hint.setAttribute('aria-pressed',String(hintOn));
    text(hint,hintOn?'收起提示':'标出线索');
    for(const b of live.querySelectorAll('[data-rain-prop]')){
      const key=b.dataset.rainProp,mark=listen&&v.marks.find(m=>m.prop===key);
      b.hidden=step>=3||(listen&&!mark);
      b.dataset.hint=String(hintOn&&v.target===key);
      b.dataset.selected=String(!listen&&selectedProp===key);
      text(b.firstElementChild,mark?mark.name+' '+mark.mark:b.dataset.name);
      b.setAttribute('aria-label',mark?mark.name+' '+mark.line:b.dataset.name);
    }
    if(listen){
      text(byId('knockPitch'),v.pattern);
      [...byId('knockBars').children].forEach((bar,i)=>{bar.style.height=(8+v.notes[i]*9)+'px';});
      aimLight(v);
    }
    placeFirefly(v);
    text(byId('knockTail'),v.reading?'这是一张旧折页。回看不会改动正在进行的故事。':
      step===1?'第 '+v.heard.wave+' 波 · '+laneName(v.heard.lane)+'的轻响。声纹已记下，不会随战斗改变。':
      step===2?'防线的变化会在纸上留下痕迹。':step===3?'你选的地方，会在这一夜留下一点光。':'不需要打开声音，也能读懂这三声。');
    updateKnockWeather();
  }
  function renderKnockAlbum(){
    const host=byId('watchKnockAlbum');if(!host||host.hidden)return;
    const v=ThreeKnocks.view();if(!v)return;
    const signature=String(previousPause)+v.cards.map(c=>Number(!!c.title)).join('');
    if(host.dataset.signature===signature)return;
    host.dataset.signature=signature;
    const cards=node('div','ledger-cards');
    v.cards.forEach((card,i)=>{
      const b=node('button','');b.type='button';b.disabled=!card.title;b.dataset.knockCard=card.id;
      b.append(node('small','','0'+(i+1)),node('b','',card.title||'没有回信'));
      if(card.title)b.onclick=()=>showLive('knocks',card.id);
      cards.appendChild(b);
    });
    host.replaceChildren(node('h3','','三次轻响 · '+v.count+'/2'),cards);
    if(v.count)host.append(node('p','watch-muted','点回信看纸萤。进入宿舍后'+(previousPause?'仍保持暂停。':'战斗继续。')));
  }
  function liveReady() {
    if (!liveGame) return false;
    if (liveGame!==game() || liveGame.over || liveGame.experience!=='story' || blocked()) { api.close(); return false; }
    return true;
  }
  function preview() {
    const g = liveGame;
    const lens = byId('rainLens');
    // Copy the rendered arena only. Calling render() again here would consume
    // presentation state and fade effects twice as fast.
    lens.getContext('2d').drawImage(byId('game'),0,ARENA_TOP,W,ARENA_BOT-ARENA_TOP,0,0,lens.width,lens.height);
    const hp = Math.min(100,Math.ceil(100*g.bed.hp/g.bed.maxHp));
    const lost = g.doors.filter(d=>d.broken).length;
    const preparing = g.state==='build';
    const wave = preparing && !g.resumeWave ? g.wave+1 : g.wave;
    const clock = Math.max(0,Math.ceil(g.prepTimer));
    text(byId('rainState'),(paused ? '暂停' : preparing ? '备战' : '交战')+' · '+wave+' 波');
    text(byId('rainHealth'),'床 '+hp+'%');
    text(byId('rainAlert'),lost ? lost+' 路破门' : hp<50 ? '床铺告急' : preparing ? clock+' 秒' : '实时');
    text(byId('rainPause'),paused?'继续':'暂停');
    byId('rainPause').setAttribute('aria-pressed',String(paused));
    byId('rainReturn').dataset.danger=String(hp<50 || lost>0);
    updateKnockWeather();
  }
  function showLive(mode='prints', recall='') {
    if (!open || !pauseGame || pauseGame.experience!=='story' || !RainPrints.view() || pauseGame!==game() || pauseGame.over || blocked()) return;
    initLive();
    liveGame = pauseGame; pauseGame = null; open=false;
    root.hidden=true; live.hidden=false; previewClock=0;
    if (typeof paused !== 'undefined') paused=previousPause;
    setRoomMode(mode,recall); preview(); byId('rainReturn').focus({preventScroll:true});
  }
  function tickLive(dt) {
    if (liveGame!==game() || liveGame.over) { api.close(); return; }
    if(knockVoice)tickKnockVoice();
    previewClock+=Math.max(0,Number(dt)||0);
    if (previewClock < (Graphics.level==='low' ? .2 : .1)) return;
    previewClock=0;
    if (liveReady()) preview();
  }
  function sealIcon(key) {
    const path=key==='keel' ? 'M3 16l7 9h14l5-9-13 4zM10 25l6-5 8 5M6 29q4-2 9 0t10 0M16 20V4l8 5-8 3' :
      key==='sail' ? 'M16 28V3L5 22l11 1M20 10l8 13-8-1zM4 28h24' :
      'M11 10V6q5-7 10 0v4M9 11h14l2 15H7zM7 27h18M13 23l3-8 3 8M2 10l3 2m22 0 3-2';
    return '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  }

  // A self-contained illustration, sized to the same 900 × 600 plane as the
  // five native hit targets. No bitmaps, network dependencies, or gameplay RNG.
  function roomIllustration() {
    const repeat = (n,draw) => Array.from({length:n},(_,i)=>draw(i)).join('');
    return `<svg class="rain-art" aria-hidden="true" viewBox="0 0 900 600" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="rp-wall" x2=".95" y2=".65"><stop stop-color="#15333b"/><stop offset=".54" stop-color="#294448"/><stop offset="1" stop-color="#101e29"/></linearGradient>
        <linearGradient id="rp-sky" x2="0" y2="1"><stop stop-color="#18304a"/><stop offset=".53" stop-color="#3e7893"/><stop offset="1" stop-color="#9ebcb3"/></linearGradient>
        <linearGradient id="rp-pane" x2=".8" y2=".9"><stop stop-color="#b6ddd8" stop-opacity=".28"/><stop offset=".32" stop-color="#6aabab" stop-opacity=".02"/><stop offset=".81" stop-color="#22505e" stop-opacity=".16"/><stop offset="1" stop-color="#f2a047" stop-opacity=".45"/></linearGradient>
        <linearGradient id="rp-metal" x2=".85" y2=".2"><stop stop-color="#473726"/><stop offset=".2" stop-color="#a77b45"/><stop offset=".44" stop-color="#ffdb8a"/><stop offset=".7" stop-color="#906438"/><stop offset="1" stop-color="#4b3d31"/></linearGradient>
        <linearGradient id="rp-wood" x2="0" y2="1"><stop stop-color="#6b4c39"/><stop offset=".23" stop-color="#564134"/><stop offset="1" stop-color="#31292a"/></linearGradient>
        <linearGradient id="rp-fold" x2=".7" y2="1"><stop stop-color="#fff1c5"/><stop offset=".55" stop-color="#ebcca0"/><stop offset="1" stop-color="#a48561"/></linearGradient>
        <linearGradient id="rp-curtain" x2="1" y2=".1"><stop stop-color="#0a1f2a"/><stop offset=".35" stop-color="#29505a"/><stop offset=".58" stop-color="#0b2635"/><stop offset="1" stop-color="#375f65"/></linearGradient>
        <radialGradient id="rp-glow"><stop stop-color="#ffe697"/><stop offset=".29" stop-color="#ffc24e" stop-opacity=".63"/><stop offset=".65" stop-color="#e99035" stop-opacity=".25"/><stop offset="1" stop-color="#de8122" stop-opacity="0"/></radialGradient>
        <radialGradient id="rp-moon"><stop stop-color="#d6ffef" stop-opacity=".87"/><stop offset="1" stop-color="#bedeca" stop-opacity="0"/></radialGradient>
        <radialGradient id="rp-vignette"><stop offset=".56" stop-color="#051620" stop-opacity="0"/><stop offset="1" stop-color="#03131d" stop-opacity=".73"/></radialGradient>
        <clipPath id="rp-view"><path d="M53 45H381V346H53z"/></clipPath>
        <pattern id="rp-stripe" width="32" height="52" patternUnits="userSpaceOnUse">
          <path d="M16 0v52M0 26l16-13 16 13-16 13z" stroke="#a4c3ab" fill="none" opacity=".095"/>
          <circle cx="16" cy="26" r="2.4" fill="#a4c3ab" opacity=".1"/>
        </pattern>
        <pattern id="rp-rain" width="95" height="131" patternUnits="userSpaceOnUse">
          <path d="M9 16l-3 21m34-28-4 32m51-16-1 8m-30 7-4 22M22 53l-5 34m61-8-4 32m-30-15-2 21m-23 1-1 6" stroke="#d4efe8" stroke-linecap="round" stroke-width="1.3" opacity=".38"/>
          <path d="M8 38q3-3-1-6-4 6 1 6m46 25q3-3-1-6-4 6 1 6m19 49q3-3-1-6-4 6 1 6" fill="#d4efe8" opacity=".53"/>
        </pattern>
      </defs>
      <path fill="url(#rp-wall)" d="M0 0h900v600H0z"/>
      <path fill="url(#rp-stripe)" d="M0 0h900v388H0z"/>
      <path fill="#11262e" d="M0 348h900v252H0z"/>
      <path d="M0 350H900M0 362H900M0 514H900" stroke="#6d7562" stroke-width="3"/>
      <path d="${repeat(30,i=>'M'+(i*32)+' 365v149')}" stroke="#57706a" stroke-width="2" opacity=".5"/>
      <path d="M0 10H900M0 16H900" stroke="#789282" stroke-width="2"/>
      <path fill="#211f25" d="M0 523H900v77H0z"/>
      <path d="M30 45H400v319H30z" fill="#0a202c" stroke="#0c1d24" stroke-width="18"/>
      <path d="M39 31H395v329H39z" fill="#4b4839" stroke="#937954" stroke-width="4"/>
      <g clip-path="url(#rp-view)">
        <path d="M45 36h340v322H45z" fill="url(#rp-sky)"/>
        <circle cx="279" cy="120" r="98" fill="url(#rp-moon)"/><circle cx="279" cy="120" r="33" fill="#c3e6d9"/>
        <path d="M0 116q66-26 137-8t87 7q49-13 139 17Q297 132 262 129t-79-4Q130 120 0 143M227 79q42-8 93-2t77-3l-11 11-55 5-57-5Z" fill="#87adba" opacity=".54"/>
        <path d="M0 241l64-27 64 34 55-33 37 17 56-21 49 15 75-48v186H0z" fill="#3c647a"/>
        ${repeat(9,i=>{
          const y = 241-(i*19%63), x = 28+i*43;
          return '<g transform="translate('+x+' '+y+')"><path fill="#1e4053" d="M0 0h43v166H0zM-3 0l24-15 25 15"/>'+
            '<path fill="#132e46" d="M6 0v-16h6V0M1 3h42v4H1z"/>'+
            repeat(8,j=>'<rect x="'+(8+j%2*16)+'" y="'+(16+Math.floor(j/2)*18)+'" width="8" height="10" rx="1" fill="'+((i*19+j*17)%13<4?'#edc684':'#365368')+'"/>')+'</g>';
        })}
        <path d="M24 103q101 73 177 72t196-37M26 119q145 94 252 66t118-28" fill="none" stroke="#163449" stroke-width="2"/>
        <path d="M97 340v-78l31-3v-26l8-5 6 6v24l42-7 45 14v92H93M235 331v-51l91-41 69 21v90Z" fill="#122c39"/>
        <path d="M93 263l91-14 48 16m2 16 92-42 71 21" fill="none" stroke="#89abb0" stroke-width="3"/>
        <path d="M20 31h379v330H20z" fill="url(#rp-pane)"/>
        <path d="M79 42h28L61 276H36zM227 45h16l-63 301h-19zM126 45h7L70 346h-8z" fill="#bde3e5" opacity=".08"/>
        <rect class="rain-drops" x="42" y="-91" width="349" height="455" fill="url(#rp-rain)"/>
        <path d="M46 199h367M206 38v320" stroke="#112a34" stroke-width="15"/>
        <path d="M46 195h367M203 38v320" stroke="#678682" stroke-width="3"/>
        <path d="M206 205h12v9h-12z" fill="url(#rp-metal)"/>
        <g class="rain-boat" transform="translate(149 145)">
          <circle r="78" fill="url(#rp-glow)"/><path d="M-51-11l98 1-26 29h-43Z" fill="#f5c980"/>
          <path d="M-51-11l54 12-25 18zM44-10 3 1l18 18z" fill="#b47a49"/>
          <path d="M0-4v-55l-33 53zM5-41v36h24z" fill="#fff0ba"/>
          <circle cx="2" cy="-59" r="5" fill="#fffacb"/><path d="M-45 24h87m-55 6h45m-71 4h19" stroke="#f8ca7d" stroke-width="2"/>
        </g>
      </g>
      <path d="M53 45H381V346H53z" fill="none" stroke="#122a33" stroke-width="8"/>
      <path d="M55 43h329v301M38 357h361" fill="none" stroke="#b49a61" stroke-width="3"/>
      <path d="M20 349h391v19H20z" fill="#283e40" stroke="#5f7260" stroke-width="4"/>
      <path d="M0 0h124c-8 65-11 119-66 192 13 58 26 125 4 201L0 423z" fill="url(#rp-curtain)"/>
      <path d="M27 3c26 100 9 144 8 193q21 125-2 204M79 0Q81 134 45 193q24 119 6 202M111 0q-8 107-56 193" stroke="#5a807c" stroke-width="3" opacity=".65" fill="none"/>
      <path d="M0 185l60 5 2 13-62-1z" fill="url(#rp-metal)"/>
      <path d="M348 16q-4 128 54 179-17 52-13 155h26V16Z" fill="url(#rp-curtain)"/>
      <path d="M392 190l23-6v13l-23 4z" fill="url(#rp-metal)"/>
      <g transform="translate(640 31)">
        <path d="M0 0h244v500H0z" fill="#081c25" stroke="#676552" stroke-width="9"/>
        <path d="M16 16h211v477H16z" fill="#373d37" stroke="#ad8657" stroke-width="3"/>
        <path d="M27 29h189v453H27z" fill="#26373a" stroke="#1a242b" stroke-width="11"/>
        <path d="M40 61h162v126H40zM40 212h162v239H40z" fill="#17313a" stroke="#716951" stroke-width="3"/>
        <path d="M51 72h140v104H51zM51 223h140v217H51z" fill="none" stroke="#0a202a" stroke-width="5"/>
        <path d="M28 481h188M214 28v456" stroke="#f0bd6b" stroke-width="2" opacity=".7"/>
        ${repeat(3,i=>'<g transform="translate(16 '+(80+i*159)+')"><rect width="27" height="29" rx="3" fill="url(#rp-metal)"/><circle cx="20" cy="14" r="3" fill="#382c26"/></g>')}
        <g fill="url(#rp-metal)" stroke="#402b23" stroke-width="2"><rect x="152" y="205" width="34" height="73" rx="16"/><circle cx="169" cy="223" r="11"/><rect x="117" y="217" width="57" height="12" rx="6"/></g>
        <path d="M166 251a5 5 0 1 1 6 0l2 9h-10Z" fill="#080f18"/>
        <g transform="rotate(5 114 120)"><path fill="#c9af83" d="M80 96h66v55l-9 9H80Z"/><path d="M87 107h45m-45 7h27m-27 7h51m-51 7h39" stroke="#846c54" stroke-width="2"/></g>
        <path d="M82 375l46-4m-44 15 35-3m-29 15 43-4m-61-35 9 45m53-51 8 51" stroke="#c8d0b3" stroke-width="3" stroke-linecap="round" fill="none" opacity=".82"/>
        <path d="M19 495h203l39 69H-15Z" fill="#ffd178" opacity=".11"/>
      </g>
      <path d="M400 10q58 96 130 47t117-12" stroke="#172127" fill="none" stroke-width="5"/>
      ${repeat(4,i=>'<path d="M'+(419+i*18)+' '+(35+i*9)+'q6 6 2 18l7 4-8 12-8-10 6-6z" fill="#bfa572"/>')}
      <g transform="translate(534 134)">
        <circle cx="6" cy="9" r="77" fill="#0a1d25" opacity=".7"/>
        <circle r="74" fill="url(#rp-metal)" stroke="#0d2129" stroke-width="5"/>
        <circle r="62" fill="#162e36" stroke="#69543c" stroke-width="4"/>
        <circle r="53" fill="#223e43" stroke="#b19b64"/>
        ${repeat(36,i=>'<path d="M0-59v'+(i%3?4:9)+'" transform="rotate('+(i*10)+')" stroke="#d0b27e" stroke-width="2"/>')}
        <path d="M0-43l6 9-6 6-6-6zM0 43l6-9-6-6-6 6z" fill="#d5bd85"/>
        <rect x="-49" y="-18" width="98" height="38" rx="5" stroke="#93754b" stroke-width="2" fill="#111e23"/>
        <text id="rainDial" y="10" text-anchor="middle" font-family="monospace" font-weight="bold" font-size="27" fill="#f1cd83">03:07</text>
      </g>
      <ellipse cx="548" cy="357" rx="287" ry="259" fill="url(#rp-glow)" opacity=".66"/>
      <path d="M0 374h616l95 143v83H0z" fill="url(#rp-wood)" stroke="#150f15" stroke-width="7"/>
      <path d="M0 382h617l87 128H0z" fill="#81593b"/>
      <path d="M0 389h619M0 422h648M0 460h671M0 501h698" stroke="#472d21" stroke-width="3" fill="none"/>
      ${repeat(22,i=>'<path d="M'+(i*71%476)+' '+(388+i*27%117)+'q36 5 82 0t81 0" stroke="#c39357" fill="none" stroke-width="1.5" opacity=".4"/>')}
      <path d="M0 511h706v21H0Z" fill="#47352e" stroke="#ac784c" stroke-width="4"/>
      <path d="M0 535h694v65H0z" fill="#281f22"/>
      <path d="M30 547h272v43H30zM329 547h336v43H329Z" fill="#45352c" stroke="#8b613e" stroke-width="2"/>
      <path d="M131 561h68l-8 15h-51zM462 561h68l-8 15h-51z" fill="url(#rp-metal)"/>
      <ellipse cx="343" cy="451" rx="232" ry="68" fill="#211f22" opacity=".59"/>
      <g transform="rotate(-6 146 407)">
        <path d="M17 379h183l48 31v24H19z" fill="#1b3536" stroke="#1b2325" stroke-width="4"/>
        <path d="M39 411h202v16H39z" fill="#bfad86"/><path d="M26 408h219m-209 10h190M19 430h229" stroke="#856c4b" stroke-width="3"/>
        <path d="M38 347h139l36 31v23H34z" fill="#7a4433" stroke="#392a29" stroke-width="4"/>
        <path d="M50 376h156v18H50Z" fill="#b69d6e"/><path d="M47 381h140m-138 6h136" stroke="#816343" stroke-width="2"/>
      </g>
      <g transform="rotate(6 321 443)">
        <path d="M211 411l194-14 40 73-210 9Z" fill="#775639"/>
        <path d="M211 406l194-14 40 73-210 9Z" fill="url(#rp-fold)"/>
        <path d="M225 414l171-13 36 56-191 8Z" fill="none" stroke="#96794e" stroke-width="2" stroke-dasharray="4 5"/>
      </g>
      <ellipse cx="318" cy="427" rx="84" ry="17" fill="#5d4731" opacity=".4"/>
      <g stroke="#6e5236" stroke-linejoin="round" stroke-width="2">
        <path d="M268 409l-50-24-12-48 21 35 58 12z" fill="#c99052"/>
        <path d="M264 424l21-77 56-14 35 91z" fill="url(#rp-fold)"/>
        <path d="M285 347l22 77 34-91 6 91h-83z" fill="#b57844"/>
        <path d="M246 291l43 28 27-12 24 9 42-34-10 77-54 30-56-27Z" fill="#f1d29e"/>
        <path d="M246 291l16 71 30-27-3-16ZM382 282l-10 77-37-22 5-21Z" fill="#bf7e49"/>
        <path d="M292 335l26 54 17-52-19-30z" fill="#ffebc3"/>
        <path d="M286 345l9 3-7 5zM344 346l8-4-1 8zM311 362l12-1-6 7z" fill="#352d2c"/>
      </g>
      <path d="M126 481l130 10-1 7-132-9-12-5z" fill="#dba65c" stroke="#553d27" stroke-width="2"/>
      <path d="M117 482l-10 2 10 3zM220 489l-1 7 6 1 2-8z" fill="#302924"/>
      <ellipse cx="546" cy="445" rx="184" ry="73" fill="url(#rp-glow)" opacity=".77"/>
      <ellipse cx="533" cy="442" rx="85" ry="17" fill="#362724" opacity=".8"/>
      <g stroke="#3b3127" stroke-width="4" stroke-linejoin="round">
        <path d="M498 326c-18-60 3-100 38-100s57 45 39 99" stroke="url(#rp-metal)" stroke-width="8" fill="none"/>
        <path d="M481 415l11-98h90l10 98z" fill="#efac43"/>
        <path d="M509 318h53l8 92h-70Z" fill="#ffe694" stroke="#d98f34"/>
        <path d="M490 321h92l-24-46h-44zM507 263h58v16h-58zM481 306h110v14H481Z" fill="url(#rp-metal)"/>
        <path d="M510 397c-2-20 16-22 21-48 20 19 29 36 18 50z" fill="#fff9d7" stroke="#ffe59a"/>
        <path d="M482 414l13-93m95 93-14-93m-68-1-8 91m59-90 9 93" stroke="#513924" fill="none" stroke-width="7"/>
        <path d="M479 407h115v13l9 10v13H469v-13l10-10z" fill="url(#rp-metal)"/>
        <path d="M480 420h113m-123 12h130" stroke="#74512c"/>
      </g>
      <circle cx="535" cy="370" r="136" fill="url(#rp-glow)" opacity=".62"/>
      <!-- On the copy the ink moves, not the dorm clock. -->
      <g class="ledger-art ledger-warm">
        <ellipse cx="474" cy="305" rx="414" ry="326" fill="url(#rp-glow)" opacity=".29"/>
        <path d="M590 310L681 143 761 190 576 354Z" fill="#ffdf8c" opacity=".065"/>
        <g fill="#ffe490"><path d="M648 233l4 10 8 3-8 3-4 9-2-9-9-3 9-3Z"/><circle cx="609" cy="273" r="3"/><circle cx="668" cy="217" r="3"/></g>
      </g>
      <g class="ledger-art ledger-cool">
        <ellipse cx="198" cy="153" rx="411" ry="330" fill="url(#rp-moon)" opacity=".24"/>
        <path d="M9 10H891V590H9Z" fill="#1c659a" opacity=".11"/>
        <path d="M444 227Q469 261 445 264Q421 261 444 227M469 189Q486 210 469 213Q452 210 469 189" fill="#b7e6e2" stroke="#70b1c1" stroke-width="2"/>
        <path d="M440 241q-8 13 1 17M465 199q-3 6 1 9" stroke="#fffce3" stroke-width="3" fill="none"/>
      </g>
      <g class="ledger-art ledger-cap" stroke-linejoin="round">
        <ellipse cx="315" cy="299" rx="129" ry="120" fill="url(#rp-glow)" opacity=".7"/>
        <g transform="rotate(-6 316 304)" stroke="#64432d" stroke-width="2.5">
          <path d="M256 307l59-66 62 66Z" fill="url(#rp-fold)"/>
          <path d="M314 241l-12 60-33-2zm3 1 12 58 35-1Z" fill="#d79d4e"/>
          <path d="M252 294h128l-12 25H266Z" fill="#f7d588"/>
          <path d="M256 299h121m-111 15h103" stroke="#ba7037" stroke-width="2"/>
          <path d="M316 284l6 13 14 2-11 10 3 14-12-8-12 8 3-14-11-10 14-2Z" fill="#efb74f"/>
          <circle cx="316" cy="304" r="6" fill="#fff6af" stroke="#9d5f35"/>
        </g>
      </g>
      <g class="ledger-art ledger-lantern">
        <ellipse cx="294" cy="242" rx="144" ry="163" fill="url(#rp-glow)"/>
        <path d="M286 201v18m-20 9 20-12 22 12" stroke="#4b3628" stroke-width="3" fill="none"/>
        <g transform="translate(286 246)" stroke="#774d34" stroke-width="2" stroke-linejoin="round">
          <path d="M-26-21H26L34 7 20 32h-40L-34 7Z" fill="#ffce68"/>
          <path d="M-10-21h20L17 7 9 32H-9L-17 7Z" fill="#fff5aa"/>
          <path d="M-27-23H27v8H-27zM-20 30h40v8h-40Z" fill="url(#rp-metal)"/>
          <path d="M0 38v12m0-7L-6 61H6L0 43" fill="#e9603c"/>
        </g>
        <path d="M128 270h30v30h-30zM136 215h14v16h-14z" fill="#ffe17b"/>
        <path d="M143 268v35m-17-18h34" stroke="#543e27" stroke-width="3"/>
      </g>
      <g class="ledger-art ledger-coat" stroke-linejoin="round" stroke="#233c50" stroke-width="2">
        <path d="M285 361l-47 56 28-1 14 13 44-19 33 17 34-9 21 1-52-67-35 44Z" fill="#5e9eae"/>
        <path d="M275 371l-13 45 22-12 25-8 31 6 43 9-21-45-30 19Z" fill="#c2e4d6"/>
        <path d="M247 361l-20-92 60 25 38-3 68-29-8 91-29 29-30 14-53-13Z
          M254 289l10 71 55 29 53-31 5-74-35 33-24-11-28 13Z" fill="#75b6bb" fill-rule="evenodd"/>
        <path d="M228 271l32 43-5-24 35 30-7-22Zm163-6-18 43 4-24-36 32 5-26Z" fill="#caeee6"/>
        <path d="M317 393l-18-8-12 17 29-4 22 9 7-17-18 1Z" fill="#f3c578"/>
        <path d="M210 333q-21-14-4-37 24 31 4 37Z" fill="#bbf2e9" stroke="#65989f"/>
        <path d="M205 310q-6 9 0 15" stroke="#fff" stroke-width="3" fill="none"/>
      </g>
      <g class="ledger-art ledger-moon">
        <circle cx="277" cy="123" r="94" fill="url(#rp-moon)"/>
        <path d="M255 325q50-28 33-73t-22-61q-8-27 10-51" fill="none" stroke="#d0fffa" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>
        <path d="M270 277l33-33 26 10-35 37Z" stroke="#447487" stroke-width="3" fill="#7cb8cf"/>
        <path d="M271 276l35-9 22-13M306 267l-11 22" stroke="#b7e1e5" stroke-width="2" fill="none"/>
        <path d="M278 74c-9 18-33 42-29 60 7 37 54 31 57 1 2-22-21-40-28-61Z" fill="#579bb2" stroke="#e1fff4" stroke-width="4"/>
        <path d="M278 93c1 28-21 50-9 59-25-9-13-31 9-59" fill="#b9f8f3"/>
        <path d="M333 121l5 16 16 5-16 5-5 16-4-16-16-5 16-5zM244 209l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" fill="#fff6ce"/>
      </g>
      <!-- A movable cone of light; the beam, art and touch targets share
           the room's viewBox rather than separate viewport coordinates. -->
      <g id="knockNight">
        <path d="M0 0H900V600H0z" fill="#061831" opacity=".54"/>
        <circle cx="535" cy="368" r="114" fill="url(#rp-glow)" opacity=".57"/>
        <g id="knockRings" fill="none" stroke="#efdb93" stroke-linecap="round" stroke-width="3">
          <path d="M482 336q-16 19-5 37m-12-51q-24 21-10 51m-7-69q-40 35-14 78"/>
          <path d="M592 341q13 22 0 33m16-43q15 22 1 46m16-63q20 30 4 69"/>
        </g>
        <g id="knockGlance">
          <path id="knockRay" fill="#ffda78" opacity=".22"/>
          <g id="knockPool"><circle r="117" fill="url(#rp-glow)"/>
            <circle r="56" stroke="#fff4bf" stroke-width="2" stroke-dasharray="5 9" fill="#ffe6a1" fill-opacity=".09"/>
            <path d="M-6-50H6M-6 50H6M50-6V6M-50-6V6" stroke="#fff1b8" stroke-width="3"/>
          </g>
        </g>
      </g>
      <g id="knockSignal" stroke="#997e54" stroke-width="2">
        <rect x="700" y="265" width="28" height="88" rx="9" fill="#172c2e"/>
        <circle cx="714" cy="283" r="7"/><circle cx="714" cy="309" r="7"/><circle cx="714" cy="335" r="7"/>
      </g>
      <g id="knockDraft" fill="none" stroke="#a3d7dc" stroke-linecap="round">
        <path d="M883 305q-28 90-123 76t-126 0q-36 7-48-9" stroke-width="3.2" opacity=".66"/>
        <path d="M880 342q-37 66-129 55t-109 6q-41 7-42-4m276-19q-44 55-119 33" stroke-width="2" opacity=".45"/>
        <path d="M812 378l9-15M764 432l-8 13M707 372l-11 14m-54-7-12 18m35-41-9 12m-38 13-9 15" stroke-width="4"/>
      </g>
      <g id="knockCity">
        <path d="M123 269h15v22h-15zM228 238h13v15h-13zM271 250h14v11h-14zM303 222h15v18h-15zM173 220h11v11h-11z" fill="#ffd582"/>
        <path d="M133 278q117-35 152-160" stroke="#ffe99b" stroke-width="2" stroke-dasharray="1 12" stroke-linecap="round" fill="none"/>
        <g class="knock-next">
          <path d="M95 244h14v9H95zM305 281h13v18h-13zM352 233h8v20h-8zM156 307h17v10h-17z" fill="#fff4c3"/>
          <circle cx="209" cy="280" r="145" fill="url(#rp-glow)" opacity=".5"/>
        </g>
      </g>
      <g id="knockCat">
        <circle cx="368" cy="314" r="142" fill="url(#rp-glow)" opacity=".6"/>
        <path d="M371 300l-23 24 19 20z" fill="#ffdb8a"/>
        <path d="M378 280q10 6 3 18" stroke="#f4d185" stroke-width="3" fill="none"/>
        <ellipse class="knock-next" cx="339" cy="438" rx="129" ry="34" fill="url(#rp-glow)"/>
      </g>
      <g id="knockFirefly">
        <circle r="87" fill="url(#rp-glow)"/>
        <g class="knock-wings" stroke="#ffe9a9" stroke-width="1.7" stroke-linejoin="round">
          <path d="M-3 0l-53-14 16-18 30 11 7 10z" fill="#92c7b8"/>
          <path d="M4 0l53-14-16-18-31 11-6 10z" fill="#9ed4c4"/>
          <path d="M-4 0l-41 18 7 14 26-10zM4 0l41 18-7 14-26-10z" fill="#f0c784"/>
          <path d="M-55-14l31 1-16-19m96 18-31 1 16-19M-41 21l31-11M42 21 11 10" fill="none"/>
        </g>
        <path d="M-5-17q-5-20-14-19M4-16q6-20 15-20" stroke="#f5d79c" stroke-width="2" fill="none"/>
        <circle cx="-18" cy="-36" r="3" fill="#fff6bc"/><circle cx="19" cy="-36" r="3" fill="#fff6bc"/>
        <path d="M0-19q14 17 0 44Q-15-1 0-19" fill="#532e2a" stroke="#ffc66c" stroke-width="2"/>
        <ellipse cy="16" rx="8" ry="10" fill="#fff9ae"/><circle cy="19" r="23" fill="url(#rp-glow)"/>
        <circle cy="-13" r="6" fill="#343437" stroke="#e9b76a"/>
        <path d="M-58 6l-2 7-8 3 8 2 2 7 3-7 7-2-7-3Zm109-46 3 7 8 3-8 2-3 7-2-7-8-2 8-3Z" fill="#ffeeb8"/>
      </g>
      <path d="M0 0H900V600H0Z" fill="url(#rp-vignette)" pointer-events="none"/>
      <g stroke="#d2b27a" stroke-width="2" opacity=".75" fill="none">
        <path d="M11 65V11h54M835 11h54v54M11 535v54h54M835 589h54v-54"/>
        <path d="M10 31l21-21m838 0 21 21m-880 538 21 21m838 0 21-21"/>
      </g>
    </svg>`;
  }

  const api = {
    init,
    isOpen: () => open || !!liveGame,
    isLive: () => !!liveGame,
    open(section = 'watch') {
      init(); const g = game();
      if (liveGame) api.close();
      if (open) { setTab(section); return true; }
      if (!g || g.over || blocked()) return false;
      if (observedGame !== g) { observedGame = g; interactionText = ''; propKey = ''; lastWave = -1; }
      pauseGame = g; previousPause = typeof paused !== 'undefined' ? paused : true; previousFocus = document.activeElement;
      if (typeof paused !== 'undefined') paused = true;
      open = true; liveHeading(); entry.hidden = true; root.hidden = false; document.body.classList.add('watch-open'); render(); roommate(); setTab(section);
      byId('watchClose').focus({preventScroll:true}); return true;
    },
    close() {
      if (!open && !liveGame) return;
      if (liveGame) { quietKnocks(); live.hidden=true; liveGame=null; recalled=''; }
      open = false; root.hidden = true; document.body.classList.remove('watch-open');
      const anotherModal = blocked();
      if (pauseGame === game() && !game()?.over && !anotherModal && typeof paused !== 'undefined') paused = previousPause;
      pauseGame = null;
      entry.hidden = !canUseEntry(game()) || anotherModal;
      if (!anotherModal) {
        if (previousFocus?.isConnected && previousFocus.getClientRects().length) previousFocus.focus({preventScroll:true});
        else (document.body.classList.contains('phone-ui') ? byId('phoneMore') : entry)?.focus({preventScroll:true});
      }
      previousFocus = null;
    },
    update(dt = 0) {
      init(); const g = game();
      if (observedGame !== g) { api.close(); observedGame = g; interactionText = ''; propKey = ''; lastWave = -1; }
      if (liveGame) { tickLive(dt); return; }
      refresh += Math.max(0,Number(dt)||0); if (refresh < .3) return; refresh = 0;
      const anotherModal = blocked(), available = canUseEntry(g) && !anotherModal; entry.hidden = !available || open;
      if (open && (!g || g.over || anotherModal)) { api.close(); return; }
      const view = watchView(); entry.dataset.offer = String(!!view.available);
      entry.setAttribute('aria-label', view.available ? '守夜手记，有新的页边短笺' : '打开守夜手记');
      if (open) { renderWatch(view); renderSecrets(secretView()); roommate(); }
    }
  };
  return api;
})();
