// SPDX-License-Identifier: Apache-2.0
// A tabletop, not another campaign. The only persistent DOM is its menu button.
// All layouts, scores, canvases and the optional RAF live inside one modal.
const LanternTable = (() => {
  const sim = LanternDrill;
  const titleOf = k => sim.names[sim.towers.indexOf(k)];
  const tipOf = ['擅打无甲','命中减速','连锁打群体','穿透克重甲'];
  const skillName = {freeze:'冻结',overclock:'超频'};
  const slotName = i => sim.lanes[Math.floor(i/2)] + (i%2?'后格':'前格');
  const tenth = time => (Math.round(time*10)/10).toFixed(1);
  const doorLife = 420;
  const text = (el,s) => {if(el.textContent!==String(s))el.textContent=s;};
  function open() {
    const opener = document.getElementById('btnDrill');
    if(!opener?.isConnected || !opener.getClientRects().length ||
       document.getElementById('overlay')?.style.display==='none' ||
       document.getElementById('lampDrill'))return;
    const dialog=document.createElement('dialog');
    const events=new AbortController();
    dialog.id='lampDrill'; dialog.setAttribute('aria-labelledby','ldTitle');
    dialog.setAttribute('aria-describedby','ldRules');
    dialog.innerHTML=`
      <div class="ld-frame">
        <header class="ld-head">
          <h2 id="ldTitle">${UiArt.icon('clock')} 灯影试阵</h2>
          <span id="ldRules">30 秒内清场，三门不破。演练不存档、不发奖励。</span>
          <button type="button" id="ldClose" autofocus>返回菜单</button>
        </header>
        <nav class="ld-rounds" aria-label="选择演练">
          ${sim.rounds.map((r,i)=>`<button type="button" data-ld-round="${i}"><i>0${i+1}</i>${r.title}<small>${r.subtitle}</small></button>`).join('')}
        </nav>
        <div class="ld-main">
          <div class="ld-stage">
            <canvas id="ldMap" aria-hidden="true"></canvas>
            ${sim.lanes.map((s,i)=>`<div class="ld-lane" style="top:${i*100/3}%"><b>${s}</b> <span></span></div>`).join('')}
            ${Array.from({length:6},(_,i)=>`<button type="button" class="ld-slot" data-ld-slot="${i}" style="left:${(380+i%2*110)/6}%;top:${Math.floor(i/2)*40}%"></button>`).join('')}
            <div id="ldHeld" hidden>已暂停</div>
          </div>
          <section class="ld-controls">
            <div id="ldPlan">
              <div class="ld-counter"><b><span class="ld-wide">布防预算</span><span class="ld-short">30 秒清场，三门不破</span></b><span><strong id="ldFunds"></strong><small id="ldTotal"></small></span></div>
              <p id="ldGuide"></p>
              <div class="ld-pick">${sim.towers.map((k,i)=>`<button type="button" data-ld-tower="${k}">
                ${UiArt.building(k)}<span>${sim.names[i]} <em>${sim.cost(k)}</em><small>${tipOf[i]}</small></span></button>`).join('')}
              </div>
              <p id="ldFeedback" role="status" aria-live="polite"></p>
              <div class="ld-buttons"><button type="button" id="ldClear">清空</button>
                <button type="button" class="ld-primary" id="ldStart">开始试阵</button></div>
            </div>
            <div id="ldBattle" hidden>
              <div class="ld-counter"><b id="ldKills"></b><span>剩余 <strong id="ldTime"></strong> 秒</span></div>
              <progress id="ldTimer" aria-label="演练剩余秒数" class="ld-timer" max="${sim.limit}" value="${sim.limit}"></progress>
              <p id="ldEcho"></p>
              <p id="ldCharge"></p>
              <div class="ld-powers">
                <button type="button" id="ldFreeze" data-ld-power="freeze">${UiArt.icon('freeze')}<b>冻结</b><small>全体停 4.5 秒</small></button>
                <button type="button" id="ldBoost" data-ld-power="overclock">${UiArt.icon('overclock')}<b>超频</b><small>火力增强 8 秒</small></button>
              </div>
              <div class="ld-buttons"><button type="button" id="ldHold">暂停</button>
                <button type="button" id="ldSpeed" aria-label="切换演练速度">1×</button>
                <button type="button" id="ldEdit">改阵</button></div>
            </div>
            <div id="ldResult" hidden>
              <div class="ld-counter"><b id="ldGrade"></b><span id="ldSummary"></span></div>
              <div id="ldLosses" title="青色为本次剩余门血；金线为上回"></div>
              <p id="ldCompare"></p><p id="ldAdvice"></p>
              <div class="ld-buttons"><button type="button" id="ldRevise">改阵</button>
                <button type="button" id="ldRewind">回溯</button>
                <button type="button" class="ld-primary" id="ldRetry">原阵重试</button></div>
            </div>
          </section>
        </div>
      </div>`;
    const by=id=>dialog.querySelector('#ld'+id);
    const all=s=>Array.from(dialog.querySelectorAll(s));
    const rounds=all('[data-ld-round]'), tiles=all('[data-ld-slot]'), cards=all('[data-ld-tower]');
    const lanes=all('.ld-lane span'), powers=all('[data-ld-power]');
    const books=sim.rounds.map(()=>({plan:Array(6).fill(null),last:null}));
    let id=0, selected='turret', mode='plan', battle=null, disposed=false;
    let frameID=0, playRate=1, lastFrame=null, carry=0, held=false, atFork=false;
    const plan=()=>books[id].plan;
    const round=()=>sim.rounds[id];
    const prior=()=>books[id].last;
    const stage=makeStage(by('Map'));
    function stop() {
      cancelAnimationFrame(frameID);frameID=0;lastFrame=null;
    }
    function close() {
      if(disposed)return;
      disposed=true;stop();battle=null;
      document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('pagehide',close);
      events.abort();
      for(const button of all('button'))button.onclick=null;
      books.length=0;
      stage.clear();
      if(dialog.open)dialog.close();
      dialog.remove();
      if(opener.isConnected)opener.focus({preventScroll:true});
    }
    function change(next) {
      mode=next;dialog.dataset.mode=mode;
      by('Plan').hidden=mode!=='plan';by('Battle').hidden=mode!=='battle';by('Result').hidden=mode!=='result';
      by('Held').hidden=true;
      rounds.forEach((b,i)=>{
        b.disabled=mode==='battle';b.setAttribute('aria-pressed',String(id===i));
      });
      for(const tile of tiles)tile.hidden=mode!=='plan';
    }
    function edit(nextId=id) {
      if(!Number.isInteger(nextId) || !sim.rounds[nextId])return;
      stop();battle=null;held=atFork=false;carry=0;
      if(id!==nextId)selected='turret';
      id=nextId;change('plan');showPlan();
    }
    function showPlan(note='') {
      const p=plan(),r=round(),remaining=r.budget-sim.total(p);
      text(by('Funds'),remaining);text(by('Total'),' / '+r.budget);
      text(by('Guide'),r.tip);
      text(by('Feedback'),note || (prior()?'淡影是上回的塔，金线是上回门血。':'选塔，点 ＋ 布防；再点全额退回。'));
      by('Start').disabled=by('Clear').disabled=!p.some(Boolean);
      cards.forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(sim.towers[i]===selected));
        b.dataset.short=String(sim.cost(sim.towers[i])>remaining);
      });
      tiles.forEach((b,i)=>{
        const key=p[i]; b.dataset.placed=String(!!key);
        b.setAttribute('aria-label',slotName(i)+(key?'，撤下'+titleOf(key):'，放置'+titleOf(selected)));
        text(b,key?'':'＋');
      });
      lanes.forEach((el,i)=>text(el,r.forecast[i]));
      stage.plan(p,r,prior());
    }
    function place(i) {
      if(mode!=='plan')return;
      const p=plan(),old=p[i];
      if(old) {
        p[i]=null;showPlan('撤下'+slotName(i)+titleOf(old)+'，退回 '+sim.cost(old)+'。');return;
      }
      const need=sim.total(p)+sim.cost(selected)-round().budget;
      if(need>0){showPlan('还差 '+need+'。撤下一座或换塔。');return;}
      p[i]=selected;showPlan(slotName(i)+'已放'+titleOf(selected)+'。再点可撤回。');
    }
    function begin(rewind=false) {
      if(mode==='battle')return;
      battle=rewind?sim.rewind(id,prior()):sim.start(id,plan());
      if(!battle)return;
      change('battle');held=atFork=rewind;lastFrame=null;carry=0;
      text(by('Speed'),playRate+'×');text(by('Hold'),'暂停');
      text(by('Charge'),'一枚灯芯，冻结和超频只能选一次。');
      if(rewind){
        const old=prior();
        text(by('Hold'),'继续');
        by('Held').dataset.fork='true';
        text(by('Held'),'回到第 '+tenth(battle.status().time)+' 秒');
        by('Held').hidden=false;
        const cue=old.spent?'上回 '+tenth(old.castAt/sim.fps)+' 秒'+skillName[old.spent]:
          old.firstHit!==null?'上回 '+tenth(old.firstHit/sim.fps)+' 秒门受损':'上回未用灯芯';
        text(by('Charge'),cue+'。点技能出招，或继续等。');
      }
      for(const b of powers){b.disabled=false;b.removeAttribute('data-used');}
      showWave(battle.status());
      by('Hold').focus({preventScroll:true});
      if(!held)frameID=requestAnimationFrame(frame);
    }
    function previousAt(s) {
      const old=prior();
      if(!old || s.ticks>old.ticks)return null;
      for(let i=old.history.length-1;i>=0;i--){
        if(old.history[i].tick<=s.ticks)return old.history[i].damage;
      }
      return null;
    }
    function showWave(s) {
      const echo=previousAt(s);
      stage.live(battle,s,s.status?prior()?.damage:echo);
      text(by('Kills'),'拦下 '+s.kills+' / '+sim.count(round()));
      const left=Math.max(0,sim.limit-s.time);
      text(by('Time'),(sim.limit-Math.round(s.time*10)/10).toFixed(1));by('Timer').value=left;
      lanes.forEach((el,i)=>text(el,'门 '+s.hp[i]));
      const other=echo&&echo.reduce((a,b)=>a+b,0);
      text(by('Echo'),'门损 '+s.loss+(echo?' · 上回此刻 '+other:prior()?' · 上回已结束':' · 三扇门都要保住'));
      if(s.spent)text(by('Charge'),skillName[s.spent]+(s.left>0?'中 · '+s.left.toFixed(1)+' 秒':'结束 · 灯芯已用完'));
    }
    function frame(ms) {
      frameID=0;
      if(disposed||mode!=='battle'||held)return;
      if(lastFrame!==null)carry+=Math.min(.2,Math.max(0,(ms-lastFrame)/1000))*playRate;
      lastFrame=ms;
      while(carry>=1/sim.fps) {
        carry-=1/sim.fps;
        if(!battle.next()){finish();return;}
      }
      showWave(battle.status());
      frameID=requestAnimationFrame(frame);
    }
    function hold() {
      if(mode!=='battle')return;
      if(atFork){
        atFork=false;
        text(by('Charge'),'一枚灯芯，冻结和超频只能选一次。');
      }
      held=!held;stop();by('Held').hidden=!held;
      delete by('Held').dataset.fork;
      text(by('Held'),'已暂停');
      text(by('Hold'),held?'继续':'暂停');
      for(const b of powers)b.disabled=held||!!battle.status().spent;
      if(!held)frameID=requestAnimationFrame(frame);
    }
    function onVisibility() {if(document.hidden && mode==='battle' && !held)hold();}
    function cast(button) {
      if(mode!=='battle'||(held&&!atFork)||!battle.cast(button.dataset.ldPower))return;
      if(atFork)hold();
      for(const b of powers){b.disabled=true;b.dataset.used=String(b===button);}
      showWave(battle.status());by('Hold').focus({preventScroll:true});
    }
    function finish() {
      const s=battle.result(),old=prior();
      stop();change('result');showWave(s);
      text(by('Grade'),s.grade);
      const mark=tenth(sim.rewindTick(s)/sim.fps);
      text(by('Rewind'),'回溯至 '+mark+' 秒');
      by('Rewind').setAttribute('aria-label','回溯到第 '+mark+' 秒，重选用招时机');
      by('Grade').dataset.clear=String(s.status==='clear');
      text(by('Summary'),s.kills+'/'+sim.count(round())+' 只 · '+tenth(s.time)+' 秒');
      by('Losses').innerHTML=s.damage.map((n,i)=>`<div><b>${sim.lanes[i]}</b><span>
        <i style="width:${100*s.hp[i]/doorLife}%"></i>${old?`<em style="left:${100*(doorLife-old.damage[i])/doorLife}%"></em>`:''}
        </span><strong>损 ${n}</strong></div>`).join('');
      let compare='门损 '+s.loss;
      if(old) {
        if((s.status==='clear')!==(old.status==='clear')) compare+=s.status==='clear'?' · 这次守住了！':' · 上回守住了';
        else if(s.loss===old.loss) {
          const dt=+(s.time-old.time).toFixed(1);
          compare+=s.status!=='clear'||dt===0?' · 与上回相同':' · 比上回'+(dt<0?'快':'慢')+Math.abs(dt).toFixed(1)+' 秒';
        } else compare+=' · 比上回'+(s.loss<old.loss?'少':'多')+'损 '+Math.abs(s.loss-old.loss);
      } else compare+=' · 回溯可换技能或时机';
      text(by('Compare'),compare);
      const best=s.outputs.slice().sort((a,b)=>b.damage-a.damage)[0];
      const advice=s.status==='time'?'时间到，'+sim.lanes[s.worst]+'仍有敌人。试试在第二批到来时超频。':
        s.status==='breach'?sim.lanes[s.worst]+'破门。'+round().tip:
        s.loss===0?slotName(best.index)+titleOf(best.key)+'贡献最高，造成 '+Math.round(best.damage)+' 点伤害。':
        sim.lanes[s.worst]+'受损最多。'+(!s.spent?'回溯到门受损前，试试用灯芯。':
          s.plan.some((key,i)=>key&&i%2&&!s.plan[i-1])?'试把后格的塔往前挪，提早拦截。':round().tip);
      text(by('Advice'),advice);
      books[id].last=s;
      rounds[id].querySelector('small').textContent=s.grade+' · 门损 '+s.loss;
      by('Rewind').setAttribute('aria-describedby','ldGrade ldSummary ldCompare ldAdvice');
      by('Rewind').focus({preventScroll:true});
    }
    rounds.forEach((b,i)=>b.onclick=()=>{if(mode!=='battle')edit(i);});
    cards.forEach((b,i)=>b.onclick=()=>{
      if(mode!=='plan')return;
      selected=sim.towers[i];
      showPlan(titleOf(selected)+' · '+tipOf[i]+'，点 ＋ 放置。');
    });
    tiles.forEach((b,i)=>b.onclick=()=>place(i));
    powers.forEach(b=>b.onclick=()=>cast(b));
    by('Clear').onclick=()=>{if(mode==='plan'){plan().fill(null);showPlan();}};
    by('Start').onclick=by('Retry').onclick=()=>begin();
    by('Rewind').onclick=()=>{if(mode==='result')begin(true);};
    by('Revise').onclick=by('Edit').onclick=()=>{edit();by('Start').focus({preventScroll:true});};
    by('Hold').onclick=hold;
    by('Speed').onclick=()=>{playRate=playRate%3+1;text(by('Speed'),playRate+'×');};
    by('Close').onclick=close;
    const scope={signal:events.signal};
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();},scope);
    dialog.addEventListener('close',close,scope);
    dialog.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();close();return;}
      if((e.key==='Enter'||e.key===' ') && e.repeat)e.preventDefault();
      if(e.key!=='Tab')return;
      const order=all('button:enabled').filter(el=>el.getClientRects().length);
      const edge=e.shiftKey?order[0]:order[order.length-1];
      if(document.activeElement===edge || !order.includes(document.activeElement)){
        e.preventDefault();(e.shiftKey?order[order.length-1]:order[0]).focus();
      }
    },scope);
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('pagehide',close);
    document.body.appendChild(dialog);
    try {
      dialog.showModal();
      edit();
    } catch(e) {close();throw e;}
  }
  // Original three-corridor model. Use the same illustration caches as the
  // board, never EnemyArt.observe (which owns the main run's death history).
  function makeStage(map) {
    const base=document.createElement('canvas');
    const scale=Graphics.level==='low'?1:2;
    map.width=base.width=600*scale;map.height=base.height=490*scale;
    const c=map.getContext('2d'),p=base.getContext('2d');
    for(const ctx of [p,c]){
      ctx.scale(scale,scale);ctx.translate(0,-ARENA_TOP);ctx.lineJoin='round';ctx.lineCap='round';
    }
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motion=!reduced && Graphics.profile.motion && Accessibility.uiEffects!=='simple';
    const line=(ctx,x,y,x2,y2,stroke,w=1)=>{
      ctx.strokeStyle=stroke;ctx.lineWidth=w;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
    };
    const light=(ctx,x,y,r,tint)=>{
      const glow=ctx.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,tint);glow.addColorStop(1,'transparent');
      ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,2*r,2*r);
    };
    p.fillStyle='#14232d';p.fillRect(0,ARENA_TOP,600,490);
    for(const lane of LANES){
      const top=lane.y0,y=lane.doorY;
      const floor=p.createLinearGradient(0,top,0,lane.y1);
      floor.addColorStop(0,'#07131f');floor.addColorStop(.43,'#213f51');
      floor.addColorStop(.62,'#1f3848');floor.addColorStop(1,'#0a1521');
      p.fillStyle=floor;p.fillRect(0,top,380,lane.y1-top);
      // Rain under clerestory windows, etched brass direction marks.
      for(let k=0;k<7;k++){
        const x=2+51*k;
        p.fillStyle='#112b40';p.fillRect(x,top+7,47,29);
        for(let i=0;i<9;i++) {
          const a=x+4+(i*13+k*3)%42,b=top+8+(i*17+k*5)%19;
          line(p,a,b,a-3,b+7,'#57879977');
        }
        line(p,x,top+36,x+47,top+36,'#67899980',2);
        line(p,x+24,top+7,x+24,top+35,'#0e2431',4);
        line(p,x,top+42,x-13,lane.y1-12,'#132b39',2);
        line(p,x+1,top+44,x-12,lane.y1-12,'#63808c42');
      }
      for(let i=0;i<4;i++)line(p,0,y-29+26*i,361,y-29+26*i,'#88b4b51c');
      for(let i=0;i<3;i++) {
        const x=230+i*24;
        line(p,x-11,y-10,x,y,'#afc8c050',4);
        line(p,x-11,y+10,x,y,'#afc8c050',4);
      }
      light(p,64,y,96,'#3f98be51');light(p,337,y,100,'#f7b35540');
      line(p,0,top+2,599,top+2,'#55707b',2);
      line(p,0,lane.y1-2,599,lane.y1-2,'#0e1821',3);
      line(p,359,top+4,359,lane.y1-4,'#6a5a47',3);
      p.fillStyle='#17212b';p.fillRect(365,top+2,15,lane.y1-top-4);
      p.fillStyle='#594735';p.fillRect(355,y-46,24,92);
      for(let j=-36;j<=36;j+=12)line(p,357,y+j,376,y+j,'#bd9360',2);
      p.fillStyle='#12232c';p.fillRect(359,y-19,17,38);
      for(let j=-12;j<=12;j+=12)line(p,363,y+j,371,y+j,'#ffcf83',5);
    }
    // The six sockets are the first two columns of real rows 0, 2 and 4.
    for(let row=0;row<5;row++)for(let col=0;col<2;col++){
      const x=ROOM_X0+col*CW,y=ARENA_TOP+row*CH;
      p.fillStyle=row%2?'#172e37':'#293d42';p.fillRect(x+1,y+1,CW-2,CH-2);
      if(row%2){
        for(const v of [10,40,70,99])line(p,x+v,y+2,x+v,y+CH-2,'#0c202b',2);
        line(p,x+4,y+48,x+106,y+48,'#536668',4);
        line(p,x+4,y+52,x+106,y+52,'#0d2028',3);
        light(p,x+54,y+48,43,'#fecb7744');
        p.fillStyle='#986e43';p.fillRect(x+45,y+28,20,27);
        p.fillStyle='#ffe3a0';p.fillRect(x+49,y+33,12,16);
        line(p,x+46,y+40,x+63,y+40,'#a98151',2);
      } else {
        light(p,x+55,y+50,65,'#59827655');
        for(const u of [8,102])for(const v of [8,90]){
          p.fillStyle='#967e5f';p.fillRect(x+u-2,y+v-2,4,4);
        }
      }
    }
    function doors(hp,echo) {
      for(const [i,lane] of LANES.entries()){
        const y=lane.doorY+56;
        c.fillStyle='#071922';c.fillRect(212,y-3,158,13);
        c.fillStyle=hp[i]>210?'#8ddcc2':hp[i]>90?'#f5c77f':'#f88c7f';
        c.fillRect(215,y,152*hp[i]/doorLife,7);
        if(!hp[i]){c.fillStyle='#e86c4ecc';c.fillRect(354,lane.doorY-45,25,90);}
        if(echo){
          const x=215+152*(doorLife-echo[i])/doorLife;
          line(c,x,y-3,x,y+10,'#fcf4cf',4);
        }
      }
    }
    function paintBase(){c.drawImage(base,0,ARENA_TOP,600,490);}
    function plan(slots,round,old) {
      paintBase();
      for(const [i,lane] of LANES.entries()) {
        const type=round.groups.find(group=>group.slice(2).includes(i))[1];
        EnemyArt.preview(c,type,80,lane.doorY+11,32);
        EnemyArt.preview(c,type,151,lane.doorY+13,26);
      }
      slots.forEach((key,i)=>{
        const x=435+110*(i%2),y=ARENA_TOP+49+196*Math.floor(i/2);
        if(key)BuildingArt.preview(c,key,BUILD_DEFS[key],x,y);
        else if(old?.plan[i]){
          const ghost=old.plan[i];
          c.save();c.globalAlpha=.18;BuildingArt.preview(c,ghost,BUILD_DEFS[ghost],x,y);c.restore();
        }
      });
      doors([doorLife,doorLife,doorLife],old?.damage);
    }
    let time=0,step=0;
    const drawer={
      tower(b,stats){BuildingArt.draw(c,b,stats,time,step,{motion});},
      enemy(e){
        c.save();
        const factor=Math.max(1,20/e.r);
        c.translate(e.x,e.y);c.scale(factor,factor);c.translate(-e.x,-e.y);
        EnemyArt.draw(c,e,time,step,{motion,flash:0});c.restore();
        const y=e.y-Math.max(20,e.r)-9;
        c.fillStyle='#071821';c.fillRect(e.x-19,y-1,38,7);
        c.fillStyle='#f2bc95';c.fillRect(e.x-18,y,36*e.hp/e.maxHp,4);
        if(e.shield>0){
          c.fillStyle='#83ebf2';c.fillRect(e.x-18,y-6,36*e.shield/e.shieldMax,4);
        }
      },
      shot(b){
        c.fillStyle=b.color||'#f6db9e';c.beginPath();c.arc(b.x,b.y,4.5,0,Math.PI*2);c.fill();
      },
      effect(f){
        if(f.type==='impact' && motion && Accessibility.flash!=='off')BuildingArt.impact(c,f);
        if(f.type!=='laser' && f.type!=='arc')return;
        const arc=f.type==='arc';
        c.save();c.globalAlpha=Math.min(1,f.life/f.maxLife+.3);
        line(c,f.x,f.y,f.x2,f.y2,arc?'#c6a4f8':'#f59696',motion?5:3);
        line(c,f.x,f.y,f.x2,f.y2,'#fff5cd',1.5);c.restore();
      },
    };
    function live(battle,s,echo) {
      paintBase();
      step=Math.max(0,Math.min(.12,s.time-time));time=s.time;
      battle.draw(drawer);doors(s.hp,echo);
      if(s.left>0){
        c.fillStyle=s.spent==='freeze'?'#55bff833':'#f4a34a22';
        c.fillRect(0,ARENA_TOP,600,490);
      }
    }
    return {plan,live,clear(){map.width=base.width=0;map.height=base.height=0;}};
  }
  return {open};
})();
