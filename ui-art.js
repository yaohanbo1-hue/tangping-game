// Code-native brass/ink symbols and portraits. No fonts, network assets or RNG.
const UiArt = (() => {
  const thumbnails = new Map(), glyphs = new Map(), portraits = new Map();
  const paths = {
    lantern:'<path d="M10 6h12l3 22-9 4-9-4 3-22Z"/><path d="M12 6V3h8v3M11 3l1-2h8l1 2M8 12h16M8 27h16M12 13l-2 12m10-12 2 12M11 30h10"/><path d="M16 14c5 6 4 10 0 11-4-1-5-5 0-11Z" fill="currentColor" stroke="none"/><path d="M16 8v2M13 28h6" opacity=".55"/>',
    coin:'<ellipse cx="16" cy="16" rx="11" ry="12"/><ellipse cx="16" cy="16" rx="7" ry="9"/><path d="M16 9v14m-3-11h6m-6 8h6"/>',
    power:'<path d="m18 3-12 16h10l-2 12 13-18H17l1-10Z"/>',
    soul:'<path d="M16 3c-9 7-11 11-9 17 1 5 6 6 5 11l5-4 4 2c0-4 6-7 5-13-1-5-5-9-10-13Z"/><path d="m12 15 2 2m5-3 2 2"/>',
    door:'<path d="M8 30V3h17v27M5 30h23M11 7h11v19H11Z"/><circle cx="19" cy="17" r="1"/>',
    bed:'<path d="M5 10h22v19H5zM8 10V4h16v6M5 16h22M8 7h6m4 0h3M8 29v3m16-3v3"/><path d="m14 20 2-3 3 5h-6l1-2Z"/>',
    wave:'<path d="M4 10c5-7 8 7 13 0s8-2 11 0M4 17c5-7 8 7 13 0s8-2 11 0M4 24c5-7 8 7 13 0s8-2 11 0"/>',
    leaf:'<path d="M16 30V12M16 23C2 23 3 9 3 9c11 0 13 7 13 14Zm0-6C29 17 29 4 29 4 19 4 16 10 16 17Z"/>',
    enemy:'<path d="m9 5 7-3 8 5 4 22-8-4-4 6-5-6-7 4L9 5Z"/><path d="m10 13 4 2m4 0 4-2m-9 8h6"/>',
    research:'<path d="M12 4h8m-6 0v10L6 26c-1 2 1 4 3 4h14c3 0 4-2 3-4l-8-12V4M10 22h13"/><circle cx="16" cy="24" r="1"/>',
    trophy:'<path d="M9 4h14v9c0 10-14 10-14 0V4Zm0 3H4v7l7 4m12-11h5v7l-7 4M16 22v6m-6 2h12"/>',
    chest:'<path d="M4 12c1-12 23-12 24 0v17H4V12Zm0 3h24M10 5v10m12-10v10"/><path d="M13 13h6v8h-6z"/>',
    book:'<path d="M4 5c6-2 10 1 12 3 4-3 8-4 12-3v23c-5-1-9 0-12 2-3-2-7-3-12-2V5Zm12 3v22M8 11h4m8 0h4M8 16h4m8 0h4"/>',
    bag:'<path d="M8 9c0-10 16-10 16 0l3 21H5L8 9Zm3 0h10M8 19h16m-13-6h10v13H11z"/>',
    people:'<circle cx="11" cy="10" r="5"/><path d="M2 29v-6c0-9 18-9 18 0v6M22 5c8 0 8 11 0 11m2 4c5 1 6 5 6 9"/>',
    gem:'<path d="m8 5 16 0 6 9-14 17L2 14l6-9Zm-6 9h28M8 5l8 26L24 5M8 5l8 9 8-9"/>',
    archive:'<path d="M6 3h20v28H6zM3 8h7M3 15h7M3 23h7M14 9h8m-8 6h8m-8 6h5"/>',
    save:'<path d="M5 3h19l4 5v23H4V3h1Zm4 0v9h13V3M9 30V19h14v11M18 6v4"/>',
    shield:'<path d="m16 2 12 5-2 14-10 10L6 21 4 7l12-5Z"/><path d="m10 16 4 5 9-11"/>',
    cross:'<path d="M12 3h8v9h9v8h-9v9h-8v-9H3v-8h9V3Z"/>',
    fire:'<path d="M17 2c0 9-10 10-5 17-7-2-3-7-5-9C-4 25 12 35 22 28c11-8-3-20-5-26Z"/><path d="M16 18c-6 5-4 10 0 11 6-1 6-6 0-11Z"/>',
    frost:'<path d="M16 2v28M4 9l24 14M4 23 28 9M11 5l5 4 5-4M11 27l5-4 5 4M4 14l6-1-1-6M28 18l-6 1 1 6M3 19l7 1-1 6M29 13l-7-1 1-6"/>',
    meteor:'<path d="m5 13 10 5 4 10c-13 8-23-3-14-15ZM11 12 21 2M18 14 28 4M21 21l10-11M6 21h1"/>',
    pulse:'<path d="M2 17h6l4-12 6 23 5-17 3 6h4"/>',
    storm:'<circle cx="16" cy="16" r="5"/><path d="M16 2v5m0 18v5M2 16h5m18 0h5M6 6l4 4m12 12 4 4M6 26l4-4M22 10l4-4"/>',
    target:'<circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="4"/><path d="M16 1v7m0 17v7M1 16h7m17 0h7"/>',
    blade:'<path d="m21 2 9 0-1 9-15 15-8-8L21 2ZM6 18l-3 4 7 7 4-3M3 30l5-5M20 8l4 4"/>',
    clock:'<circle cx="16" cy="17" r="12"/><path d="M16 9v9l7 4M12 1h8M7 5 3 9m22-4 4 4"/>',
    key:'<circle cx="11" cy="11" r="7"/><path d="m16 16 13 13m-6-6 4-4m-8 0 4-4"/>',
    infinity:'<path d="M16 16C6-1-5 20 6 24c8 3 14-19 21-16 11 4 0 25-11 8Z"/>',
    arrow:'<path d="M3 16h25M18 6l10 10-10 10"/>',
    lock:'<path d="M7 13h18v18H7zM11 13V7c0-8 10-8 10 0v6M16 21v4"/>',
    volume:'<path d="M3 12h6l8-8v24l-8-8H3v-8Zm18-2c6 3 6 9 0 12m3-16c10 6 10 14 0 20"/>',
    phone:'<rect x="7" y="2" width="18" height="30" rx="3"/><path d="M12 6h8M8 25h16"/><circle cx="16" cy="29" r=".8" fill="currentColor" stroke="none"/>',
    rotate:'<path d="M7 6a13 13 0 0 1 22 8M7 6V1M7 6h6M25 28A13 13 0 0 1 3 20m22 8v5m0-5h-6"/><rect x="11" y="9" width="10" height="16" rx="1" transform="rotate(30 16 17)"/>',
    fullscreen:'<path d="M3 12V3h9M20 3h9v9M29 22v9h-9M12 31H3v-9M3 3l9 9m8 10 9 9M29 3l-9 9M12 22l-9 9"/>',
    menu:'<path d="M9 8h20M9 17h20M9 26h20"/><circle cx="3" cy="8" r="1" fill="currentColor"/><circle cx="3" cy="17" r="1" fill="currentColor"/><circle cx="3" cy="26" r="1" fill="currentColor"/>',
    build:'<path d="m3 24 5 6L26 7l-7-5-5 7m-4 6-4-4 7-8 5 4M8 30l-6 2 1-8M18 16l11 10-5 5-10-11"/>',
    hand:'<path d="M10 18V7c0-5 5-5 5 0v8-11c0-4 5-4 5 0v11-8c0-4 5-4 5 0v11-5c0-4 5-4 5 0v9c0 10-19 15-23 4l-5-9c-2-4 3-6 5-3l3 4Z"/>',
    close:'<path d="m7 7 18 20M25 7 7 27"/>',
    pause:'<path d="M7 5h6v24H7zM20 5h6v24h-6z"/>',
    play:'<path d="m9 4 20 13L9 30V4Z"/>',
    settings:'<g transform="translate(.5 1) scale(.94)"><path d="m12 2 8 0 1 5 4 3 5-1 2 7-4 3-1 5 2 4-6 4-4-3-5 0-4 3-6-4 2-4-1-5-4-3 2-7 5 1 4-3 1-5Z"/><circle cx="16" cy="17" r="6"/></g>',
  };
  const aliases={gold:'coin',souls:'soul',tech:'research',help:'book',rune:'gem',quest:'archive',skills:'storm',upgrade:'arrow',
    economy:'coin',firepower:'target',vitality:'cross',rapid:'pulse',electric:'power',structure:'shield',ironwall:'door',greed:'coin',mining:'coin',sleep:'bed',focus:'target',
    crit:'blade',harvest:'soul',overload:'power',swift:'clock',runemaster:'gem',fortify:'shield',plunder:'chest',berserk:'fire',thorns:'blade',compound:'coin',critmaster:'target',soulstorm:'storm',overcore:'pulse',annihilation:'meteor',runelord:'gem',fortress:'shield',eternity:'infinity',
    freeze:'frost',overclock:'pulse',mend:'cross',repel:'storm',siphon:'soul',heal:'cross',atkBoost:'blade',slowEnemy:'frost',goldGen:'coin',reveal:'target'};
  function icon(id,extra='') {
    const resolved=aliases[id]||id,key=paths[resolved]?resolved:'research',cacheKey=key+'|'+extra;
    if(!glyphs.has(cacheKey))glyphs.set(cacheKey,'<svg class="ui-glyph '+extra+'" data-symbol="'+key+'" viewBox="0 0 32 34" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false">'+paths[key]+'</svg>');
    return glyphs.get(cacheKey);
  }
  function building(type,branch=null){
    const key='building:'+type+':'+(branch||'');if(thumbnails.has(key))return thumbnails.get(key);
    const def=BUILD_DEFS[type];if(!def||typeof BuildingArt==='undefined')return '';
    // Give a small tile the largest unclipped version of the actual sprite.
    // Raised heads need more top clearance than fixed support buildings.
    const image=document.createElement('canvas'),size=def.tower?88:80;
    image.width=image.height=size;const c=image.getContext('2d');c.translate(size/2,def.tower?53:42);
    const fake={type,def,level:branch?6:1,branch,x:0,y:0,hp:100,maxHp:100,angle:-Math.PI/2,col:0,row:0};
    const stats=branch?Object.assign({},def.stat(6),def.branch[branch].mod(def.stat(6),fake)):def.stat(1);
    BuildingArt.draw(c,fake,stats,0,0,{motion:false});
    const html='<img class="building-portrait" src="'+image.toDataURL()+'" alt="" draggable="false">';thumbnails.set(key,html);return html;
  }
  function enemy(id){
    const key='enemy:'+id;if(thumbnails.has(key))return thumbnails.get(key);
    const image=document.createElement('canvas');image.width=image.height=100;EnemyArt.preview(image.getContext('2d'),id,50,50,26);
    const html='<img class="enemy-portrait" src="'+image.toDataURL()+'" alt="" draggable="false">';thumbnails.set(key,html);return html;
  }
  function character(name){
    const cast={'林小夏':{hair:'#51423d',light:'#746052',coat:'#ac925f',shade:'#6a6250',style:1},'周默':{hair:'#25353d',light:'#42545b',coat:'#6a8b98',shade:'#385964',glasses:true,style:2},'赵磊':{hair:'#473831',light:'#6f5946',coat:'#729182',shade:'#3d5c53',style:3},'你':{hair:'#283239',light:'#4d5b62',coat:'#607c8e',shade:'#344d5f',style:0}};
    const p=cast[name],key=p?name:'unknown';if(portraits.has(key))return portraits.get(key);
    const frame='<path fill="#152630" d="M0 0h80v80H0z"/><path fill="#233d43" d="M5 5h70v70H5z"/><path fill="#314b4b" d="M7 7h24v49H7z"/><path fill="none" stroke="#617268" stroke-width=".7" d="M17 7v46M7 22h24M7 40h24M5 5h70v70H5z"/><path fill="#c2ad78" opacity=".45" d="M6 6h9v1H7v8H6zM65 6h9v9h-1V7h-8z"/>';
    let face;
    if(!p){face='<path fill="#111e28" d="M4 80 12 42 24 15 39 7 56 15 68 43 77 80Z"/><path fill="#3c4c59" d="M13 80 19 43 28 21 40 13 54 23 62 45 68 80Z"/><path fill="#0b1823" d="m22 44 6-19 12-9 14 10 6 20-20 20Z"/><path fill="#1c2b37" d="m25 28 15-12 15 11-15-6Z"/><path fill="#c5b88e" d="m26 36 9 4-2 3-7-3m19 0 9-4v4l-7 3"/><path fill="none" stroke="#768176" stroke-width="1" d="m19 66 11-10 10 11 12-11 10 11M40 67v13"/>';}
    else {
      const hairBack=p.style===1?'M18 34C14 3 64 2 64 34l4 28-18 6-34-6Z':p.style===3?'M20 32 21 19 29 11 45 9 59 18 62 33 58 47H23Z':'M19 32C16 3 65 3 63 33l-4 19-39-2Z';
      const fringe=p.style===1?'M20 32c-3-25 43-29 44-1L51 20 39 28 27 26 25 38Z':p.style===3?'M22 30 21 20 30 14 46 12 58 19 59 31 53 24 30 23Z':p.style===0?'M21 33C14 10 55 2 62 24l-5 11-6-12-13 8-12-3Z':'M21 32C17 7 60 4 63 27l-9 8-6-14-21 12Z';
      face='<path fill="'+p.shade+'" d="M4 80c1-16 12-21 29-23h15c19 3 27 9 29 23Z"/><path fill="'+p.coat+'" d="M8 80c1-15 12-19 26-21l7 9 7-9c16 4 23 9 24 21Z"/><path fill="'+p.hair+'" d="'+hairBack+'"/><path fill="#ac927c" d="M33 48h15v17l-7 6-8-7Z"/><path fill="#d7bea0" d="M24 30c0-19 34-20 34 0v11c-1 12-9 18-17 18-8 0-16-6-17-18Z"/><path fill="#bfa286" d="M50 23c9 4 8 23 1 29l-9 7c15-1 19-13 16-29Z"/><path fill="#e8d0ac" opacity=".5" d="M27 29c0-6 7-10 11-10l-5 8-6 14Z"/><path fill="'+p.hair+'" d="'+fringe+'"/><path fill="none" stroke="'+p.light+'" stroke-width="1.4" d="M26 22c5-7 14-9 21-8M52 18l5 7"/><path fill="none" stroke="#655044" stroke-width="1.5" stroke-linecap="round" d="M29 35h6m11 0h6"/><path fill="#2e3032" d="M30 37h3v3h-3zM47 37h3v3h-3z"/><path fill="none" stroke="#a08269" stroke-width="1" d="m40 38-2 7h4"/><path fill="none" stroke="#765a4c" stroke-width="1.2" stroke-linecap="round" d="M36 49c3 2 7 2 10-1"/>'+(p.glasses?'<path fill="none" stroke="#6f8889" stroke-width="1.4" d="M26 32h12v11H26Zm17 0h13v11H43Zm-5 4h5M23 34l3 1m30 0 3-1"/><path fill="#c7d6cb" opacity=".45" d="m28 33 2 0-2 6m17-6h2l-2 6"/>':'')+'<path fill="#d7ccb0" d="m24 63 9-6 8 10 7-10 10 6-12 10H35Z"/><path fill="'+p.shade+'" d="m24 63 10 10-7 5-9-9m40-6-11 10 6 5 10-9"/><path fill="#cfb77e" d="M13 70h6v7h-6z"/><path fill="#475c58" d="m14 75 2-4 2 4Z"/><path fill="none" stroke="#d0d2b8" opacity=".45" stroke-width=".8" d="M12 79v-8M66 79v-8"/><path fill="#293d46" d="M39 70h4v10h-4z"/><circle cx="41" cy="76" r=".9" fill="#cfb77e"/>';
    }
    const html='<svg class="character-art" viewBox="0 0 80 80" aria-hidden="true">'+frame+face+'</svg>';portraits.set(key,html);return html;
  }
  function companion(c,type,x,y,time,motion=true){
    const key='companion:'+type;let image=thumbnails.get(key);
    if(!image){image=document.createElement('canvas');image.width=image.height=48;const p=image.getContext('2d');p.translate(24,24);p.lineWidth=1.2;p.strokeStyle='#aeb8a3';
      if(type==='shadowCat'){
        p.fillStyle='#293b48';p.beginPath();p.ellipse(-1,7,12,9,0,0,Math.PI*2);p.fill();p.stroke();
        p.beginPath();p.moveTo(-12,-2);p.lineTo(-12,-15);p.lineTo(-4,-9);p.lineTo(4,-10);p.lineTo(12,-16);p.lineTo(11,0);p.closePath();p.fill();p.stroke();
        p.strokeStyle='#d8c78f';p.beginPath();p.moveTo(-8,-4);p.lineTo(-4,-3);p.moveTo(4,-3);p.lineTo(8,-4);p.stroke();
        p.strokeStyle='#788b91';p.lineWidth=3;p.beginPath();p.moveTo(8,11);p.quadraticCurveTo(22,11,18,-4);p.stroke();
      }else if(type==='firefly'){
        p.fillStyle='#9aaf9b';for(const s of [-1,1]){p.beginPath();p.ellipse(s*8,-2,8,4,s*.6,0,Math.PI*2);p.fill();}
        p.fillStyle='#e8d797';p.beginPath();p.ellipse(0,5,5,8,0,0,Math.PI*2);p.fill();p.stroke();p.fillStyle='#435346';p.beginPath();p.arc(0,-6,4,0,Math.PI*2);p.fill();
      }else{
        p.fillStyle='#aaa4be';for(const s of [-1,1]){p.beginPath();p.ellipse(s*9,-1,9,5,s*.6,0,Math.PI*2);p.fill();}
        p.fillStyle='#e0d4bd';p.beginPath();p.arc(0,-9,5,0,Math.PI*2);p.fill();p.fillStyle='#6d8c87';p.beginPath();p.moveTo(0,-3);p.lineTo(9,15);p.lineTo(0,12);p.lineTo(-9,15);p.closePath();p.fill();p.stroke();
      }thumbnails.set(key,image);
    }
    c.save();c.translate(x,y);if(motion)c.rotate(Math.sin(time*2)*.06);c.drawImage(image,-19,-19,38,38);c.restore();
  }
  // A single original illustrated frontispiece. Only local numbers and markup
  // are interpolated: no external art, saved data, combat RNG or animation loop.
  function rainyWindow() {
    const strokes = (count, draw) => Array.from({length:count}, (_,i) => draw(i)).join('');
    const wrapPath = (d, color, opacity, width = 1) =>
      '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" opacity="'+opacity+'"/>';
    const pick = (i, m) => ((i * 127 + (i*i * 91) % 787 + 273) % m);
    const panes = strokes(7, i => strokes(4, j =>
      '<rect x="'+(16+i*22)+'" y="'+(12+j*19)+'" width="7" height="10" fill="'+
        ((3*i+5*j)%13 === 0 ? '#f1c385' : (i+j)%4 ? '#376271' : '#223e50')+'"/>'));
    const storm = strokes(3, k => wrapPath(strokes(44, i => {
      const n=i+44*k, h=6+pick(n,21);
      return 'M'+pick(n,459)+' '+pick(n*17,349)+'l-'+Math.ceil(h*.34)+' '+h;
    }), '#ceeeed', [.12,.28,.4][k], [.7,.8,.9][k]));
    const glass = strokes(24,i=>{
      const x=pick(32*i+48,420),y=pick(19*i,300)+26;
      return '<path d="M'+x+' '+y+'q2 4 0 5t0-5" fill="#a3d9e0" opacity=".53"/><path d="M'+x+' '+(y+4)+'h1" stroke="#e7ffff"/>';
    });
    const grain = strokes(2,k=>wrapPath(strokes(44,i=>
      'M'+(pick(i*5+k,431)-10)+' '+(356+pick(i*17+k,75))+'h'+(4+pick(i,49))
    ),k?'#ffe6a5':'#150f16',k ? .26 : .55,.7));
    const pine = (x,y,scale) => '<g transform="translate('+x+' '+y+') scale('+scale+')" fill="#0b2130">'+
      '<path d="M-2 0 0-135 3 0ZM0-145l-13 31 7-3-16 23 12-5-17 25 15-5-22 26 17-5-23 29 28-8-19 21 36-10 35 9-16-18 21 5-24-28 12 4-21-28 14 6-17-25 9 6-14-24 7 3Z"/></g>';
    return `<svg class="night-plate" viewBox="0 0 440 510" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="nw-sky" x2="0" y2="1"><stop stop-color="#08121f"/><stop offset=".24" stop-color="#18374e"/><stop offset=".55" stop-color="#75b0b9"/><stop offset=".79" stop-color="#182632"/></linearGradient>
        <linearGradient id="nw-veil" x2="0" y2="1"><stop stop-color="#081927"/><stop offset=".2" stop-color="#081b29" stop-opacity=".69"/><stop offset=".36" stop-color="#0e2638" stop-opacity="0"/><stop offset=".78" stop-color="#11232b" stop-opacity="0"/><stop offset=".91" stop-color="#091720" stop-opacity=".93"/><stop offset="1" stop-color="#07141e"/></linearGradient>
        <radialGradient id="nw-moon"><stop stop-color="#eaffed" stop-opacity=".95"/><stop offset=".39" stop-color="#a6eeee" stop-opacity=".46"/><stop offset="1" stop-color="#8ec7ec" stop-opacity="0"/></radialGradient>
        <radialGradient id="nw-light"><stop stop-color="#ffef91"/><stop offset=".23" stop-color="#ffb733" stop-opacity=".87"/><stop offset=".53" stop-color="#e58532" stop-opacity=".32"/><stop offset="1" stop-color="#e86b18" stop-opacity="0"/></radialGradient>
        <radialGradient id="nw-glass" cx=".46" cy=".62" r=".7"><stop stop-color="#fffce0"/><stop offset=".4" stop-color="#ffda65"/><stop offset=".83" stop-color="#fb8b29" stop-opacity=".75"/><stop offset="1" stop-color="#bb5429" stop-opacity=".35"/></radialGradient>
        <linearGradient id="nw-brass"><stop stop-color="#472720"/><stop offset=".13" stop-color="#bb6f30"/><stop offset=".26" stop-color="#f9d07e"/><stop offset=".35" stop-color="#af6934"/><stop offset=".65" stop-color="#6a3522"/><stop offset=".91" stop-color="#291a1d"/><stop offset="1" stop-color="#c9853c"/></linearGradient>
        <linearGradient id="nw-ledge" x2="0" y2="1"><stop stop-color="#986143"/><stop offset=".18" stop-color="#413132"/><stop offset=".6" stop-color="#1e2228"/><stop offset="1" stop-color="#111e29"/></linearGradient>
        <g id="nw-dorm"><path d="M0 0h170v90H0Z" fill="#143141"/><path d="M-8 3 16-15h132l27 18Z" fill="#0c2230"/><path d="M-8 3H175M10-11h143M10 8v79M163 8v79" fill="none" stroke="#55757a"/>${panes}</g>
        <path id="nw-crown" d="M225 251q-7-4 1-8l13-5q7-9 12-11l2-14q32-6 64 0l2 14q5 2 12 11l13 5q8 4 1 8l-58 3Z"/>
      </defs>
      <path fill="url(#nw-sky)" d="M0 0h440v510H0Z"/>
      <circle cx="110" cy="188" r="133" fill="url(#nw-moon)"/>
      <circle cx="110" cy="188" r="29" fill="#e8f3da"/>
      <path d="M0 165q23 4 49-5l40 5 23 8-28 2 46 4-78 2-52-2ZM37 196l72-7 35 2 22-7 65 6 48-2-21 8-90 7-44-5Zm118 18 110-12-33 9-40 5Z" fill="#427688" opacity=".63"/>
      <path d="M0 212q24-7 62 1l67-8-44 9-55 3Zm154-63 54-8 17 2 62-22 69 3-54 7-52 19-37-2Z" fill="#cce6dc" opacity=".31"/>
      <path d="M0 281 93 229 128 242 180 211 247 249 334 221 440 245V357H0Z" fill="#376072"/>
      <path d="M0 294 60 274 90 280 129 253 149 267 219 237 252 254 333 247 390 253 440 242V359H0Z" fill="#285064"/>
      <use href="#nw-dorm" transform="translate(154 275) scale(.74)" opacity=".79"/>
      <path d="M130 281v-44l14-21 14 21v44Z" fill="#1d3948"/><path d="m128 237 16-28 15 28ZM139 222h8l-3-33Z" fill="#142b39"/>
      <circle cx="144" cy="244" r="6.5" fill="#bbac7c"/><path d="M148 239 144 244l3 .4" fill="none" stroke="#173342" stroke-width="1.5"/>
      <path d="M140 257v8m8-8v8" stroke="#87a1a3" stroke-width="3"/>
      <use href="#nw-dorm" transform="translate(-12 274) scale(.97)"/><use href="#nw-dorm" transform="translate(307 263)"/>
      ${pine(17,360,1.08)}${pine(51,361,.79)}${pine(80,358,.43)}${pine(179,366,.49)}${pine(402,358,1.29)}${pine(371,362,.67)}
      <path d="M0 328Q90 347 204 308T440 306M0 335Q130 356 210 317T440 319" fill="none" stroke="#112a36" stroke-width="2"/>
      ${storm}${glass}
      <path d="M0 0h22v355H0Zm190 0h15v355h-15ZM0 128h440v10H0ZM404 0h36v359h-36Z" fill="#08161f"/>
      <path d="M21 0v354m171-353v352m12-350v350m201-350v350M0 137h404M0 127h420" stroke="#799ca7" fill="none" opacity=".51" stroke-width="1.5"/>
      <path d="M205 132h198v5l-198 4ZM204 146l21-9-22 155ZM25 142l17 2-22 154Z" fill="#a5d7e0" opacity=".11"/>
      <path d="M0 0h67q-4 42-16 90T18 257v96H0ZM440 0H337q19 43 25 103t41 144q-18 32-22 114h59Z" fill="#0c1c2a"/>
      <path d="M373 0q-19 81 30 231L395 95l24 155-7-136 21 97V0ZM0 35l1 204 21-141-3 67L59 0H28L10 129Z" fill="#183244"/>
      <path d="M338 0q20 41 23 84t41 155m-1 13q-18 33-22 111" fill="none" stroke="#7191a0" stroke-opacity=".7" stroke-width="2"/>
      <path d="M396 235q15 4 35-5v13q-21 10-32 5Z" fill="url(#nw-brass)"/>
      <path d="M0 349h440v161H0Z" fill="url(#nw-ledge)"/><path d="M0 348H440M0 352H440" stroke="#bd9162"/>
      <ellipse cx="276" cy="389" rx="194" ry="47" fill="url(#nw-light)"/>
      ${grain}
      <path d="M0 373h440M0 412h440" stroke="#13161b" stroke-width="2"/>
      <path d="M0 375h440M0 414h440" stroke="#fbcc7e" stroke-opacity=".44"/>
      <path d="M0 413l107-19 42 28-43 14H0Z" fill="#483c38"/><path d="m0 402 92-19 57 30-94 20H0Z" fill="#bd9766"/>
      <path d="m0 395 91-18 52 31-96 17L0 409Z" fill="#273640"/><path d="m3 398 86-17 44 25-89 15Z" fill="#152632" stroke="#bf9b66"/>
      <path d="m0 388 47-6 45 26-58 8L0 402Z" fill="#ad855f"/><path d="m4 391 39-6 42 21-50 7Z" fill="#e0c08a"/>
      <path d="m19 394 21-3m-14 6 30-4m-25 7 20-3m-12 6 28-4" stroke="#795d4a"/>
      <ellipse cx="285" cy="293" rx="188" ry="191" fill="url(#nw-light)"/>
      <ellipse cx="279" cy="387" rx="84" ry="15" fill="#261b1c" opacity=".72"/>
      <g stroke-linecap="round" stroke-linejoin="round">
        <path d="M222 247C212 173 237 146 285 146s73 27 63 101" stroke="#17181d" stroke-width="9" fill="none"/>
        <path d="M220 233C217 175 238 145 285 145s70 30 65 84" stroke="#b67944" stroke-width="3" fill="none"/>
        <path d="M226 191q7-34 39-42" stroke="#e0ba79" stroke-width="2.5" fill="none"/>
        <path d="M235 248q12 14 5 44t6 57q7 7 39 7t39-7q13-13 6-57t5-44Z" stroke="#ffe393" stroke-width="1.6" fill="url(#nw-glass)"/>
        <path d="M249 259q4 14-3 39t7 41m64-10q5-28 0-43" fill="none" stroke="#fff6c9" stroke-width="4" opacity=".79"/>
        <path d="M224 244q5 31-4 61t19 69m107-130q-5 31 4 61t-19 69" fill="none" stroke="#261c1c" stroke-width="14"/>
        <path d="M222 244q5 31-4 61t19 69m107-130q-5 31 4 61t-19 69" fill="none" stroke="#86502d" stroke-width="6"/>
        <path d="M226 247q5 29-3 61t18 61m101-122q-5 29 3 61t-18 61" fill="none" stroke="#ffd175" stroke-width="2.2"/>
        <path d="M247 348h77m-93-91 102 85m4-85-101 85" stroke="#874523" stroke-width="2" opacity=".77"/>
        <path d="M285 271q11 25 15 36t-3 20q-12 8-23 0t-4-23q-1 10 6 7t9-40Z" fill="#fffbe7"/>
        <path d="M285 302q13 19 4 26t-11-5 7-21Z" fill="#fff3a2"/>
        <path d="M274 328h22v7l11 5v9h-44v-9l11-5Z" fill="url(#nw-brass)" stroke="#8d5427"/>
        <path d="M267 341h36m-27-10h18" stroke="#fff5bc" stroke-width="1.5"/>
        <ellipse cx="285" cy="349" rx="47" ry="5" fill="#773b1b" stroke="#ffc571"/>
        <path d="M239 349q46 6 92 0l5 13 7 6v14q-57 18-116 0v-14l7-6Z" fill="url(#nw-brass)" stroke="#342221" stroke-width="2"/>
        <path d="M233 362q48 10 102 0m-103 10q49 10 108 1m-109 9q49 12 107 1" fill="none" stroke="#ffce79" stroke-width="1.6"/>
        <path d="M236 359q42 10 97 0m-101 19q43 10 108 1" fill="none" stroke="#572316" stroke-width="3"/>
        <circle cx="298" cy="369" r="9" fill="#321d18" stroke="#bd7742"/><circle cx="298" cy="369" r="6" fill="url(#nw-brass)"/>
        <path d="m296 371 4-5" stroke="#362322" stroke-width="2"/>
        <rect x="268" y="191" width="34" height="27" rx="4" fill="url(#nw-brass)" stroke="#42221b" stroke-width="2"/>
        <circle cx="285" cy="186" r="11" fill="none" stroke="#21191b" stroke-width="6"/><circle cx="285" cy="186" r="11" fill="none" stroke="#b98748" stroke-width="2"/>
        <path d="M264 205h42l14 12h-70Z" fill="url(#nw-brass)" stroke="#452921" stroke-width="2"/>
        <use href="#nw-crown" fill="url(#nw-brass)" stroke="#3c241c" stroke-width="2.5"/>
        <path d="M257 215q28-4 56 0m-61 11q31 5 66 0m-81 12q41 8 96 0m-108 10q55 7 120 0" fill="none" stroke="#fac46d" stroke-width="1.5"/>
        ${strokes(7,i=>'<path d="M'+(259+8*i)+' 218v5" stroke="#301e1b" stroke-width="3"/>')}
        <path d="M253 228q23 5 63 0m-80 13q49 7 97 0" fill="none" stroke="#291c1b" stroke-width="2.5"/>
        <path d="M230 253q46 6 109 0" stroke="#ffde8b" stroke-width="3" fill="none"/>
      </g>
      <!-- A folded cat on the sill, cut from a page of the notebook. -->
      <ellipse cx="136" cy="393" rx="70" ry="6" opacity=".45" fill="#16212b"/>
      <path d="m126 392-31-9-17-21 5-12 5 15 21 10Z" fill="#987961"/>
      <path d="m108 392 15-45 32 4 23 39Z" fill="#e9bd75"/><path d="m108 392 16-44 16 17 6 26Z" fill="#a07b58"/>
      <path d="m120 352-11-17 5-24 18 12 19-2 16-14 6 33-21 18Z" fill="#ffe9b1"/>
      <path d="m109 335 5-24 18 12-9 19 29 16-32-6Z" fill="#ba9565"/>
      <path d="m117 318 9 7-10 4Zm48-4-9 10 10 4Z" fill="#905947"/>
      <path d="m128 333 8 3m21-2 8-4m-19 10 4-1" fill="none" stroke="#57352d" stroke-width="2.5"/>
      <path d="m139 358 13 1 7 15-14-5Z" fill="#ba5645"/>
      <path d="m139 365 6 25 17-3-10-24Z" fill="#ffe2a3"/>
      <path d="M343 400l55-27 42 4v39l-76 8Z" fill="#20333d" stroke="#bb8e55"/>
      <path d="M359 401l38-19 44 5m-76 18 32-17 25 3" stroke="#ca9d61" fill="none" opacity=".64"/>
      <!-- An overturned enamel cup on the sill; the tiny gap in the rim
           echoes the close-up without printing the note or its meaning. -->
      <defs>
        <linearGradient id="nw-enamel">
          <stop stop-color="#e9b365"/><stop offset=".18" stop-color="#ffe5a8"/>
          <stop offset=".36" stop-color="#eedbb0"/><stop offset=".69" stop-color="#a7b7b0"/>
          <stop offset=".88" stop-color="#69858b"/><stop offset="1" stop-color="#8ca5a1"/>
        </linearGradient>
      </defs>
      <g stroke-linejoin="round">
        <ellipse cx="391" cy="399" rx="42" ry="8" fill="#071822" opacity=".78"/>
        <path d="M355 397 388 382 420 398 381 412Z" fill="#e6c48a" stroke="#916547"/>
        <ellipse cx="390" cy="396" rx="30" ry="5" fill="#3d3128" opacity=".8"/>
        <path d="M408 366c23-10 24 20 1 18" fill="none" stroke="#273d47" stroke-width="8"/>
        <path d="M408 366c23-10 24 20 1 18" fill="none" stroke="#91a9a5" stroke-width="5"/>
        <path d="M412 364q12-3 12 6" fill="none" stroke="#ead8b5" stroke-width="1.5"/>
        <path d="M366 357Q366 353 387 353T408 357L411 394Q387 401 363 394Z" fill="url(#nw-enamel)" stroke="#3e4340" stroke-width="1.6"/>
        <ellipse cx="387" cy="357" rx="21" ry="4.5" fill="#ded0af" stroke="#ffe2a1" stroke-width="1.5"/>
        <ellipse cx="387" cy="357" rx="16.5" ry="2.6" fill="#988667"/>
        <path d="M370 364 368 389M374 366 373 381" fill="none" stroke="#fff3c4" stroke-width="2" opacity=".78"/>
        <path d="M362 391q10 3 18 3l3 4 4-4q13 0 25-3v5q-25 8-50 0Z" fill="#245272" stroke="#193346" stroke-width="1.2"/>
        <path d="M363 392q8 2 16 2m9 1q13 0 21-3" stroke="#8cd0e7" stroke-width="1.3" fill="none"/>
        <path d="m380 394 3-4 5 5-5 3Z" fill="#675446"/>
      </g>
      <path d="M0 0h440v510H0Z" fill="url(#nw-veil)"/>
    </svg>`;
  }
  // Touch and desktop read the same chapter. This is an edge-triggered
  // style update, never a frame-by-frame DOM query or a new HUD hit target.
  let lastInk=null,lastCritical=false;
  function battleInk(phase,critical){
    if(phase===lastInk&&critical===lastCritical)return;
    for(const id of ['hud','phoneHud']){
      const rail=document.getElementById(id);
      if(!rail)continue;
      if(phase!==lastInk)rail.dataset.nightPhase=phase;
      if(!lastInk||critical!==lastCritical)rail.dataset.bedCritical=String(critical);
    }
    lastInk=phase;lastCritical=critical;
  }
  // Keep the actual live forecast, not a second copy. At portrait scale a
  // 12 px caption on the canvas would shrink to 3 px; the native rail has
  // room below the map and does not move its 40 touch targets.
  let forecastMounted=false;
  function mountForecast(){
    if(forecastMounted||typeof matchMedia!=='function'||typeof MutationObserver==='undefined')return;
    const guide=document.getElementById('phoneGuide'),box=document.getElementById('wavePreview');
    const bar=document.getElementById('bossBar');
    if(!guide||!box||!bar)return;
    const orientation=matchMedia('(orientation: portrait)');
    const place=()=>{
      const native=orientation.matches&&document.body.classList.contains('phone-playing');
      if(native&&box.parentNode!==guide)guide.appendChild(box);
      else if(!native&&box.parentNode===guide)bar.after(box);
    };
    new MutationObserver(place).observe(document.body,{attributes:true,attributeFilter:['class']});
    if(orientation.addEventListener)orientation.addEventListener('change',place);
    else window.addEventListener('resize',place);
    forecastMounted=true;place();
  }
  function decorate(){
    mountForecast();
    const header=document.querySelector('.home-header');
    if(header&&!header.querySelector('.night-plate'))header.insertAdjacentHTML('afterbegin', rainyWindow());
    const buttons={btnSkip:'arrow',btnSkip2:'arrow',btnTech:'research',btnTech2:'research',btnAch:'trophy',btnLot:'chest',btnLot2:'chest',btnHelp:'book',btnHelp2:'book',btnRune:'gem',btnQuest:'archive',btnSave:'save',btnSaveMgr:'save',btnUpAll:'arrow',btnUpTower:'target',btnMaxSel:'arrow',btnMaxAll:'arrow'};
    for(const [id,key]of Object.entries(buttons)){
      const el=document.getElementById(id);if(!el||el.dataset.inkIcon)continue;
      for(const node of el.childNodes)if(node.nodeType===3)node.textContent=node.textContent.replace(/^[^\p{L}\p{N}]+/u,'');
      el.insertAdjacentHTML('afterbegin',icon(key));el.dataset.inkIcon='true';
    }
    for(const [id,key]of Object.entries({btnGacha:'chest',btnBag:'bag',btnDiary:'book',btnNPC:'people',btnFragments:'gem',btnTrials:'infinity',btnEndings:'archive'})){
      const el=document.querySelector('#'+id+' > span');if(el)el.innerHTML=icon(key);
    }
    const resource=['wave','coin','power','soul','door','bed','leaf','enemy'];
    document.querySelectorAll('#hud > .stat > i').forEach((el,i)=>{if(resource[i]&&!el.dataset.inkIcon){el.innerHTML=icon(resource[i]);el.dataset.inkIcon='true';}});
    const logo=document.querySelector('#hud .logo');if(logo&&!logo.dataset.inkIcon){logo.innerHTML=icon('lantern')+'<span>守灯人</span>';logo.dataset.inkIcon='true';}
    const title=document.querySelector('.home-brand h1');if(title&&!title.querySelector('svg'))title.insertAdjacentHTML('afterbegin',icon('lantern','title-lantern'));
    const coin=document.querySelector('.home-currency .mg');
    if(coin&&!coin.querySelector('svg')&&coin.firstChild?.nodeType===3){coin.firstChild.textContent='';coin.insertAdjacentHTML('afterbegin',icon('coin'));}
    const lottery=document.querySelector('.lotmachine');if(lottery&&!lottery.querySelector('svg'))lottery.innerHTML=icon('chest');
  }
  return {icon,building,enemy,character,companion,decorate,battleInk,stats:()=>({thumbnails:thumbnails.size,glyphs:glyphs.size,portraits:portraits.size})};
})();
