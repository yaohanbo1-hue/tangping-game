/* Optional dorm discoveries: cosmetic collections, separate from story rewards. */
const HiddenSecrets = {
  key: 'tangping_hidden_secrets',
  _found: new Set(), _state: null, _owner: null, _generation: -1,
  _revision: 0, _message: '宿舍角落也有自己的声音。选一件东西，慢慢看看。',
  definitions: [
    {id:'rain_letter',name:'写在雨里的便条',hint:'窗上没有字。也许借一点暖光，再回头看看。',text:'你看向窗，又护住灯，再望回玻璃。两滴雨水绕过灯的倒影，像给一句没说出口的“晚安”加了引号。'},
    {id:'borrowed_second',name:'借来的滴答',hint:'钟安静了。和另一件还在动的东西对照看看。',text:'你对照了钟和窗外的雨。钟面没有改变，雨却一滴一滴往下走。原来今晚的时间，也可以这样数。'},
    {id:'paper_cat',name:'纸猫留的位置',hint:'纸猫不喜欢被一直盯着。忙完一轮守夜，再回来看看。',text:'你回来时，纸猫旁多了一小块折好的空纸。没有名字，也没有要求。像是谁认真给你留了一个位置。'},
    {id:'mended_light',name:'补好的一点暖光',hint:'有些灯影，只有在最暗的时候见过，才认得出回来时的样子。',text:'你记得床铺快撑不住时，灯影晃得很厉害。现在床沿补好了，灯下那道细细的裂纹还在——它像一条缝过的金线。'},
    {id:'door_chalk',name:'门边的一道粉笔线',hint:'等走廊里最大的一阵脚步过去，看看还守在原处的门。',text:'首领退去，三扇门仍在。你在门框下发现一道很短的粉笔线，旁边写着：“这一轮，大家都在。”'},
    {id:'window_chorus',name:'玻璃里的小合唱',hint:'窗里映着什么，取决于你让哪些颜色亮起来。',text:'暖光、冷光和跳动的电弧一起映进玻璃。窗上的雨点像捧着一排很小的灯。你没按任何节拍，它们却像在合唱。'},
  ],
  init(saved) {
    this._owner = typeof G !== 'undefined' ? G : null;
    const data = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    RainPrints.init(data.prints);
    NightLedger.init(data.ledger);
    ThreeKnocks.init(data.knocks);
    let stored = [];
    try { stored = JSON.parse(typeof Store !== 'undefined' ? Store.get(this.key,'[]') : '[]'); } catch (_) {}
    const legal = new Set(this.definitions.map(d=>d.id));
    // Keep in-memory discoveries if this browser cannot persist storage.
    this._found = new Set([...this._found, ...(Array.isArray(stored) ? stored.slice(0,64) : []),
      ...(Array.isArray(data.found) ? data.found.slice(0,64) : [])].filter(id=>legal.has(id)));
    if(typeof Store!=='undefined')Store.set(this.key,JSON.stringify([...this._found]));
    const wave = this._wave();
    const integer = value => Number.isInteger(value) && value >= 0 && value <= wave ? value : 0;
    this._state = {completedWave:integer(data.completedWave),catVisitWave:null,bedWasLow:data.bedWasLow===true,
      windowSeen:false,sequence:[]};
    if(Number.isInteger(data.catVisitWave) && data.catVisitWave>=0 && data.catVisitWave<=wave) this._state.catVisitWave=data.catVisitWave;
    // A half-finished observation sequence is deliberately not replayed by loading.
    this._message='宿舍角落也有自己的声音。选一件东西，慢慢看看。';
    this._revision++;
    if(typeof EventBus !== 'undefined' && this._generation!==EventBus.generation) {
      this._generation=EventBus.generation;
      EventBus.on('dream:waveEnd', waveNum=>{
        if(!this._ready() || !Number.isInteger(waveNum) || waveNum<1 || waveNum>this._wave())return;
        this._state.completedWave=Math.max(this._state.completedWave,waveNum);
        this._state.sequence=[];
        this._revision++;
      });
    }
  },
  _wave() { return typeof G!=='undefined' && Number.isFinite(G?.wave) ? Math.max(0,Math.floor(G.wave)) : 0; },
  _ready() { return !!this._state && typeof G!=='undefined' && G===this._owner && !G.over; },
  tick(dt) {
    if(!this._ready() || !Number.isFinite(dt) || dt<=0 || (typeof paused!=='undefined' && paused) ||
      (typeof document!=='undefined' && document.hidden))return;
    const bed=G.bed;
    if(bed && bed.hp>0 && bed.maxHp>0 && bed.hp/bed.maxHp<=.5 && !this._state.bedWasLow) {
      this._state.bedWasLow=true;this._revision++;
    }
  },
  _discover(id, discovered) {
    if(this._found.has(id))return;
    this._found.add(id);discovered.push(id);
    if(typeof Store!=='undefined')Store.set(this.key,JSON.stringify([...this._found]));
    if(typeof EventBus!=='undefined')EventBus.emit('secrets:discovered',{id,name:this.definitions.find(d=>d.id===id).name});
  },
  interact(key) {
    if(!this._ready())return {ok:false,message:'先开始一局守夜，再看看宿舍。',discovered:[]};
    const descriptions={
      window:'玻璃上有三道水痕，灯的倒影恰好落在中间。',
      lamp:'你护住灯罩。暖黄的光铺在床沿，没有催你做任何事。',
      clock:'钟面停在03:07。窗沿滴落一滴水，像是替它数了一秒。',
      cat:'桌上是一只折纸猫。它的耳朵朝着门，不知在等谁回来。',
      door:'你摸了摸门框。旧划痕旁有一小截没用完的粉笔。',
    };
    if(!Object.prototype.hasOwnProperty.call(descriptions,key))return {ok:false,message:'这里没有可以查看的东西。',discovered:[]};
    const discovered=[],s=this._state;
    s.sequence.push(key);s.sequence=s.sequence.slice(-3);
    const sequence=s.sequence.join('>');
    if(sequence==='window>lamp>window')this._discover('rain_letter',discovered);
    if(sequence==='clock>window>clock')this._discover('borrowed_second',discovered);
    if(key==='window') {
      s.windowSeen=true;
      const colors=new Set((G.buildings||[]).filter(b=>b.hp>0).map(b=>typeof BUILD_DEFS!=='undefined'?BUILD_DEFS[b.type]?.dmgType:null).filter(Boolean));
      if(colors.size>=3)this._discover('window_chorus',discovered);
    }
    if(key==='cat') {
      if(s.catVisitWave!==null && s.completedWave>s.catVisitWave)this._discover('paper_cat',discovered);
      else if(s.catVisitWave===null)s.catVisitWave=this._wave();
    }
    if(key==='lamp' && s.bedWasLow && G.bed?.maxHp>0 && G.bed.hp/G.bed.maxHp>=.8)this._discover('mended_light',discovered);
    if(key==='door' && G.state==='build' && (G.stats?.bossKills||0)>0 && G.doors?.length===3 && G.doors.every(d=>!d.broken && d.hp>0))this._discover('door_chalk',discovered);
    this._message=discovered.length ? discovered.map(id=>{const d=this.definitions.find(d=>d.id===id);return '发现「'+d.name+'」：'+d.text;}).join('\n') : descriptions[key];
    this._revision++;
    return {ok:true,message:this._message,discovered};
  },
  view() {
    const props=[
      {key:'window',name:'雨窗',description:'窗沿挂着细细的水痕，玻璃映着房里的灯。',hint:'隔着玻璃，外面还在下雨。'},
      {key:'lamp',name:'床头灯',description:this._state?.bedWasLow?'灯罩的裂纹里透着暖光。':'灯罩下有一圈暖黄色的光晕。',hint:'靠近一点，看看灯照到哪里。'},
      {key:'clock',name:'停下的钟',description:'03:07。钟面下面积着一小道灰。',hint:'安静不代表什么也没发生。'},
      {key:'cat',name:'折纸猫',description:'纸猫的耳朵朝着门，尾巴压着一角空纸。',hint:'它看起来很有耐心。'},
      {key:'door',name:'门边刻痕',description:'木纹里夹着一小截白色粉笔印。',hint:'等脚步远一点，再看看这里。'},
    ];
    const discoveries=this.definitions.map(d=>({id:d.id,name:this._found.has(d.id)?d.name:'尚未记录',discovered:this._found.has(d.id),hint:d.hint,text:this._found.has(d.id)?d.text:''}));
    return {props,discoveries,message:this._message,found:this._found.size,total:this.definitions.length,revision:this._revision};
  },
  serialize() {
    if(!this._state)return null;
    return {version:4,found:[...this._found],prints:RainPrints.serialize(),ledger:NightLedger.serialize(),
      knocks:ThreeKnocks.serialize(),completedWave:this._state.completedWave,catVisitWave:this._state.catVisitWave,bedWasLow:this._state.bedWasLow};
  },
};

// Three optional rubbings fold into a paper boat. A puzzle records what the
// player saw at the second prop; a running defense may change during an answer.
// Never call simulation functions, consume RNG, or restore text from a save.
const RainPrints = (() => {
  const key = 'tangping_rain_prints';
  const plates = [
    { id:'keel', title:'船底', path:['cat','door','lamp'],
      clues:['找找谁的纸尾巴下压着一张薄纸。','薄纸上缺一道折痕。借门框上的刻痕描一道。','', '折线对齐了。把潮湿的船底拿到灯下烘干。'],
      story:'三道门痕折成了船底，最深的那道藏在水面下。' },
    { id:'sail', title:'风帆', path:['window','clock','cat'],
      clues:['帆布还挂在雨里。看看哪儿的玻璃上有水痕。','玻璃上留下几滴雨。能替停在凌晨的钟走几步吗？','', '帆角还太软。让桌上那只会折纸的家伙帮个忙。'],
      story:'纸猫踩住一角。帆迎着风鼓起来，像在轻轻呼吸。' },
    { id:'light', title:'航灯', path:['lamp','window','door'],
      clues:['床边最暖的地方，藏着一片打孔的铜箔。','把铜箔贴到能映出防线的玻璃上。','', '沿着光点折好灯罩，挂到门边那道白痕上。'],
      story:'灯罩上透出小小的星点。回来的路，隔着雨也看得见了。' },
  ];
  const ids = plates.map(p => p.id);
  const colors = ['kinetic','frost','energy','shock','fire','toxic'];
  let owner = null, complete = new Set(), routes = [], selected = 0;
  const ready = () => !!owner && typeof G !== 'undefined' && G === owner && !G.over && G.experience === 'story';
  function remember() {
    if (typeof Store !== 'undefined') Store.set(key, JSON.stringify([...complete]));
  }
  function init(data) {
    owner = typeof G !== 'undefined' ? G : null;
    let stored;
    try { stored = JSON.parse(Store.get(key, '[]')); } catch (_) {}
    const known = list => Array.isArray(list) ? list.slice(0,16).filter(x => ids.includes(x)) : [];
    complete = new Set([...complete, ...known(stored), ...known(data?.found)]);
    if (complete.size) remember();
    routes = plates.map(p => {
      if (complete.has(p.id)) return {step:4};
      const saved = data?.routes?.[p.id];
      if (!saved || ![1,2,3].includes(saved.step)) return {step:0};
      if (saved.step !== 2) return {step:saved.step};
      const a = saved.sample;
      // Per-route length and integer bounds only; never trust a solution key.
      const valid = Array.isArray(a) && (p.id === 'keel' ? a.length === 3 && a.every(n=>Number.isInteger(n) && n>=0 && n<=100)
        : p.id === 'sail' ? a.length === 2 && [1,2,3].includes(a[0]) && [1,-1].includes(a[1])
        : a.length === colors.length && a.every(n=>Number.isInteger(n) && n>=0 && n<=40));
      return valid ? {step:2, sample:a.slice()} : {step:1};
    });
    selected = ids.indexOf(data?.active);
    if (selected < 0 || complete.has(ids[selected])) selected = Math.max(0, routes.findIndex(s=>s.step !== 4));
  }
  function sample(id) {
    if (id === 'keel') return [0,1,2].map(lane => {
      const d = G.doors?.[lane];
      return !d || d.broken || !(d.maxHp>0 && d.hp>0) ? 0 : Math.max(1, Math.min(100, Math.round(100*d.hp/d.maxHp)));
    });
    if (id === 'sail') return [1 + Math.max(0, G.wave | 0) % 3, G.state === 'wave' ? -1 : 1];
    const counts = colors.map(() => 0);
    for (const b of G.buildings || []) {
      const i = b.hp > 0 ? colors.indexOf(BUILD_DEFS[b.type]?.dmgType) : -1;
      if (i >= 0) counts[i]++;
    }
    return counts;
  }
  function puzzle(id, a) {
    if (id === 'keel') return {
      ask:'拓下耐久最低的一路。相同就取最上方。',
      labels:['上','中','下'].map((s,i)=>s+' · '+a[i]+'%'), correct:a.indexOf(Math.min(...a)),
      retry:'看纸上的百分比，不用追着正在变化的铁门。',
    };
    if (id === 'sail') return {
      ask:'停钟 03:07。'+(a[1]===1?'备战顺拨':'交战倒拨')+'，一滴一分钟。纸上有 '+a[0]+' 滴雨。',
      labels:[1,2,3].map(n=>'03:'+String(7+n*a[1]).padStart(2,'0')), correct:a[0]-1,
      retry:a[1]===1?'顺拨：在 07 分上加雨滴数。':'倒拨：从 07 分里减去雨滴数。',
    };
    const ink = a.map((n,i)=>n ? DMG[colors[i]].name+'×'+n : '').filter(Boolean);
    const start = Math.min(4, Math.max(0, ink.length - 1));
    return {
      ask:'拓下几种不同的炮塔光色？'+(ink.length ? '纸上：'+ink.join('、') : '纸上没有炮塔倒影。'),
      labels:[start,start+1,start+2].map(n=>n+' 种'), correct:ink.length-start,
      retry:'相同光色只算一次。没有倒影时，留下空白也是答案。',
    };
  }
  // The UI receives the question and choices, never the solution.
  function view() {
    if (!ready()) return null;
    const plate = plates[selected], state = routes[selected], step = state.step;
    const q = step === 2 ? puzzle(plate.id,state.sample) : null;
    return {
      id:plate.id, title:plate.title, step, count:complete.size,
      clue:q ? q.ask : step === 4 ? plate.story : plate.clues[step],
      labels:q ? q.labels : [], target:q || step===4 ? null : plate.path[step===3 ? 2 : step],
      pages:plates.map((p,i)=>({id:p.id,title:p.title,step:routes[i].step,story:complete.has(p.id)?p.story:''})),
    };
  }
  function select(id) {
    if (!ready() || !ids.includes(id)) return false;
    selected = ids.indexOf(id); return true;
  }
  function inspect(prop) {
    if (!ready()) return false;
    const plate = plates[selected], s = routes[selected];
    if (s.step===2 || s.step===4 || prop !== plate.path[s.step===3 ? 2 : s.step]) return false;
    if (s.step === 1) s.sample = sample(plate.id);
    if (++s.step === 4) { complete.add(plate.id); remember(); }
    return true;
  }
  function answer(index) {
    if (!ready() || routes[selected].step !== 2 || ![0,1,2].includes(index)) return null;
    const s = routes[selected], q = puzzle(ids[selected],s.sample);
    if (q.correct !== index) return {ok:false, message:q.retry};
    s.step = 3; delete s.sample;
    return {ok:true, message:'印痕吻合。'};
  }
  function serialize() {
    const data = {active:ids[selected],found:[...complete],routes:{}};
    for (const [i,s] of routes.entries()) {
      if (s.step>0 && s.step<4) data.routes[ids[i]] = s.sample ? {step:s.step,sample:s.sample.slice()} : {step:s.step};
    }
    return data;
  }
  return {init, select, inspect, answer, view, serialize};
})();

// 倒转值夜表: a carbon copy, not a new account of the main story. The clock
// only runs backwards on the copy. Neither the real clock nor StoryFlow changes.
const NightLedger = (() => {
  const storageKey='tangping_night_ledger';
  const endings=[
    {id:'cap',face:'lamp',place:'cat',title:'小小值夜员',story:'纸帽正好卡在两只耳朵之间。灯一晃，墙上多了个站得笔直的值夜员。'},
    {id:'lantern',face:'lamp',place:'window',title:'借光的窗',story:'金纸在窗上折成一盏灯。隔着雨，对面最暗的那扇窗也亮了一下。'},
    {id:'coat',face:'window',place:'cat',title:'纸雨衣',story:'雨衣挡住了两只耳朵。只剩尾巴露在外面，挑着一颗将落未落的水珠。'},
    {id:'moon',face:'window',place:'window',title:'一滴归途',story:'你把蓝纸贴回玻璃。一滴雨沿折痕往上爬，最后停在月亮里。'},
  ];
  const ids=endings.map(e=>e.id);
  const names={lamp:'床头灯',window:'雨窗',cat:'折纸猫',clock:'钟',door:'门边刻痕'};
  // Rows on the wet page read out of order. The face and the instant the
  // sheet was exposed completely determine the puzzle, even across a reload.
  const strips={
    lamp:{build:['door','window','lamp'],wave:['cat','door','clock']},
    window:{build:['lamp','cat','clock'],wave:['clock','window','lamp']},
  };
  const clean=()=>({face:'',phase:'',ink:0,ending:''});
  let state=clean(),owner=null,found=new Set();
  const ready=()=>!!owner && typeof G!=='undefined' && G===owner && !owner.over && G.experience==='story';
  const validIds=list=>Array.isArray(list)?list.slice(0,16).filter(id=>ids.includes(id)):[];
  const remember=()=>{if(typeof Store!=='undefined')Store.set(storageKey,JSON.stringify([...found]));};
  const pageOf=id=>endings.find(e=>e.id===id);
  function init(saved) {
    owner=typeof G!=='undefined'?G:null;
    let stored;
    try { stored=JSON.parse(Store.get(storageKey,'[]')); } catch (_) {}
    const data=saved?.version===1?saved:null;
    found=new Set([...found,...validIds(stored),...validIds(data?.found)]);
    if(found.size)remember();
    // Rewind to the last well-formed decision, not the next chapter. The
    // renderer never sees imported labels, times, credit counts or URLs.
    state=clean();
    if(!['lamp','window'].includes(data?.face))return;
    state.face=data.face;
    if(!['build','wave'].includes(data.phase)||![0,1,2,3].includes(data.ink))return;
    state.phase=data.phase;state.ink=data.ink;
    if(state.ink===3&&found.has(data.ending)&&pageOf(data.ending)?.face===state.face)state.ending=data.ending;
  }
  function stageOf(s) {
    return !s.face?0:!s.phase?1:s.ink<3?2:!s.ending?3:4;
  }
  function path(s) {return strips[s.face][s.phase];}
  function targets(s) {
    switch(stageOf(s)){
      case 0:return ['lamp','window'];
      case 1:return [s.face==='lamp'?'clock':'door'];
      case 2:return [path(s)[s.ink]];
      case 3:return ['cat','window'];
      default:return [];
    }
  }
  function time(s,index){
    const minutes=s.face==='lamp'?[6,4,2]:[5,3,1];
    return '03:0'+minutes[index];
  }
  function view(recall='') {
    if(!ready())return null;
    const memory=found.has(recall)?pageOf(recall):null;
    const s=memory?{face:memory.face,phase:'build',ink:3,ending:memory.id}:state;
    const stage=stageOf(s),last=pageOf(s.ending),warm=s.face==='lamp';
    const cards=endings.map(e=>({id:e.id,title:found.has(e.id)?e.title:'',collected:found.has(e.id)}));
    const order=warm?(s.phase==='wave'?[1,2,0]:[2,0,1]):(s.phase==='wave'?[0,2,1]:[2,1,0]);
    const rows=stage===2?order.map(i=>({
      key:path(s)[i],name:names[path(s)[i]],time:time(s,i),marked:i<s.ink,order:i<s.ink?i+1:null,
    })):[];
    const clue=[
      '门上的值夜表下粘着一张复写纸。把它举到灯下，或贴到雨窗上。',
      warm?'金纸背面压着一圈小齿轮。拿去和停住的钟比一比。':'蓝纸上洇开三道白杠。拿去和门边的刻痕比一比。',
      '把倒影抄回纸上。按时间从晚到早，点房里对应的物件。',
      warm?'纸边还留着灯的温度。给纸猫折一顶值夜帽，或在雨窗挂一盏小灯。':'雨在纸边缝出一道蓝线。给纸猫折件雨衣，或把折痕贴回雨窗。',last?.story,
    ][stage];
    return {stage,face:s.face,phase:s.phase,ink:s.ink,ending:s.ending,reading:!!memory,cards,count:found.size,
      title:['透光','显影','倒读','落款',last?.title][stage],
      clue,rows,targets:targets(s),clock:(stage===2||stage===3)&&s.ink?time(s,s.ink-1):'03:07'};
  }
  function inspect(key) {
    if(!ready()||typeof key!=='string'||!Object.prototype.hasOwnProperty.call(names,key))return null;
    const stage=stageOf(state);
    if(stage===4)return null;
    if(!targets(state).includes(key)){
      const prior=stage===2 && path(state).slice(0,state.ink).includes(key);
      return {ok:false,message:prior?'这一格有印了。接着看没盖印的。':
        ['先选一处光源：灯下，或窗前。','看看纸上的痕迹像什么。','找还没盖印的最晚时刻。','把纸留给猫，或是留在雨窗上。'][stage]};
    }
    let message;
    switch(stage) {
      case 0:
        state.face=key;
        message=key==='lamp'?'灯火穿透了复写纸。':'雨把墨迹洗成了蓝色。';break;
      case 1:
        state.phase=G.state==='wave'?'wave':'build';
        message=(state.phase==='wave'?'脚步震散了墨点。':'墨迹慢慢铺开。')+'纸上显出三个钟点。';break;
      case 2:
        state.ink++;
        message=state.ink===3?'三格归位。纸背折起了一个小角。':names[key]+' · '+time(state,state.ink-1)+'，印好了。';break;
      case 3:{
        const page=endings.find(e=>e.face===state.face&&e.place===key);
        state.ending=page.id;found.add(page.id);remember();
        message='已夹进发现册 · '+page.title;break;
      }
    }
    return {ok:true,message};
  }
  function back() {
    if(!ready()||!state.face)return false;
    if(state.ending)state.ending='';
    else if(state.ink)state.ink--;
    else if(state.phase)state.phase='';
    else state=clean();
    return true;
  }
  function replay(){
    if(!ready()||!state.ending)return false;
    state=clean();return true;
  }
  function serialize(){return {version:1,found:[...found],...state};}
  return {init,inspect,view,back,replay,serialize};
})();

// 三次轻响: the small sound comes from a paper firefly in the lampshade.
// Pin one actual signal, then take a second reading when the beam finds it.
// A change in the defense changes how to unfold the letter, never invalidates
// the signal in the player's hands. All effects are local keepsakes.
const ThreeKnocks=(()=>{
  const storageKey='tangping_three_knocks';
  const sounds=[
    {prop:'window',x:24,line:'低・中・高',notes:[0,1,2],mark:'↗',name:'雨窗'},
    {prop:'clock',x:59,line:'中・高・中',notes:[1,2,1],mark:'∧',name:'钟面'},
    {prop:'door',x:85,line:'高・中・低',notes:[2,1,0],mark:'↘',name:'门边'},
  ];
  const turns={
    dry:{prop:'window',title:'一行反字',text:'纸萤撞着灯罩。薄翅上透出一行反字，把它映在玻璃上。'},
    damp:{prop:'cat',title:'打皱的翅尖',text:'纸萤的翅尖被雨打皱了。让桌上那只纸猫帮忙把折痕压平。'},
    draft:{prop:'lamp',title:'风钻进来了',text:'门破了。纸萤护着一角湿透的信纸，借床头灯的暖光烘一烘。'},
    mended:{prop:'door',title:'门缝里的纸角',text:'风停了。纸萤只捧着半封信，另一半贴在门边的白痕上。'},
    later:{prop:'clock',title:'慢了一拍',text:'防线换了节拍，纸萤还在敲上一拍。借那面停住的钟对一对。'},
  };
  const pages=[
    {id:'window',title:'窗外的引路灯',story:'你把窗推开一条缝。纸萤飞过雨幕，对面一盏小灯亮了，又一盏。'},
    {id:'cat',title:'借一只耳朵',story:'纸猫把耳朵让出一边。纸萤把那点光稳稳挂好，刚巧能照亮桌角。'},
  ];
  const pageOf=id=>pages.find(p=>p.id===id);
  const clean=()=>({heard:null,aim:42,seen:null,opened:false,ending:''});
  let owner=null,state=clean(),found=new Set();
  const ready=()=>!!owner&&typeof G!=='undefined'&&G===owner&&!owner.over&&owner.experience==='story';
  const validIds=a=>Array.isArray(a)?a.slice(0,12).filter(id=>pageOf(id)):[];
  const copy=s=>s?{wave:s.wave,phase:s.phase,lane:s.lane,hp:s.hp}:null;
  const valid=s=>s&&Number.isInteger(s.wave)&&s.wave>=1&&s.wave<=1000000&&
    ['build','wave'].includes(s.phase)&&[0,1,2].includes(s.lane)&&Number.isInteger(s.hp)&&s.hp>=0&&s.hp<=100;
  const validAim=x=>Number.isInteger(x)&&x>=0&&x<=100;
  const stage=()=>!state.heard?0:!state.seen?1:!state.opened?2:!state.ending?3:4;
  const focus=x=>sounds.find(s=>Math.abs(s.x-x)<=11);
  function init(saved){
    owner=typeof G!=='undefined'?G:null;state=clean();
    let stored;
    try{stored=JSON.parse(Store.get(storageKey,'[]'));}catch(_){}
    const data=saved?.version===1?saved:null;
    found=new Set([...found,...validIds(stored),...validIds(data?.found)]);
    if(found.size && typeof Store!=='undefined')Store.set(storageKey,JSON.stringify([...found]));
    if(!valid(data?.heard))return;
    state.heard=copy(data.heard);
    if(!validAim(data.aim))return;
    state.aim=data.aim;
    if(!valid(data.seen)||focus(data.aim)!==sounds[state.heard.lane])return;
    state.seen=copy(data.seen);
    state.opened=data.opened===true;
    if(state.opened&&found.has(data.ending))state.ending=data.ending;
  }
  function current(){
    if(!ready())return null;
    const phase=G.state==='wave'?'wave':'build';
    const wave=Math.max(1,(G.wave|0)+(phase==='build'&&!G.resumeWave?1:0));
    // In a tie, rotate the point of view each wave. A broken door always wins.
    let lane=0,hp=101;
    for(let i=0;i<3;i++){
      const n=(wave-1+i)%3,d=G.doors[n];
      const pct=d&&!d.broken&&d.hp>0&&d.maxHp>0?Math.max(1,Math.min(100,Math.round(d.hp*100/d.maxHp))):0;
      if(pct<hp){lane=n;hp=pct;}
    }
    return {wave,phase,lane,hp};
  }
  function change(a,b) {
    if(!b.hp)return 'draft';
    if(!a.hp)return 'mended';
    if(b.hp<=55)return 'damp';
    if(a.wave!==b.wave || a.phase!==b.phase)return 'later';
    return 'dry';
  }
  function aim(x){
    if(!ready()||stage()!==1||!validAim(x))return false;
    state.aim=x;return true;
  }
  function inspect(prop){
    if(!ready())return null;
    if(stage()===0) {
      if(prop!=='lamp')return {ok:false,message:'床头灯的铜罩在轻轻响。'};
      state.heard=current();
      return {ok:true,message:'听，灯罩里有三声。'};
    }
    if(stage()===1){
      const hit=sounds.find(s=>s.prop===prop);
      if(!hit)return {ok:false,message:'把光斑移到窗、钟或门上。'};
      aim(hit.x);return {ok:true,message:'照向'+hit.name+'。'};
    }
    if(stage()===2){
      const turn=turns[change(state.heard,state.seen)];
      if(prop!==turn.prop)return {ok:false,message:'翅膀还没展平，看看纸上沾了什么。'};
      state.opened=true;return {ok:true,message:'翅尖摊开了。一行铅笔字。'};
    }
    return null;
  }
  function shine() {
    if(!ready()||stage()!==1)return null;
    const hit=focus(state.aim);
    if(!hit)return {ok:false,message:'光落在空处。把灯柄往旁边拨一点。'};
    if(hit!==sounds[state.heard.lane])return {ok:false,message:'这里的高低起伏不一样。对照三声留下的纹路。'};
    state.seen=current();state.aim=hit.x;
    return {ok:true,message:'光里有双小翅膀。那三声，是它在敲灯罩。'};
  }
  function choose(place){
    if(!ready()||stage()!==3||!pageOf(place))return false;
    state.ending=place;found.add(place);
    if(typeof Store!=='undefined')Store.set(storageKey,JSON.stringify([...found]));
    return true;
  }
  function refold(){
    if(!ready()||stage()!==4)return false;
    state.ending='';return true;
  }
  function replay(){
    if(!ready()||stage()!==4)return false;
    state=clean();return true;
  }
  function view(recall=''){
    if(!ready())return null;
    const memory=found.has(recall)?pageOf(recall):null;
    const part=memory?4:stage(),ending=memory||pageOf(state.ending);
    const sound=state.heard&&sounds[state.heard.lane],hit=focus(state.aim);
    const twist=state.seen?change(state.heard,state.seen):'';
    const turn=turns[twist];
    return {stage:part,reading:!!memory,heard:copy(state.heard),seen:copy(state.seen),
      aim:state.aim,on:hit?.prop||'',focus:hit?.name||'',pattern:sound?.line||'',notes:sound?.notes.slice()||[],
      marks:sounds.map(s=>({prop:s.prop,mark:s.mark,name:s.name,line:s.line})),
      title:['灯罩里的响动','寻着光听',turn?.title,'纸萤的信',ending?.title][part],
      clue:['嗒。嗒。嗒。灯罩抖了三下。点亮床头灯，听听里面藏着什么。',
        '移动灯柄，或点窗、钟、门。找到和三声一样的起伏。',
        turn?.text,'“我的光这么小，也能当一盏灯吗？”',ending?.story][part],
      twist,ending:ending?.id||'',target:part===0?'lamp':part===1?sound.prop:part===2?turn.prop:null,
      cards:pages.map(p=>({id:p.id,title:found.has(p.id)?p.title:''})),count:found.size};
  }
  function serialize(){return {version:1,found:[...found],...state,heard:copy(state.heard),seen:copy(state.seen)};}
  return {init,current,inspect,aim,shine,choose,refold,replay,view,serialize};
})();
