// Fourteen optional notes in the margin. The original prompt cadence and
// choice IDs survive, but no path writes to a combat or economy field.
// Each card has two notes [title, action, reply] and a silent way to pass.
const NightWatch = {
  pages: [
    ['没署名的便条', '一张便条从门缝滑进来：“半夜睡不着的时候，你会听什么？”',
      ['画一扇雨窗', '沿着雨滴的方向画几条斜线。', '便条上多了一道小小的窗闩。旁边写着：“风大的时候，我替你扣上。”'],
      ['画一只耳朵', '耳朵旁边画一串省略号。', '有人在省略号后面补了一只耳朵。两只耳朵凑在一起，像一只歪歪扭扭的蝴蝶。']],
    ['水杯底下', '杯底压着半张短笺。纸上有四道弧线，最后一条没接上。你想怎么补？',
      ['接成一个圈', '给最后一笔留个小缺口。', '周默问了一句：“那是月亮，还是咱们那只磕过的杯子？”'],
      ['接成一朵云', '把水痕圈进云里。', '小夏在云下画了一把伞。伞柄弯过来，刚好挂住杯沿。']],
    ['潮掉的火柴盒', '盒子里没有火柴，只有一截蜷着的纸。赵磊写：“这儿能装下什么？”',
      ['一声没讲完的笑', '在纸卷上画半个笑脸。', '盒子被推回来。赵磊补了另一半，却把嘴画到了眉毛上。'],
      ['一条回家的路', '画一条从枕边出发的小路。', '有人顺着小路画了几级楼梯，最后一级正好落在你拇指上。']],
    ['玻璃上的空格', '窗上有一小块方形的雾。小夏用手背擦过，给你留出一块能写字的地方。',
      ['写一个“早”', '把最后一横拖到很远。', '雾气渐渐合上。一个更小的“早”贴着那条长横冒了出来。'],
      ['按一个手印', '跟她留下的手印比一比。', '她把小拇指又往外张了一点：“这次算平手。”']],
    ['第七格', '周默摊开方格纸：“你看，七个格子，怎么走到最后一格就没路了？”',
      ['让纸转个身', '把第七格放到最前面。', '周默在第一格和最后一格之间画了一把椅子：“走累了，可以坐一会儿。”'],
      ['折起两端', '让两边的格子靠一靠。', '纸边一碰，两排小格子接成一条走廊。周默用橡皮在中间支了道门。']],
    ['纸船的名字', '铅笔盒里停着一只小船。船头写着“开往”，后面留了一指宽的空白。',
      ['写“明天早上”', '船头朝向天快亮的地方。', '船尾用很小的字添了返程时间：“吃完早饭以后。”'],
      ['写“隔壁床”', '把小船从桌边推过去。', '纸船绕了半个桌子又回来了。折缝里夹着一张画出来的车票。']],
    ['课本里的夜班表', '夹在书里的表格多出一行：“值夜的时候，最难熬的事是……”',
      ['听钟走', '在行尾画一根细细的秒针。', '周默涂掉了秒针的影子：“这样听起来大概只剩一半响。”'],
      ['怕人说梦话', '画一个圆圆的对话框。', '赵磊在框里填了四个字：“再睡五分。”最后那个字挤不下了。']],
    ['信封折角', '小夏把一叠写坏的信封给你：“折个记号，以后就知道该从哪儿拆。”',
      ['折左上角', '留一只尖尖的猫耳朵。', '第二只耳朵也被折了起来。小夏嘀咕：“这下谁还舍得拆？”'],
      ['折下边沿', '折出一道窄窄的门槛。', '门槛上多了一双画出来的拖鞋。鞋尖朝里，像在等人回屋。']],
    ['不寄的明信片', '明信片画着一片漆黑的夜空。背面只印了一句：“今天看到的颜色是……”',
      ['添一小块蓝', '照着旧杯子的边沿描一圈。', '那圈蓝里被点了一颗白星，像杯子里落进一盏小灯。'],
      ['添一小块黄', '用指腹把铅笔的颜色蹭开。', '小夏把纸竖在窗台上。那块黄的倒影暖烘烘地浮在雨里。']],
    ['顺着线走', '一根红线穿过书脊又从纸背钻出来，周默留了一句：“帮我把它收好。”',
      ['打个活结', '留出一个小小的线圈。', '周默把铅笔穿进去：“原来它也能当书签。”'],
      ['绕上纸轴', '在纸轴两头各剪一个小口。', '红线被收成一卷。赵磊对着纸轴小声喊了一声，假装它是电话。']],
    ['谁的早饭', '赵磊一本正经地递来一张菜单。整张纸只剩两个选项，价钱一栏画着太阳。',
      ['热豆浆', '在杯子上面添几缕热气。', '热气被画成一串脚印，旁边写着：“走慢点，别洒了。”'],
      ['白馒头', '在笼屉边画两只兔耳朵。', '赵磊给兔子添了个枕头：“让它再蒸五分钟。”']],
    ['枕头下的半页纸', '从枕套里滑出来的纸已经很软了。纸上有两个词：“听见”和“回答”。',
      ['把两个词连起来', '在中间牵一条细线。', '小夏在细线上画了一只停下歇脚的小鸟。'],
      ['在中间留一行', '空着，等想好了再写。', '周默沿着空行折了一道印：“这行留给你，谁也别挤。”']],
    ['录音带的标签', '标签还没揭开背胶。周默说：“别写时间了，换个一眼就能认出的记号吧。”',
      ['画一张床', '画上皱起来的被角。', '纸角翘了起来。赵磊用指腹轻轻按了按，像替谁掖过被子。'],
      ['画一个小方框', '给框里留些空白。', '周默用笔点了点框外：“想写字的时候再写，铅笔在这儿。”']],
    ['天亮前的一封信', '信纸折了四折，收件人一栏空着。小夏说：“只用写第一句，后面明天再想。”',
      ['“等你睡醒……”', '把纸夹回书里。', '信封上多了四个字：“不用着急。”最后一笔在晨光里渐渐干了。'],
      ['“今夜有雨……”', '把纸留在窗边。', '纸背添了一句：“有人把屋里最干的地方留给了信。”']],
  ],
  _page(wave) { return Number.isInteger(wave) && wave >= 3 && wave <= 55 ? this.pages[(wave - 3) / 4] : null; },
  init(saved) {
    if (typeof G === 'undefined' || !G) return;
    const s = G.nightWatch = {version:2, decided:{}, active:null, history:[], result:null, messages:[], said:[],
      observed:{leaks:G.stats?.leaks || 0, interrupts:G.stats?.bossInterrupts || 0, lowBed:G.bed?.hp <= G.bed?.maxHp*.3}};
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
    for (const [key, value] of Object.entries(saved.decided || {})) {
      if (String(+key) === key && this._page(+key) && ['prepare', 'venture', 'pass'].includes(value)) s.decided[key] = value;
    }
    // v1: historical balances and spent resources are already in the core save.
    // Never reapply its pending contracts, payouts, purchases or combat effects.
    if (saved.version !== 2) return;
    if (Array.isArray(saved.messages)) s.messages = saved.messages.slice(-8).filter(m => typeof m?.text === 'string')
      .map(m => ({speaker:'室友', text:m.text.slice(0,240), wave:this._wave(m.wave)}));
    if (Array.isArray(saved.said)) s.said = saved.said.filter(k => typeof k === 'string').slice(-24).map(k => k.slice(0,70));
    // Reconstruct submitted notes and received replies from the bounded IDs,
    // not imported titles, prices, payment objects or scripted response text.
    for (const w of Object.keys(s.decided).map(Number)) {
      const id = s.decided[w];
      if (id === 'pass') continue;
      if (saved.active?.wave === w && saved.active.kind === 'note' && saved.active.id === id && w === this._slot()+1) {
        s.active = this._note(w,id);
      } else if (Array.isArray(saved.history) && saved.history.some(row => row?.wave === w && row.id === id)) {
        s.history.push(this._reply(w,id));
      }
    }
    const latest = Object.values(s.decided).at(-1);
    s.result = !s.active && latest !== 'pass' && s.history.length ? s.history.at(-1) : null;
  },
  _wave(v) { return Number.isInteger(v) ? Math.max(0,Math.min(9999,v)) : 0; },
  _state() { if (typeof G === 'undefined' || !G) return null; if (!G.nightWatch) this.init(); return G.nightWatch; },
  _slot() { return G.resumeWave || G.state === 'wave' ? G.wave-1 : G.wave; },
  _note(wave,id) {
    const page = this._page(wave), note = page[id === 'prepare' ? 2 : 3];
    return {kind:'note', wave, id, title:page[0], description:note[0] + '。' + note[1]};
  },
  _reply(wave,id) {
    const page = this._page(wave), note = page[id === 'prepare' ? 2 : 3];
    return {wave, id, title:page[0], description:note[2]};
  },
  _offer() {
    const s = this._state();
    if (!s || G.over || G.state !== 'build' || s.active) return null;
    const wave = this._slot()+1, page = this._page(wave);
    if (!page || s.decided[wave]) return null;
    const choice = (id,[title,description]) => ({id,title,description,disabled:false});
    return {wave,title:page[0],description:page[1],choices:[
      choice('prepare',page[2]), choice('venture',page[3]), choice('pass',['让纸页空着','这回不留字，继续守夜。'])]};
  },
  _say(text,key) {
    const s = this._state();
    if (!s || s.said.includes(key)) return;
    s.said.push(key); s.said = s.said.slice(-24);
    const message = {speaker:'室友',text,wave:G.wave};
    s.messages.push(message); s.messages = s.messages.slice(-8);
    if (typeof EventBus !== 'undefined') EventBus.emit('watch:room',message);
  },
  choose(id) {
    const offer = this._offer();
    if (!offer || !offer.choices.some(c => c.id === id)) return false;
    const s = this._state();
    s.decided[offer.wave] = id;
    if (id === 'pass') {
      s.result = null;
      this._say('这一页就空着吧。等下一张纸来了再写。','pass:'+offer.wave);
    } else {
      s.active = this._note(offer.wave,id);
      s.result = null;
      this._say('我先收好，等外面安静下来，翻开这一页看看。','note:'+offer.wave);
    }
    if (typeof EventBus !== 'undefined') EventBus.emit('watch:choice',{wave:offer.wave,id,title:offer.title});
    return true;
  },
  onWaveStart() {
    const s = this._state();
    if (!s || G.state !== 'wave') return;
    if (s.active && s.active.wave < G.wave) s.active = null;
    if (G.wave%5 === 0) this._say('脚步比刚才沉。你盯住前摇，我替你看着门。','boss:'+G.wave);
  },
  tick() {
    const s = this._state();
    if (!s || G.state !== 'wave' || G.over || typeof paused !== 'undefined' && paused) return;
    const seen = s.observed, leaks = G.stats?.leaks || 0, interrupts = G.stats?.bossInterrupts || 0, lowBed = G.bed?.hp <= G.bed?.maxHp*.3;
    if (leaks > seen.leaks) this._say('门被撞开了。先顾床边，这条路我会一直提醒你。','leak:'+G.wave);
    if (interrupts > seen.interrupts) this._say('就是这个空当！它的动作断了，趁现在。','interrupt:'+G.wave);
    if (lowBed && !seen.lowBed) this._say('床边快守不住了，留一手抢修。灯还亮着。','bed:'+G.wave);
    s.observed = {leaks,interrupts,lowBed};
  },
  onWaveEnd() {
    const s = this._state(), a = s?.active;
    if (!a || a.wave !== G.wave) return;
    s.active = null;
    s.result = this._reply(a.wave,a.id);
    s.history.push(s.result);
    this._say('我在你写的那一页下面回了一句。','reply:'+a.wave);
    if (typeof EventBus !== 'undefined') EventBus.emit('watch:result',s.result);
  },
  serialize() {
    const s = this._state();
    return s ? JSON.parse(JSON.stringify(s)) : null;
  },
  view() {
    const s = this._state();
    if (!s) return {available:false,title:'页边短笺',description:'进入梦境后再查看。',choices:[],active:null,result:null,history:[]};
    const offer = this._offer();
    return {available:!!offer, title:offer?.title || (s.active?'还没干的墨迹':'页边短笺'),
      description:offer?.description || (s.active?'你把纸页往前推了推。':'从第 3 波前开始，每隔四波的备战间隙，手记里都会多一张便条，直到第 55 波前。'),
      wave:G.wave, nextWave:offer?.wave || (G.resumeWave?G.wave:G.wave+1),
      choices:offer?.choices || [], active:s.active, result:s.result, history:s.history.slice(),
      messages:s.messages.slice(), roomMessage:s.messages.at(-1) || null,
      hint:offer?'写一笔，或把这一页留白。你写下的只会改变回信。':'读写便条不会改变战局。'};
  },
};
