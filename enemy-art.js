// Original rain-night bestiary. Cached vector bodies; presentation never writes to enemies.
const EnemyArt = (() => {
  const TAU = Math.PI * 2, cache = new Map(), active = new Map(), deaths = [];
  const LIMIT = 64, INK = '#09131f', BONE = '#d7d1bc', METAL = '#52616e';
  let builds = 0, bytes = 0, gameRef = null, lastUse = 0, observation = 0;
  const still = {motion:false};
  const clamp01 = n => Math.max(0, Math.min(1, n));
  function mix(a, b, t) {
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const x = rgb(a), y = rgb(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function path(c, points, fill, stroke = INK, width = 1.6) {
    c.beginPath(); points.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
  }
  function oval(c, x, y, rx, ry, fill, stroke) {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.4; c.stroke(); }
  }
  function line(c, x, y, ex, ey, color = BONE, width = 1.5) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  function arc(c, x, y, r, a, b, color, width = 1.5) {
    c.beginPath(); c.arc(x, y, r, a, b); c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  function plate(c, x, y, w, h, fill = METAL) {
    path(c, [[x+4,y],[x+w-4,y],[x+w,y+4],[x+w,y+h-4],[x+w-4,y+h],[x+4,y+h],[x,y+h-4],[x,y+4]], fill);
    path(c,[[x+4,y+1],[x+w-4,y+1],[x+w-7,y+4],[x+4,y+4],[x+2,y+h-5],[x+1,y+4]],mix(fill,BONE,.38),null);
    path(c,[[x+w-3,y+5],[x+w-1,y+4],[x+w-1,y+h-5],[x+w-5,y+h-1],[x+5,y+h-1],[x+7,y+h-4],[x+w-5,y+h-4]],mix(fill,INK,.48),null);
    if(w>=28&&h>=20){
      line(c,x+7,y+7,x+w-7,y+7,mix(fill,INK,.38),1);
      for(const dx of [6,w-6]){oval(c,x+dx,y+6,1.4,1.4,INK);oval(c,x+dx-.3,y+5.7,.65,.65,BONE);}
    }
  }
  function eye(c, x, y, r, color) {
    path(c, [[x-r-2,y],[x-r*.4,y-r*.8],[x+r*.45,y-r*.7],[x+r+2,y],[x+r*.4,y+r*.72],[x-r*.45,y+r*.65]],mix(color,INK,.8));
    path(c, [[x-r,y],[x-r*.35,y-r*.6],[x+r*.45,y-r*.5],[x+r,y],[x+r*.3,y+r*.55],[x-r*.45,y+r*.45]], BONE);
    path(c,[[x-r+1,y],[x-r*.35,y-r*.6],[x+r*.45,y-r*.5],[x+r-1,y],[x+r*.3,y-r*.18],[x-r*.4,y-r*.25]],'#9eaaad',null);
    oval(c,x,y,r*.42,r*.62,mix(color,INK,.28),INK);oval(c,x-.5,y-.8,r*.27,r*.46,color);
    line(c,x,y-r*.36,x,y+r*.36,INK,Math.max(1.5,r*.16));
    oval(c,x-r*.13,y-r*.25,Math.max(.65,r*.09),Math.max(.8,r*.13),'#f4ead0');
  }
  function mask(c, x, y, r, color, long = false) {
    path(c, [[x-r,y-r*.65],[x-r*.45,y-r],[x+r*.6,y-r],[x+r,y-r*.4],[x+r*.65,y+r*.65],[x,y+r*(long?1.5:1)],[x-r*.75,y+r*.5]], BONE);
    path(c,[[x+r*.16,y-r*.95],[x+r*.6,y-r],[x+r,y-r*.4],[x+r*.65,y+r*.65],[x,y+r*(long?1.5:1)],[x+r*.04,y+r*.1]],'#9ca5a5',null);
    path(c,[[x-r*.88,y-r*.6],[x-r*.43,y-r*.85],[x-r*.5,y-r*.35],[x-r*.72,y+r*.26]],'#eee5cb',null);
    path(c,[[x-r*.78,y-r*.26],[x-r*.18,y-r*.16],[x-r*.06,y+r*.18],[x-r*.56,y+r*.14]],INK,null);
    path(c,[[x+r*.06,y+r*.18],[x+r*.18,y-r*.16],[x+r*.78,y-r*.26],[x+r*.56,y+r*.14]],INK,null);
    line(c,x-r*.6,y-r*.12,x-r*.12,y+r*.03,INK,2.7);
    line(c,x+r*.12,y+r*.03,x+r*.6,y-r*.12,INK,2.7);
    oval(c,x-r*.33,y-r*.03,1.2,1.2,color); oval(c,x+r*.33,y-r*.03,1.2,1.2,color);
    line(c,x+1,y-r*.8,x-r*.1,y-r*.15,'#857d7a',1);
    line(c,x-r*.1,y-r*.15,x+r*.3,y+r*.58,'#857d7a',1);
    line(c,x-r*.22,y+r*.58,x+r*.2,y+r*.61,INK,1.4);
    if(long)line(c,x-.5,y+r*.7,x-.5,y+r*1.15,'#666f77',1);
  }
  function cloak(c, color, width = 22, length = 29) {
    path(c, [[-width,24],[-width*.7,-12],[-8,-29],[9,-30],[width*.8,-12],[width,length],[11,length-5],[3,length],[0,length-7],[-10,length-1]], color);
    path(c, [[-7,-22],[-13,21],[-3,17],[3,25],[9,-20]], mix(color,INK,.35), null);
    line(c,-width*.7,-8,-width+3,19,mix(color,BONE,.35),1);
    path(c,[[-9,-27],[-width*.58,-10],[-4,-4],[1,2],[width*.57,-11],[9,-28],[5,-13],[-3,-11]],mix(color,BONE,.16),INK,1);
    path(c,[[width*.65,-5],[width-2,length-3],[11,length-7],[8,4]],mix(color,INK,.38),null);
    line(c,-width+4,length-5,-13,length-9,mix(color,BONE,.25),1);
    line(c,10,6,14,length-7,mix(color,BONE,.18),1);
  }
  function legs(c, n, color, spread = 33) {
    for (let i=0;i<n;i++) for (const s of [-1,1]) {
      const y=-13+i*11;
      line(c,s*11,y,s*spread,y-9,color,3); line(c,s*spread,y-9,s*(spread+5),y+8,INK,4);
      line(c,s*spread,y-9,s*(spread+5),y+8,color,1.7);
    }
  }
  function wings(c, color, owl = false) {
    for (const s of [-1,1]) path(c, [[s*7,-12],[s*25,-29],[s*44,-17],[s*34,-4],[s*39,10],[s*24,5],[s*21,18],[s*11,11]], color);
    for (const s of [-1,1]) {
      path(c,[[s*11,-10],[s*25,-25],[s*40,-17],[s*29,-11],[s*21,12]],mix(color,INK,.32),null);
      for(let i=0;i<3;i++) {
        line(c,s*12,-10,s*(25+i*5),-14+i*7,owl?BONE:mix(color,BONE,.4),1);
        if(owl)path(c,[[s*(20+i*5),-13+i*6],[s*(31+i*3),-12+i*6],[s*(26+i*3),-5+i*6]],mix(color,BONE,.32),INK,.7);
      }
      line(c,s*9,-13,s*25,-27,mix(color,BONE,.55),1.5);
    }
  }
  function horns(c, color, height = 36) {
    for(const s of [-1,1]) path(c, [[s*8,-20],[s*16,-height],[s*24,-height-2],[s*17,-height+11],[s*20,-17]],color);
  }
  // These three silhouettes used to read as small spoked discs. Keep their
  // identifying voids open at forecast size: jaws, rail, and three bells.
  // Everything here is part of a cached texture, not a live particle layer.
  function abyssMaw(c,color,phase){
    const deep=mix(color,INK,.6),hide=mix(color,'#373345',.42),rim='#b199dc';
    const jaw=phase*2;
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      // Two curling hooks, with air between the hook and the upper jaw.
      path(c,[[11,-24],[23,-40],[37,-44],[48,-39],[52,-28],[47,-18],[39,-17],
        [35,-23],[41,-23],[43,-29],[37,-33],[30,-29],[25,-14]],hide,INK,2.8);
      path(c,[[18,-27],[25,-38],[36,-42],[46,-37],[49,-29],[43,-35],[34,-37],[24,-24]],rim,null);
      line(c,45,-28,42,-20,'#d3adcb',2);
      // The lower pair trails down, unlike the radial limbs of the old seal.
      path(c,[[22,-5],[35,3],[41,19],[48,22],[54,15],[53,29],[44,36],[34,31],
        [29,21],[28,32],[21,42],[17,28]],deep,INK,2.3);
      path(c,[[27,2],[33,6],[38,23],[45,28],[52,21],[48,31],[41,31],[33,26],[30,16]],'#8767b0',null);
      for(const [x,y] of [[31,9],[34,17],[38,25]])oval(c,x,y,1.9,2,'#d0a5ac',deep);
      if(phase>0)path(c,[[31,-7],[39,-12],[41,3],[50,0],[44,10],[33,5]],hide,rim,1.3);
      c.restore();
    }
    path(c,[[-30,-8],[-22,-28],[-10,-35],[0,-31],[10,-35],[22,-28],[30,-8],
      [25,16],[15,33],[0,43],[-15,33],[-25,16]],hide,rim,1.6);
    path(c,[[-26,-10],[-16,-24],[0,-20],[16,-24],[26,-10],[20,16],[0,38],[-20,16]],'#843e69',deep,2);
    path(c,[[-23,-9],[-13,-17],[0,-16],[13,-17],[23,-9],[17,15],[0,32],[-17,15]],'#090d1d',INK);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      path(c,[[8,-17],[16,-22],[22,-14],[12,7-jaw]],'#fff0c8',INK,1.8);
      path(c,[[16,-20],[21,-14],[12,6-jaw]],'#b59c97',null);
      path(c,[[1,-18],[8,-16],[5,-8]],BONE,INK,1);
      path(c,[[17,15],[23,1],[15,8]],'#d2b3af',INK,1);
      path(c,[[4,30],[10,11+jaw],[16,22]],BONE,INK,1.4);
      line(c,23,-14,28,-5,rim,2);
      if(phase>1)path(c,[[20,20],[15,36],[8,46],[26,35]],'#e4caa5',INK,1.5);
      c.restore();
    }
    eye(c,0,-27,10,color);
    if(phase>1){
      line(c,-2,-36,-5,-43,'#e8cba8',2);line(c,2,-36,5,-43,'#e8cba8',2);
    }
  }
  function machineCore(c,color,phase){
    const shell=mix(color,'#537384',.42),steel='#a6c8d0',cold='#84edea',dark='#142532';
    // A wide H profile: separated heat sinks and a horizontal luminous slit.
    plate(c,-44,-11,88,22,dark);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      for(const y of [-6,0,6])line(c,20,y,43,y,y?'#ab8862':cold,2);
      plate(c,34,-32,18,64,shell);
      path(c,[[35,-29],[40,-35],[49,-35],[53,-28],[52,-18],[34,-18]],'#586675',INK,2);
      line(c,37,-21,49,-21,steel,2.3);
      plate(c,37,-14,13,28,dark);
      for(const y of [-9,-3,3,9])line(c,40,y,47,y,phase>1?'#ffb676':steel,2.6);
      path(c,[[35,18],[52,18],[52,29],[47,34],[38,34],[34,27]],'#3d5866',INK,2);
      line(c,36,21,49,21,'#c7945d',2);
      if(phase>0){
        path(c,[[30,-22],[29,-34],[40,-42],[46,-41],[39,-33],[38,-25]],'#c88d59',INK,2);
        line(c,31,-33,39,-39,'#ffdf9f',1.5);
      }
      if(phase>1)path(c,[[37,22],[51,22],[46,28],[36,28]],'#f5be70',INK,1.4);
      c.restore();
    }
    path(c,[[-25,-14],[-14,-26],[14,-26],[25,-14],[25,14],[14,26],[-14,26],[-25,14]],shell,INK,3);
    path(c,[[-24,-14],[-13,-25],[13,-25],[24,-14],[11,-18],[-11,-18]],steel,null);
    path(c,[[-22,12],[-13,22],[13,22],[22,12],[9,15],[-9,15]],'#b68759',null);
    plate(c,-23,-13,46,26,dark);
    line(c,-19,0,19,0,'#122332',11);
    line(c,-19,0,19,0,cold,4);
    path(c,[[-12,0],[0,-13],[12,0],[0,13]],'#244756',INK,2);
    path(c,[[-7,0],[0,-9],[7,0],[0,9]],phase>1?'#ffd18d':cold,steel,1.5);
    line(c,-3,0,3,0,INK,2.5);
    for(const x of [-9,0,9])line(c,x,-21,x+2,-17,dark,2.2);
  }
  function toll(c,x,y,active=false){
    c.save();c.translate(x,y);
    line(c,0,x?-7:-10,0,2,'#efc48a',2);
    path(c,[[-9,12],[-6,7],[-5,1],[0,-2],[5,1],[6,7],[9,12]],active?'#fff2bc':'#bb7a45',INK,2);
    path(c,[[-6,9],[-4,2],[0,0],[1,9]],active?'#fffadd':'#f6ca83',null);
    line(c,-8,11,8,11,active?'#fffdf0':'#efb875',2);
    oval(c,0,14,2.4,2.2,active?'#fffdf0':'#d89654',INK);
    if(active)for(const s of [-1,1]){
      line(c,s*8,5,s*12,1,INK,4);line(c,s*8,5,s*12,1,'#fff1b7',2.2);
      line(c,s*10,10,s*13,10,'#fff1b7',2);
    }
    c.restore();
  }
  function finalClock(c,color,phase){
    const brass='#e0b271',dark='#491e30',red=mix(color,'#b45a53',.35);
    // An open belfry above, a single scarlet eye and three pendants below.
    arc(c,0,-3,38,Math.PI,TAU,INK,10);arc(c,0,-3,38,Math.PI,TAU,brass,5);
    arc(c,0,-3,32,3.22,TAU-.08,'#985f4f',1.8);
    path(c,[[0,-46],[7,-40],[0,-29],[-7,-40]],'#f8dba3',INK,1.8);
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      line(c,29,-22,44,-22,brass,2.5);
      line(c,44,-22,44,-6,'#b68a56',2.3);
      path(c,[[38,-7],[44,-14],[50,-7],[44,3]],red,brass,1.4);
      for(const a of [.15,.45,.93,1.18])line(c,35*Math.cos(a),-3-35*Math.sin(a),40*Math.cos(a),-3-40*Math.sin(a),dark,2);
      if(phase>0)path(c,[[37,-22],[48,-30],[47,-19],[40,-14]],red,brass,1.6);
      if(phase>1)path(c,[[18,-36],[23,-43],[31,-42],[28,-31]],brass,INK,1.8);
      c.restore();
    }
    path(c,[[-32,-4],[-16,-21],[0,-25],[16,-21],[32,-4],[26,12],[0,22],[-26,12]],dark,INK,3);
    path(c,[[-29,-6],[-17,-20],[0,-25],[17,-20],[29,-6],[13,-16],[-13,-16]],red,brass,1.5);
    eye(c,0,-2,28,color);
    for(const s of [-1,1]){
      path(c,[[s*3,19],[s*20,13],[s*36,10],[s*51,10],[s*44,17],[s*17,18]],dark,INK,2);
      line(c,s*3,19,s*45,15,brass,2.4);
      if(phase>2)path(c,[[s*23,13],[s*35,1],[s*39,11],[s*54,4],[s*49,14]],red,brass,1.8);
    }
    for(const i of [-1,0,1])toll(c,i*34,i?22:28);
    if(phase>2)path(c,[[0,13],[6,20],[0,27],[-6,20]],'#ffcf84',INK,1.5);
  }
  function body(c, id, color, phase) {
    const skin = mix(color,'#34404c',.58), light = mix(color,BONE,.42), deep = mix(color,INK,.62);
    c.lineJoin='round'; c.lineCap='round';
    switch(id) {
      case 'grunt': cloak(c,skin,20,26);mask(c,0,-8,12,color,true);line(c,-12,18,-20,26,light,2);break;
      case 'sprinter':
        path(c,[[-33,6],[-22,-13],[4,-20],[27,-10],[36,0],[19,6],[11,22],[-2,14],[-23,20]],skin);
        for(const x of [-18,0,15])path(c,[[x,5],[x+11,9],[x-1,30],[x-7,28]],deep);
        path(c,[[12,-14],[18,-31],[24,-17],[35,-10],[35,0],[19,5]],light);eye(c,24,-8,6,color);
        path(c,[[-25,-7],[0,-16],[15,-8],[-4,-4]],deep,null);line(c,23,3,34,1,INK,2);line(c,29,2,28,7,BONE,1.5);break;
      case 'brute':
        for(const s of [-1,1]){plate(c,s<0?-35:18,-16,18,39,deep);plate(c,s<0?-25:8,17,17,16,skin);}
        plate(c,-23,-20,46,45,skin);plate(c,-14,-29,28,23,light);line(c,-10,-17,10,-17,color,4);line(c,-5,-4,-5,18,BONE);line(c,5,-4,5,18,BONE);break;
      case 'phantom': case 'wraith':
        path(c,[[-28,29],[-19,0],[-23,-12],[-10,-32],[11,-34],[23,-15],[19,6],[29,31],[11,22],[7,37],[-4,24],[-15,32]],deep);
        path(c,[[-12,-23],[-15,16],[-4,9],[4,27],[11,10],[12,-20]],skin,null);mask(c,0,-13,id==='wraith'?8:13,light,true);
        if(id==='wraith')for(const x of [-23,19]){line(c,x,-2,x*1.45,26,light,2);for(let i=0;i<3;i++)oval(c,x*1.45,16+i*6,2.5,3,deep,light);}
        else {line(c,-14,8,-21,24,light,1.5);line(c,13,5,21,20,light,1.5);}break;
      case 'bomber':
        line(c,-8,-26,-8,-35,light,3);arc(c,0,-28,10,Math.PI,TAU,light,2);plate(c,-22,-21,44,48,deep);
        oval(c,0,2,15,19,color,light);for(const x of [-16,-7,7,16])line(c,x,-18,x,24,METAL,3);
        path(c,[[-6,4],[0,-12],[8,5],[0,15]],BONE,null);plate(c,-25,22,50,7,METAL);line(c,-16,-23,16,-23,BONE,1);break;
      case 'healer':
        for(let i=0;i<6;i++){c.save();c.rotate(i*TAU/6);path(c,[[9,-6],[29,-11],[34,0],[25,10],[9,6]],skin);c.restore();}
        oval(c,0,0,17,21,deep,light);eye(c,0,-2,12,color);line(c,-4,14,4,14,light,2);
        for(const s of [-1,1])line(c,s*13,12,s*23,22,light,2);break;
      case 'splitter': case 'weaver':
        legs(c,id==='weaver'?4:3,light,33);oval(c,0,11,id==='weaver'?18:22,20,skin,light);
        if(id==='weaver'){path(c,[[0,-30],[17,-8],[0,13],[-17,-8]],BONE);for(const x of [-8,0,8])line(c,x,-12,x,9,deep);for(const y of [2,10,18])arc(c,0,y,12,-.3,Math.PI+.3,light,1);}
        else {mask(c,-8,-13,10,color);mask(c,9,-10,10,color);line(c,0,-8,0,26,INK,2);}break;
      case 'bulwark':
        cloak(c,deep,24,28);mask(c,9,-20,9,color);path(c,[[-32,-18],[-7,-28],[17,-17],[14,18],[-8,33],[-30,18]],skin);
        path(c,[[-24,-13],[-9,-19],[8,-12],[6,13],[-8,23],[-23,13]],deep,light);line(c,-20,-3,2,-3,color,3);
        path(c,[[-24,-13],[-9,-19],[-8,23],[-23,13]],mix(skin,BONE,.23),null);line(c,-8,-18,-8,22,light,1.5);for(const y of [-12,13])oval(c,-20,y,1.5,1.5,BONE);break;
      case 'flier': case 'owl':
        wings(c,skin,id==='owl');oval(c,0,2,id==='owl'?15:10,25,deep,light);
        if(id==='owl'){path(c,[[-17,-26],[-9,-17],[9,-17],[17,-26],[14,3],[0,13],[-14,3]],light);eye(c,-7,-7,6,color);eye(c,7,-7,6,color);path(c,[[-3,0],[3,0],[0,7]],'#b5a078');}
        else {horns(c,light,27);mask(c,0,-11,9,color);path(c,[[-6,22],[0,35],[6,22]],skin);}break;
      case 'summoner': case 'necromancer':
        cloak(c,deep,id==='necromancer'?24:20,32);mask(c,-3,-13,10,color,true);
        line(c,26,-35,22,34,BONE,3);arc(c,27,-28,10,-2.8,2.8,light,2);oval(c,27,-28,4,5,color);
        if(id==='necromancer'){for(let i=0;i<4;i++)line(c,-11,-1+i*6,7,1+i*6,BONE,1.8);horns(c,BONE,34);}
        else for(const [x,y]of [[-28,-20],[-29,8],[13,-34]])path(c,[[x,y-5],[x+4,y],[x,y+5],[x-4,y]],color,light);break;
      case 'berserker':
        path(c,[[-34,24],[-31,-6],[-19,-21],[18,-22],[32,-3],[35,28],[20,17],[10,27],[-12,26],[-22,15]],skin);
        for(const s of [-1,1])for(let i=0;i<3;i++)line(c,s*(27+i*3),9,s*(29+i*3),30,light,2);
        horns(c,BONE);mask(c,0,-11,13,color);path(c,[[-7,5],[0,17],[7,5]],color);break;
      case 'vampire':
        path(c,[[-35,-27],[-22,-4],[-31,29],[0,19],[32,29],[21,-3],[35,-27],[9,-13],[-9,-13]],deep,light);
        mask(c,0,-12,11,color,true);for(const x of [-5,5])path(c,[[x-2,0],[x+2,0],[x,10]],BONE);oval(c,0,12,4,6,color);break;
      case 'reflector':
        path(c,[[0,-35],[26,-23],[31,14],[0,34],[-30,16],[-25,-21]],'#697986',light);
        path(c,[[0,-27],[18,-17],[22,11],[0,25],[-21,12],[-18,-15]],'#b2c3ca',BONE);
        path(c,[[0,-27],[-18,-15],[-10,15],[0,25],[2,-5]],'#5c7183',null);line(c,-16,-15,17,10,'#eef0de',2);eye(c,2,-1,8,'#9a7fa6');break;
      case 'thief':
        oval(c,-8,9,23,23,deep,light);path(c,[[-18,-18],[4,-30],[25,-14],[20,16],[5,22],[-7,10]],skin);
        mask(c,12,-7,10,color,true);line(c,-21,10,-35,23,BONE,3);oval(c,-26,-8,8,10,'#bba477',INK);line(c,-26,-13,-26,-3,deep,2);break;
      case 'chronos':
        plate(c,-23,-31,46,8,skin);plate(c,-23,24,46,8,skin);
        path(c,[[-17,-23],[17,-23],[6,-2],[17,23],[-17,23],[-6,-2]],'#677584',light);
        path(c,[[-13,-18],[13,-18],[0,0]],color,null);path(c,[[-12,20],[0,8],[12,20]],BONE,null);
        for(const s of [-1,1]){line(c,s*22,-22,s*22,23,light,3);line(c,s*19,-19,s*19,20,deep,1);}
        line(c,0,4,0,13,color,1.5);for(const [x,y]of [[-8,17],[5,19],[0,14]])oval(c,x,y,.8,.8,light);eye(c,0,0,7,color);break;
      case 'nullifier':
        for(let i=0;i<7;i++){c.save();c.rotate(i*TAU/7);path(c,[[18,-9],[31,-12],[36,0],[28,12],[17,8]],skin,light);c.restore();}
        oval(c,0,0,19,23,INK,light);line(c,-15,19,16,-20,color,4);break;
      case 'colossus':
        for(const s of [-1,1]){plate(c,s<0?-37:20,-12,17,42,skin);plate(c,s<0?-23:6,19,17,20,deep);}
        plate(c,-25,-27,50,50,'#6f7574');plate(c,-16,-36,32,25,light);line(c,-9,-23,9,-23,color,4);
        for(let i=0;i<3;i++)plate(c,-15,-4+i*9,30,6,deep);line(c,-17,-12,-6,15,'#c4c0a9');
        path(c,[[9,-13],[3,-3],[12,5],[5,15]],null,INK,2);line(c,10,-13,5,-3,light,1);for(const s of [-1,1])oval(c,s*28,0,3,4,deep,light);break;
      case 'saboteur':
        legs(c,2,light,28);plate(c,-21,-17,42,38,skin);mask(c,0,-14,10,color);
        for(const s of [-1,1]){line(c,s*17,-4,s*33,-27,BONE,4);line(c,s*33,-27,s*39,-24,light,2);line(c,s*33,-27,s*29,-36,light,2);}break;
      case 'adaptive':
        for(let i=0;i<7;i++){const a=i*TAU/7;path(c,[[0,0],[Math.cos(a)*31,Math.sin(a)*31],[Math.cos(a+.7)*22,Math.sin(a+.7)*22]],i%2?deep:skin,light);}
        eye(c,0,-2,14,color);path(c,[[-12,16],[0,32],[11,17]],light);break;
      case 'brood':
        legs(c,3,light,32);oval(c,0,10,26,26,skin,light);oval(c,0,-17,13,13,deep,light);
        for(const [x,y]of [[-13,4],[8,-1],[0,15],[14,19],[-13,22]]){oval(c,x,y,7,9,mix(color,BONE,.55),INK);oval(c,x-2,y-3,2,3,BONE);arc(c,x,y,5,0,2,deep,1);}
        eye(c,0,-18,9,color);break;
      case 'digger':
        oval(c,0,10,27,18,deep);for(let i=0;i<5;i++)path(c,[[-25+i*11,5],[-18+i*10,-25],[-8+i*10,6]],skin,light);
        path(c,[[14,-8],[36,2],[16,15]],BONE);line(c,22,-2,20,10,deep);eye(c,8,-3,6,color);break;
      case 'emp':
        plate(c,-18,-10,36,36,skin);oval(c,0,-15,14,17,deep,light);eye(c,0,-15,10,color);
        for(const s of [-1,1]){line(c,s*12,-24,s*27,-35,light,2);oval(c,s*27,-35,4,4,color);arc(c,s*24,5,11,-2,1.8,light,2);}
        for(const y of [5,11,17])line(c,-10,y,10,y,INK,2);line(c,-9,24,8,24,light,1);break;
      case 'mimic':
        cloak(c,deep,28,28);mask(c,-11,-7,16,color);c.save();c.rotate(.3);mask(c,13,0,15,mix(color,BONE,.6),true);c.restore();
        path(c,[[-10,13],[0,30],[12,12]],skin);break;
      case 'juggernaut':
        for(const s of [-1,1]){plate(c,s<0?-36:19,-18,17,49,deep);for(let i=0;i<6;i++)line(c,s*21,-12+i*7,s*33,-12+i*7,light,2);}
        plate(c,-24,-22,48,45,skin);plate(c,-16,-31,32,20,METAL);line(c,-10,-21,10,-21,color,5);
        for(let i=0;i<3;i++)line(c,-13,1+i*5,13,1+i*5,INK,2);break;
      case 'swarm':
        for(const [x,y,r]of [[-16,-9,11],[15,-3,12],[0,15,13]]){oval(c,x,y,r,r*1.2,skin,light);eye(c,x,y-3,r*.65,color);line(c,x-r,y+4,x-r-5,y+9,light);line(c,x+r,y+4,x+r+5,y+9,light);}break;
      case 'leech':
        for(let i=5;i>=0;i--)oval(c,Math.sin(i*.8)*13,i*9-23,13-i,11-i*.5,i%2?skin:deep,light);
        oval(c,0,-24,13,11,INK,light);for(let i=0;i<5;i++){const a=i*TAU/5;path(c,[[Math.cos(a)*12,Math.sin(a)*10-24],[Math.cos(a+.2)*5,Math.sin(a+.2)*4-24],[Math.cos(a+.5)*12,Math.sin(a+.5)*10-24]],BONE);}break;
      case 'warden':
        path(c,[[0,-36],[27,-14],[25,21],[0,36],[-25,21],[-27,-14]],deep,light);eye(c,0,-4,23,color);
        for(const s of [-1,1])path(c,[[s*24,-13],[s*38,0],[s*25,26],[s*16,18]],skin,light);break;
      case 'reaper':
        cloak(c,deep,22,34);mask(c,-3,-14,9,color,true);line(c,20,-30,26,35,BONE,3);
        path(c,[[20,-31],[4,-37],[-20,-31],[-35,-14],[-20,-20],[3,-21],[22,-23]],light);line(c,-8,12,13,7,color,2);break;
      case 'frostbane':
        path(c,[[-34,10],[-25,-6],[-5,-12],[14,-26],[27,-15],[38,-4],[26,7],[15,12],[8,30],[0,17],[-17,26],[-24,15]],skin,light);
        for(const x of [-20,-9,1])path(c,[[x,-7],[x+5,-28],[x+11,-9]],BONE);eye(c,21,-8,7,color);path(c,[[24,4],[29,4],[26,14]],BONE);break;
      case 'rustbug':
        legs(c,3,'#b59e6a',31);for(let i=0;i<8;i++){c.save();c.rotate(i*TAU/8);plate(c,19,-5,12,10,skin);c.restore();}
        oval(c,0,0,25,27,deep,light);plate(c,-16,-18,32,38,skin);eye(c,0,-7,11,color);line(c,-9,9,9,9,BONE,2);
        for(const s of [-1,1]){arc(c,s*19,1,3,0,TAU,'#ad8a57',1.5);line(c,s*21,-12,s*25,-8,INK,2);}line(c,-8,14,8,14,INK,1);break;
      case 'echo':
        path(c,[[-23,-21],[0,-32],[25,-18],[32,12],[9,31],[-22,25]],skin,light);
        for(let i=0;i<4;i++)oval(c,0,-6+i*7,19-i*2,7,deep,light);eye(c,0,-17,9,color);break;
      case 'lord': case 'boss':
        cloak(c,deep,35,42);horns(c,light,48);mask(c,0,-8,20,color,true);
        path(c,[[-18,-26],[-20,-44],[-8,-34],[0,-47],[9,-34],[23,-44],[18,-24]],'#b39a70');
        for(const s of [-1,1]){path(c,[[s*25,-9],[s*48,9],[s*43,33],[s*32,19],[s*21,27]],skin,light);line(c,s*27,-7,s*39,24,'#b39a70',2);}
        path(c,[[-22,10],[0,26],[22,10],[15,30],[0,37],[-15,30]],'#82745f',BONE,1);eye(c,0,17,10,color);oval(c,0,-38,3,4,color,BONE);break;
      case 'abyss': return abyssMaw(c,color,phase);
      case 'machine': return machineCore(c,color,phase);
      case 'void':
        for(const s of [-1,1])path(c,[[s*6,-43],[s*35,-31],[s*46,-3],[s*34,28],[s*11,44],[s*24,14],[s*19,-10]],skin,light);
        for(const s of [-1,1]){path(c,[[s*12,-37],[s*31,-28],[s*39,-3],[s*29,23],[s*22,29],[s*29,8],[s*27,-13]],deep,null);line(c,s*29,-20,s*34,-5,light,1.5);}
        cloak(c,INK,19,28);mask(c,0,-4,12,'#b39ccd',true);for(const [x,y]of [[-40,33],[38,-37],[-16,-46]])path(c,[[x,y-8],[x+5,y],[x,y+9],[x-5,y]],light);break;
      case 'final': return finalClock(c,color,phase);
      default: cloak(c,skin);mask(c,0,-8,12,color);
    }
    // Phase scars stay on each creature's armour, never across its face.
    if(phase>0&&(id==='lord'||id==='boss')){
      for(const s of [-1,1]){
        path(c,[[s*24,-8],[s*45,8],[s*39,15],[s*31,8]],'#cfac71',INK,1.8);
        path(c,[[s*25,-4],[s*38,7],[s*31,7]],deep,null);
        if(phase>1){
          path(c,[[s*22,-8],[s*33,-21],[s*34,-9],[s*46,-8],[s*39,3]],deep,'#ebbc7b',1.8);
          line(c,s*20,29,s*30,36,'#eebb7b',2);
        }
      }
    }
    if(phase>0&&id==='void'){
      for(const s of [-1,1]){
        path(c,[[s*22,-20],[s*33,-7],[s*26,17],[s*26,-5]],'#b7a8dc',INK,1.2);
        if(phase>1){
          path(c,[[s*26,-9],[s*48,-29],[s*42,-9],[s*32,4]],deep,'#aa9cc9',1.5);
          path(c,[[s*32,7],[s*44,25],[s*32,21],[s*22,34]],'#9d8fbe',INK,1.5);
        }
      }
    }
  }
  // Read the real warning. These inlaid marks have no timer, pulse or
  // direction of their own, and disappear as soon as the warning is gone.
  function windup(c,id,beat){
    c.lineJoin='round';c.lineCap='round';
    if(id==='final'){
      const i=beat-1;
      toll(c,i*34,i?22:28,true);
    }else if(id==='machine'){
      line(c,-23,0,23,0,INK,9);line(c,-22,0,22,0,'#e3ffff',4);
      for(const s of [-1,1])line(c,s*17,-6,s*17,6,'#fff6dc',2.6);
    }else if(id==='abyss'){
      for(const s of [-1,1]){
        path(c,[[s*16,-4],[s*3,7],[s*16,18],[s*16,11],[s*10,7],[s*16,3]],'#ffecb5',INK,1.5);
      }
      oval(c,0,7,2.4,2.4,'#fff7da');
    }else if(id==='lord'){
      for(const s of [-1,1]){
        line(c,s*5,21,s*21,11,INK,6);line(c,s*5,21,s*21,11,'#ffe29a',3);
        line(c,s*10,27,s*23,19,'#ffe29a',2.2);
      }
    }else if(id==='void'){
      for(const s of [-1,1]){
        line(c,s*19,-18,s*24,-3,'#f0eaff',3);
        line(c,s*24,-3,s*17,16,'#f0eaff',3);
      }
    }
  }
  function sprite(id, color, phase = 0) {
    const key=id+'|'+color+'|'+phase;
    // A warm frame should not delete and reinsert a texture for every enemy.
    // Preserve exact LRU order; scan at most LIMIT entries only on eviction.
    const cached=cache.get(key);
    if(cached){cached.used=++lastUse;return cached;}
    const boss=['lord','boss','abyss','machine','void','final'].includes(id), size=boss?160:112;
    const image=document.createElement('canvas');image.width=image.height=size;
    const c=image.getContext('2d');c.translate(size/2,size/2);body(c,id,color,phase);
    const hit=document.createElement('canvas');hit.width=hit.height=size;
    const h=hit.getContext('2d');h.drawImage(image,0,0);h.globalCompositeOperation='source-in';
    if(boss){
      // Keep the face dark enough to read through hits. The outer shell
      // still takes the existing flash; no animation or damage timing changes.
      const wash=h.createRadialGradient(80,77,8,80,77,44);
      wash.addColorStop(0,'#e8e5d410');wash.addColorStop(.48,'#e8e5d433');wash.addColorStop(1,'#e8e5d4');
      h.fillStyle=wash;
    }else h.fillStyle='#e8e5d4';
    h.fillRect(0,0,size,size);
    const item={image,hit,size,bytes:size*size*8,used:++lastUse};
    while(cache.size && (cache.size>=LIMIT || bytes+item.bytes>8e6)){
      let oldest,stamp=Infinity;
      for(const [k,v] of cache)if(v.used<stamp){stamp=v.used;oldest=k;}
      bytes-=cache.get(oldest).bytes;cache.delete(oldest);
    }
    cache.set(key,item);bytes+=item.bytes;builds++;return item;
  }
  function mark(c, key, x, y, size = 7, color = '#d0b87c') {
    c.save();c.translate(x,y);c.scale(size/8,size/8);c.lineJoin='round';c.lineCap='round';
    switch(key){
      case 'tough':path(c,[[-6,-6],[6,-6],[6,5],[0,9],[-6,5]],null,color,2);line(c,-3,0,3,0,color,2);break;
      case 'swift':path(c,[[-2,-8],[6,-8],[0,0],[5,0],[-5,9],[-1,2],[-6,2]],color,null);break;
      case 'shielded':path(c,[[0,-8],[7,-5],[5,4],[0,9],[-5,4],[-7,-5]],null,color,2);break;
      case 'resist':for(let i=0;i<3;i++)arc(c,0,0,3+i*3,-2.3,1,color,1.4);break;
      case 'vamp':path(c,[[0,-9],[6,1],[4,7],[-4,7],[-6,1]],color);break;
      case 'frenzy':path(c,[[-7,6],[-4,-7],[0,-1],[5,-9],[8,6]],null,color,2);break;
      case 'splitter':line(c,-5,-7,-5,7,color,2);line(c,5,-7,5,7,color,2);line(c,-8,0,8,0,color);break;
      case 'deadly':oval(c,0,1,6,6,color);line(c,0,-5,4,-9,color,2);break;
      case 'regen':line(c,-7,0,7,0,color,3);line(c,0,-7,0,7,color,3);break;
      case 'armored':plate(c,-7,-7,14,14,color);line(c,-3,-3,3,3,INK,2);break;
      case 'burn':path(c,[[-6,5],[-4,-3],[0,0],[2,-9],[7,2],[4,8],[-3,8]],color);break;
      case 'poison':oval(c,-3,0,4,6,color);oval(c,3,0,4,6,color);line(c,-3,7,3,7,color,2);break;
      case 'vuln':path(c,[[0,-8],[7,0],[0,8],[-7,0]],null,color,2);line(c,-3,0,3,0,color);break;
      default:eye(c,0,0,7,color);
    }c.restore();
  }
  function draw(c,e,time,dt,options={}) {
    const id=e.boss?e.bossKey||'lord':e.type, col=e.def.color||'#b28dff', texture=sprite(id,col,e.boss?e.phase||0:0);
    const motion=options.motion!==false, moving=motion && !options.frozen && !(e.stun>0) && (e.state==='walk'||e.state==='room');
    const pulse=moving?Math.sin(time*(e.def.flying?7:8)+(e.wob||0)):0;
    const bob=pulse*(e.def.flying?3.5:1.3), scale=e.r/32;
    c.save();c.globalAlpha=Number.isFinite(e.alpha)?e.alpha:1;
    oval(c,e.x,e.y+e.r*.8,e.r*.8,e.r*.22,'rgba(3,10,16,.46)');
    c.translate(e.x,e.y+bob);c.scale(scale,scale);c.rotate(moving?pulse*.025:0);
    if(e.def.flying && moving){c.save();c.scale(1+Math.sin(time*10)*.035,1);c.drawImage(texture.image,-texture.size/2,-texture.size/2);c.restore();}
    else c.drawImage(texture.image,-texture.size/2,-texture.size/2);
    if(e.hitFlash>0 && options.flash!==0){c.globalAlpha*=Math.min(.65,e.hitFlash*4)*(options.flash==null?1:options.flash);c.drawImage(texture.hit,-texture.size/2,-texture.size/2);}
    if(e.boss && e.encounter?.cast && !options.frozen && typeof enemyCastCue==='function' && enemyCastCue(e)){
      c.globalAlpha=Number.isFinite(e.alpha)?e.alpha:1;
      windup(c,id,e.encounter.cast.beat||0);
    }
    c.restore();
  }
  function observe(c,enemies,time,dt,options={}) {
    if(gameRef!==options.game){active.clear();deaths.length=0;gameRef=options.game;}
    // Keep the last displayed pose per identity, never write to a simulation
    // entity. Only sweep if an old identity was missed (even on equal-size swaps).
    const frame=++observation;
    let live=0;
    for(const e of enemies){
      if(e.dead)continue;
      let state=active.get(e);
      if(!state){state={};active.set(e,state);}
      if(state.seen!==frame)live++;
      state.seen=frame;state.x=e.x;state.y=e.y;state.r=e.r;state.type=e.type;
      state.boss=e.boss;state.bossKey=e.bossKey;state.phase=e.phase;state.def=e.def;
    }
    if(live!==active.size)for(const [entity,state] of active){
      if(state.seen===frame)continue;
      active.delete(entity);
      if(entity.dead && deaths.length<40){
        // This detached snapshot is now the ghost; draw it around its local origin.
        state.originX=state.x;state.originY=state.y;state.x=state.y=state.hitFlash=0;
        state.life=.4;deaths.push(state);
      }
    }
    for(let i=deaths.length-1;i>=0;i--){
      const d=deaths[i];d.life-=dt;
      if(d.life<=0){deaths.splice(i,1);continue;}
      const p=d.life/.4;
      d.alpha=p*.45;
      c.save();c.translate(d.originX,d.originY);
      if(options.motion!==false)c.scale(1+(1-p)*.15,p*.5+.5);
      draw(c,d,time,dt,still);c.restore();
    }
  }
  function preview(c,id,x,y,r=27,phase=0){const def=BOSS_DEFS[id]||ENEMY_DEFS[id]||ENEMY_DEFS.grunt;draw(c,{type:id,boss:!!BOSS_DEFS[id],bossKey:id,def,x,y,r,phase,alpha:1,hitFlash:0,state:'idle'},0,0,{motion:false});}
  return {draw,observe,mark,preview,stats:()=>({entries:cache.size,bytes,builds,limit:LIMIT,deaths:deaths.length,observed:active.size})};
})();
