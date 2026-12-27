const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),c=canvas.getContext('2d');
const g=new Journey(),box=document.querySelector('aside'),keys=new Set();
const skipMemory=document.createElement('button');
skipMemory.id='skipMemory';skipMemory.textContent='跳过序幕 N';skipMemory.hidden=true;
canvas.parentElement.append(skipMemory);
skipMemory.onclick=()=>{if(memory>=0&&!pause)setMemory(memories.length)};
// 关卡碰撞、世界坐标和输入始终由 Journey 负责；背景预览工具仍可单独使用几何视图。
const illustrated=typeof stagePaint==='function';
const black='#242626',gray='#919490',red='#b54b37',paper='#faf9f6',blue='#49798a';
let drag,climb=false,zoom=1;
const pens=[...$('pens').querySelectorAll('button:not(#undo)')];
pens.forEach((button,n)=>button.title=button.textContent+' · 快捷键 '+n);
$('undo').title='撤销上一笔 · Ctrl + Z';
$('resume').onclick=()=>{clear();pause=false;$('tips').disabled=memory>=0};
function choose(n){
  if(helping||pause||!g.canDraw)return;
  if(drag){drag.choice=n;drag.preview=null}
  else g.tool=n;
  g.until=0;
}
pens.forEach((b,i)=>b.onclick=()=>choose(i));
function undo(){
  if(helping||pause||!g.canDraw)return;
  if(drag){drag=undefined;return}
  if(!g.order.length)g.note('没有可撤销的笔画');
  else g.undo();
}
$('undo').onclick=undo;
canvas.addEventListener('wheel',e=>{
  if(!drag||!e.deltaY)return;
  e.preventDefault();
  const n=drag.choice||recognize(g,drag.points);
  choose((n-1+Math.sign(e.deltaY)+5)%5+1);
},{passive:false});
function point(e){
  const r=canvas.getBoundingClientRect();
  // 缩放后整数锚点可能偏移约 1e-13，消除换算尾差，保留亚像素笔迹。
  const exact=n=>Math.abs(n-Math.round(n))<1e-7?Math.round(n):n;
  return {x:exact(viewX+(e.clientX-r.left)*960/r.width/zoom),y:exact(viewY+(e.clientY-r.top)*540/r.height/zoom)};
}
canvas.oncontextmenu=e=>{e.preventDefault();drag=undefined};
canvas.onpointerdown=e=>{
  if(memory>=0)return beginMark(e);
  if(helping){if(e.button===0)guide(false);return}
  if(e.button===2){
    if(!drag&&!pause)g.reclaim(point(e));
    drag=undefined;return;
  }
  if(e.button!==0||drag||pause||!g.canDraw)return;
  drag={id:e.pointerId,points:[point(e)],choice:g.tool,start:performance.now(),length:0};
  if(e.isTrusted)canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(memory>=0)return extendMark(e);
  if(!drag||drag.id!==e.pointerId)return;
  if(e.buttons&2){drag=undefined;return}
  const q=point(e),ps=drag.points;
  const d=distance(ps.at(-1),q);
  if(d<2)return;
  ps.push(q);drag.length+=d;drag.preview=null;
};
canvas.onpointerup=e=>{
  if(memory>=0)return extendMark(e,true);
  if(!drag||drag.id!==e.pointerId)return;
  const {points:ps,choice,start,length}=drag,q=point(e);
  if(distance(ps.at(-1),q)>=2)ps.push(q);
  drag=undefined;
  if(e.button===0)g.paint(choice,ps,clamp(length/Math.max(1,performance.now()-start),0,2));
};
canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=undefined;if(writing!==null){writing=null;mark=[]}};
let helping=false,pause=false,press=false,jump=false,last=0,debt=0,screen='',viewX=0,viewY=0,previous;
for(const [title,list,prefix] of [['完整故事',storyLevels,''],['原地图教程',levels,'t']]){
  const group=document.createElement('optgroup');group.label=title;
  for(const l of list)group.append(new Option((prefix?'教程 ':'主线 ')+l.id+'　'+l.title,prefix+l.i));
  $('level').append(group);
}
function clear(){drag=undefined;climb=false;keys.clear();jump=press=false;if(writing!==null){writing=null;mark=[]}}
function clearForDialogue(){
  const flying=g.queue.length&&(g.level.i===18||g.level.i===19)&&keys.has('KeyF');
  clear();
  if(flying)keys.add('KeyF');
}
function guide(open){
  clear();helping=open;
  $('guide').hidden=!open;
  $('tips').textContent=open?'收起提示':'提示';
  $('tips').setAttribute('aria-expanded',String(open));
  if(open){
    $('hint').textContent=g.end?'回到窗边可以重新选择。':g.hint;
    $('keys').textContent=g.level.i>=11&&g.level.i<=13?'WASD 游动，K 省氧。换段不补氧，气室可补满。':
      g.canDraw?'左键画，滚轮改形，右键取消或回收，Ctrl+Z 撤销。竖线成绳，W/S 攀爬，空格跳离。':'A / D 移动，E 互动或继续对白。';
  }
}
$('tips').onclick=()=>guide(!helping);
$('closeGuide').onclick=()=>guide(false);
function load(i,retry=false){setMemory(-1);guide(false);pause=false;if(retry)g.retry();else g.load(i)}
function opening(){return g.story&&!g.level.i&&g.queue.length===lines[0].split('|').length}
function advance(){
  if(helping){guide(false);return}
  clearForDialogue();
  if(pause){pause=false;return}
  if(memory>=0)return turnPage();
  if(opening())return setMemory(0);
  if(g.loss){load(g.level.i,true);return}
  if(g.won){load(20,true);return}
  if(g.queue.length)g.step({use:true});
}
$('level').onchange=e=>{
  const v=e.target.value;
  g.demo=false;g.story=!v.startsWith('t');screen='';
  load(Number(v.replace(/^t/,'')));
};
$('retry').onclick=()=>load(g.level.i,true);
$('pause').onclick=()=>{guide(false);pause=!pause;$('tips').disabled=pause||memory>=0};
$('short').onclick=()=>{g.demo=!g.demo;g.story=!g.demo;load(0)};
box.onclick=advance;
$('demoStart').onclick=e=>{e.stopPropagation();$('short').click()};
const score=typeof storySound==='function'?storySound():null;
if(!score)$('sound').hidden=true;
window.addEventListener('blur',()=>{clear();if(!g.queue.length&&!g.loss&&!g.won)pause=true});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('keydown',e=>{
  const k=e.code;
  if(pause&&e.target.closest?.('#menu')&&k!=='Escape'&&k!=='KeyP')return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&k==='KeyZ'&&g.canDraw){
    e.preventDefault();if(!e.repeat)undo();return;
  }
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(k==='Space'||k==='Enter'||k.startsWith('Arrow'))e.preventDefault();
  if(e.repeat)return;
  if(helping){
    if(['Escape','Enter','Space'].includes(k))guide(false);
    return;
  }
  if(k==='Escape'&&drag){drag=undefined;return}
  if(/^Digit[0-5]$/.test(k)&&g.canDraw)return choose(+k.at(-1));
  if(k==='KeyP'||k==='Escape')return $('pause').click();
  if(k==='KeyR')return load(g.level.i,true);
  if(memory>=0&&!pause){
    if(k==='KeyN')return skipMemory.click();
    if(beat()==='door'&&(k==='KeyA'||k==='ArrowLeft')){keys.add(k);return}
  }
  if(pause||g.loss||g.queue.length||g.won){
    if(['KeyE','Enter','Space'].includes(k))advance();
    return;
  }
  keys.add(k);
  if(k==='KeyW'||k==='ArrowUp')climb=true;
  if(k==='KeyE')press=true;
  if(k==='Space')jump=true;
});
function update(){
  if(helping||pause||drag||g.queue.length||g.loss||g.won)return;
  const held=(...ks)=>ks.some(k=>keys.has(k));
  g.step({left:held('KeyA','ArrowLeft'),right:held('KeyD','ArrowRight'),up:held('KeyW','ArrowUp'),
    down:held('KeyS','ArrowDown'),run:held('ShiftLeft','ShiftRight'),fly:held('KeyF'),dive:held('KeyK'),climb,use:press,jump});
  climb=jump=press=false;
  if(g.loss||g.queue.length)clearForDialogue();
}
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function line(x,y,u,v,width=2,color=black){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
function dot(x,y,r,color=black){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
function label(s,x,y,color=black,size=16){
  if(illustrated){
    c.save();c.textAlign='center';c.lineJoin='round';
    c.font='bold '+Math.max(14/zoom,size)+'px "Microsoft YaHei",sans-serif';
    c.strokeStyle='#16151cee';c.lineWidth=4/zoom;c.strokeText(s,x,y);
    c.fillStyle=color===red?'#ffb195':color===blue?'#aff6fe':'#fff4d5';
    c.fillText(s,x,y);c.restore();return;
  }
  c.fillStyle=color;c.textAlign='center';c.font='bold '+size+'px "Microsoft YaHei",sans-serif';c.fillText(s,x,y);
}
function hazard(x,y,w,h){
  if(w<=0||h<=0)return;
  c.save();rect(x,y,w,h,'#efd9ce');c.beginPath();c.rect(x,y,w,h);c.clip();
  for(let n=x-h;n<x+w;n+=14)line(n,y+h,n+h,y,1,red);
  c.restore();
}
function spring(x,y,b){

  for(let j=0;j<6;j++)line(x+(j%2?17:-17),y-j*7,x+(j%2?-17:17),y-(j+1)*7,b);
  line(x-25,y-43,x+25,y-43,b);
}
function drawGuide(q,tip){
  const now=performance.now()/1000,pts=q.points,ok='#a1f4ea',bad='#ff937a';
  c.save();c.lineCap='round';c.lineJoin='round';
  let length=0;
  for(let i=1;i<pts.length;i++)length+=distance(pts[i-1],pts[i]);
  let left=q.reason?(q.affordable||0)*length:length;
  const width=clamp(6-drag.length/Math.max(1,performance.now()-drag.start),3,6)/zoom;
  for(let j=1;j<pts.length;j++){
    const a=pts[j-1],b=pts[j],len=distance(a,b);
    if(!len)continue;
    const f=clamp(left/len,0,1),x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
    if(f){
      line(a.x,a.y,x,y,width+3/zoom,'#101922db');
      line(a.x,a.y,x,y,width,ok);
    }
    if(f<1){
      c.setLineDash([6/zoom,5/zoom]);c.lineDashOffset=-now*20/zoom;
      line(x,y,b.x,b.y,3/zoom,bad);c.setLineDash([]);
      if(f)dot(x,y,5/zoom,'#ffe0ab');
    }
    left-=len;
  }
  for(const p of q.anchors||[]){
    c.beginPath();c.arc(p.x,p.y,(9+Math.sin(now*7))/zoom,0,Math.PI*2);
    c.lineWidth=2/zoom;c.strokeStyle=ok;c.stroke();
  }
  const price=q.fee?'  −'+q.fee.toFixed(2):'';
  const text=tools[q.tool]+price+(q.reason?(q.affordable<1?'  墨量不足':'  不扣墨'):'');
  const x=clamp(tip.x+28/zoom,viewX+103/zoom,viewX+857/zoom);
  const y=tip.y-viewY<48/zoom?tip.y+37/zoom:tip.y-25/zoom;
  c.font='bold '+15/zoom+'px "Microsoft YaHei",sans-serif';
  const w=c.measureText(text).width+20/zoom;
  rect(x-w/2,y-16/zoom,w,27/zoom,'#101824ef');
  c.textAlign='center';c.fillStyle=q.reason?bad:ok;c.fillText(text,x,y+3/zoom);
  c.restore();
}
function draw(elapsed=0){
  const {i,id,title,chapter,w,h}=g.level,p=g.p,k=g.phase,t=g.t;
  const wing=i===18||i===19,water=i>=11&&i<=13;
  const q=drag&&(drag.preview??=plan(g,drag.choice,drag.points));
  const pan=i===16&&k?Math.sin(Math.PI*clamp((t-g.opened)/3,0,1))*680:0;
  const pose=companionPose(pause||helping||drag?0:elapsed);
  const stair=illustrated?stairPose(g):undefined;
  const targetX=clamp(p.x-(i===20?480:350),0,w-960),targetY=clamp((stair?.base??p.y)-354-pan,0,h-540);
  if(previous!==g.body){viewX=targetX;viewY=targetY;previous=g.body}
  if(!helping&&!pause&&!drag){viewX+=(targetX-viewX)*0.16;viewY+=(targetY-viewY)*0.13}
  c.setTransform(1.2,0,0,1.2,0,0);rect(0,0,960,540,paper);
  if(illustrated)rect(0,0,960,540,'#13141a');
  const overview=i<=7||g.story&&[9,14,15].includes(i);
  zoom=overview?Math.min(940/w,510/h):1;
  if(overview){viewX=(w-960/zoom)/2;viewY=(h-540/zoom)/2}
  c.save();c.scale(zoom,zoom);c.translate(-viewX,-viewY);
  if(illustrated){
    if(!g.end){
      stagePaint(c,g,{live:true,stair,pose,preview:q,elapsed:pause||helping||drag||g.loss?0:elapsed});
      if(helping){
      if(!g.level.tip)stageHints(i,k,p,t,w,water,wing);
      else if(!water)label(g.level.exitLeft?'← 出口':'出口 →',g.level.exitLeft?85:w-85,(g.level.floors.at(-1)[3]??g.level.floors.at(-1)[1])-104,blue,16/zoom);
      if(i===7&&!k)line(450,460,530,390,4,'#b4faff');
      if(i===13)label('↑',852,870,blue,30);
      }
    }
  }else{
  for(let x=0;x<w;x+=80)line(x,0,x,h,1,'#efeee9');
  for(let y=0;y<h;y+=80)line(0,y,w,y,1,'#efeee9');
  if(water){
    rect(0,0,w,h,'#dce9eb');
    if(i===12){rect(515,125,595,195,paper);label('气室 ↑',810,196,blue);
      if(!k)label('↑  按 W 上浮',832,617,blue,22)}
    if(i===13){rect(685,0,375,120,paper);label('旋梯口 ↑',865,65);
      for(let j=0;j<6;j++)label('↑',850,1100-((j*185+t*100)%970),blue,32)}
  }
  if(!water&&i<20&&!wing)hazard(0,h-68,w,68);
  if(i===10)rect(975,h-95,w-975,95,'#b2d4e0');
  if(i===0){hazard(0,180,43,330);if(!k){rect(275,478,20,32,black);label('E  取瓶',285,451)}label('书堆',1150,307);label('后窗 →',1300,271)}
  if(i===1){hazard(380,100,1080,30);label('悬书廊',475,395)}
  if(i===3&&k===2){hazard(825,Math.min(590,80+(t-g.breakAt)*630),108,25);label('跳过缺口',853,322,red)}
  if(g.cut)hazard(g.cut-24,0,22,h);
  for(const [x,y,u,v] of g.supports)line(x,y+26,u,v+26,12,gray);
  for(const pad of g.springs)if(!pad.burnt&&pad.x>=g.cut){
    if(g.pad===pad){
      line(pad.x-30,pad.y,pad.x+30,pad.y,8,blue);
      label('空格 ↑',pad.x,pad.y-74,blue,23);
    }else spring(pad.x,pad.y,4);
  }
  if(i===6){
    if(!g.springs.length)label('↑  从这里向上画',255,785,blue,23);
    if(g.kick&&t-g.kick<0.25){
      const d=Math.sin((t-g.kick)*Math.PI*4);
      for(let j=0;j<6;j++)line(g.launchX+(j%2?12:-12),g.launchY-j*d*7,g.launchX+(j%2?-12:12),g.launchY-(j+1)*d*7,k===1?5:3);
    }
    if(k&&t-g.kick<0.32)line(g.launchX-20,g.launchY,g.launchX+20,g.launchY,5);
    label('倾斜书架',516,657)}
  if(i===7&&k===1){rect(500,429,10,31,black);label('S + D  钻过',684,504)}
  if(i===9)for(let j=0;j<10;j++)hazard(190+j*162,(t*278+j*113)%710,28,19);
  const jumps={1:[822],3:[797],8:[516,1160],9:[508,890],15:k===0?[556]:[857]};
  for(const x of jumps[i]||[]){
    const r=g.roads.find(({points:[a,b]})=>a.x<=x&&b.x>=x);
    if(!r)continue;
    const [a,b]=r.points,y=a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);
    line(x-19,y-3,x+19,y-3,5,red);label('跳 ↗',x,y-36,red);
  }
  if(i===10&&!k){dot(695,362,8);label('S  接住阿墨',695,300)}
  if(i===14)label('转角平台',890,620);
  if(i===15){line(604,447,746,447,12);label(k===1?'W  翻上去':k?'':'空格 ↗ 跳起抓梁',675,397)}
  if(i===16||i===17||i===19){const x=i===19?480:i===16?1030:635;dot(x,99,70,gray);dot(x,99,61,'#fff');label('天窗',x,105)}
  if(i===17){line(710,0,710,395,3,gray);rect(672,Math.min(h,395+t*t*65),76,60,gray);
    if(k)line(410,1030,445,1050,4,red)}
  if(wing){
    for(let j=0;j<16;j++)label('↑',120+j%4*240,h-(j*147+t*114)%h,gray,26);
    if(i===18){label('← 左侧缺口',185,1440);label('右侧缺口 →',785,783)}
    if(i===19)label('按住 F 飞出天窗 ↑',480,278);
  }
  if(i===20){
    if(!g.caught){dot(165,274,10);dot(161,271,2,paper);dot(169,271,2,paper);label('窗沿',164,224)}
    for(let x of [1080,1140])line(x,445,x,740,5);
    for(let y=459;y<740;y+=22)line(1080,y,1140,y,4);
    label('S  下梯',1110,393);
  }
  if(g.fire!==undefined){
    if(i===14)hazard(0,g.fire,w,h-g.fire);
    else hazard(0,0,g.fire,h);
  }
  for(const r of g.roads){
    const a=r.points;
    for(let j=1;j<a.length;j++){
      const u=a[j-1],v=a[j];
      const deep=r.type==='floor'?17:r.type==='wood'?9:6;
      line(u.x,u.y+deep/2,v.x,v.y+deep/2,deep,r.type==='ink'?black:gray);
      line(u.x,u.y,v.x,v.y,2);
    }
    if(i>=2&&i<=6&&r.type==='floor')for(const q of a)rect(q.x-5,q.y-5,10,10,black);
  }
  for(const [x,y,b,d,n] of g.blocks){
    rect(x,y,b,d,'#646967');
    label(n,x+b/2,clamp(viewY+245,y+21,y+d-7),'white',14);
  }
  if(!water&&!wing&&i<16&&i!==10)label('出口 →',w-85,(g.level.floors.at(-1)[3]??g.level.floors.at(-1)[1])-44);
  if(i===7&&!k){line(450,460,530,390,5,blue);dot(450,460,9,blue);label('向右上画墨阶',392,396,blue,20)}
  if(i===7&&k===1)for(let j=1;j<g.wedge.length;j++){
    const u=g.wedge[j-1],v=g.wedge[j];line(u.x,u.y,v.x,v.y,6);
  }
  }
  if(g.canDraw&&(!g.story||drag||helping)){
    for(const f of g.level.floors)for(const [x,y] of [[f[0],f[1]],[f[2],f[3]??f[1]]]){
      if(x<=g.cut||x>=w)continue;
      dot(x,y,8/zoom,blue);dot(x,y,4/zoom,paper);
      if(illustrated){dot(x,y,6/zoom,'#8cf2fa');dot(x,y,3/zoom,'#164458')}
    }
  }
  if(!g.queue.length&&!pause&&!g.loss&&!drag&&!g.won){
    if(i===11&&g.level.airRoom||i===12){
      const [x,y,b,d]=g.level.airRoom??[515,125,595,195];
      const cx=clamp(x+b/2,viewX+80,viewX+880);
      if(viewX<x+b&&viewX+960>x)label('气室 · 可补氧',cx,Math.max(y+35,viewY+55),blue,18);
    }
    c.save();
    c.setLineDash([8/zoom,6/zoom]);
    if(i===7&&!k&&p.x>240){
      line(450,460,530,390,3/zoom,'#aeffff');dot(450,460,5/zoom,'#aeffff');
      c.setLineDash([]);line(516,391,530,390,3,'#aeffff');line(530,405,530,390,3,'#aeffff');
    }
    if(g.chase&&g.start<0&&g.acting){
      const x=g.chase.edge;
      const y=i===14?951:i===5?632:i===4?400:i===9?351:430;
      c.save();c.setLineDash([3/zoom,5/zoom]);
      line(x,y-44/zoom,x,y+12/zoom,2/zoom,'#fac58c');
      dot(x,y-44/zoom,3.5/zoom,'#ffdd9c');c.restore();
    }
    if(g.canDraw&&g.story&&(helping||t<5.5)){
      c.globalAlpha=helping?1:clamp((5.5-t)/1.1,0,1);
      for(const [x,y] of g.level.pads||[]){
        if(g.springs.some(r=>Math.abs(r.x-x)<76&&Math.abs(r.y-y)<16)||g.available<1.4)continue;
        const bright=1+.16*Math.sin(g.t*4);
        line(x-30,y-2,x+30,y-2,4/zoom,'#ffcd79');
        line(x,y-8,x,y-64*bright,2/zoom,'#ffd997');
        c.save();c.setLineDash([]);for(const dir of [-1,1])line(x+dir*11,y-64*bright+12,x,y-64*bright,2/zoom,'#ffd997');c.restore();
      }
      const gaps=i===7?[]:g.offer?.[1]??[];
      if(!g.hang)for(const [x,y,u,v] of gaps){
        if(x<p.x-28||i===15&&k&&x===600||g.paths.some(r=>r.points.some(q=>Math.abs(q.x-x)<28)))continue;
        line(x,y,u,v,2.5/zoom,'#a8e7e3aa');
        const f=helping?1:Math.min(1,t/1.25);
        dot(x+(u-x)*f,y+(v-y)*f,3/zoom,'#c0f1e6');
      }
    }
    c.restore();
  }
  const badge=!helping&&!pause&&!drag&&g.interaction;
  if(badge){
    const bx=clamp(p.x,viewX+70/zoom,viewX+890/zoom);
    const by=clamp(p.y-65-8/zoom,viewY+25/zoom,viewY+502/zoom);
    label(badge,bx,by,blue,17/zoom);
  }
  if(q){
    drawGuide(q,drag.points.at(-1));
    if(q.spring){
      if(illustrated)c.drawImage(stageImages.highJump,q.spring.x-39,q.spring.y-53,78,62);
      else spring(q.spring.x,q.spring.y,5);
    }
    c.globalAlpha=1;
  }
  const vitality=g.ink/100;
  if(!illustrated){
  const height=g.low?24:38;
  if(wing){
    const span=g.wingStart>=35?56:g.wingStart>=20?47:38;
    c.globalAlpha=0.32+0.68*Math.min(1,g.ink/25);
    for(const sign of [-1,1]){
      const y=p.y-42+Math.sin(t*10)*10;
      line(p.x,p.y-19,p.x+sign*span,y,6);
      if(g.wingStart>=20)line(p.x+sign*12,p.y-23,p.x+sign*span*0.8,y+12,4);
      if(g.wingStart>=35)line(p.x+sign*15,p.y-21,p.x+sign*span*0.65,y+20,3);
    }
    c.globalAlpha=1;
  }
  rect(p.x-12,p.y-height,24,height,black);rect(p.x-9,p.y-height+3,18,height-6,'white');
  c.globalAlpha=0.32+0.68*vitality;
  if(g.active==='墨鳃')rect(p.x-15,p.y-29,30,6,black);
  if(g.active==='墨靴')rect(p.x-13,p.y-6,26,6,black);
  c.globalAlpha=1;
  const held=i>=14||i===10&&k||water;
  if((i<10||held)&&!wing&&(i!==20||g.caught)){
    const b=held?{x:p.x+9,y:p.y-17}:g.body.buddy;
    const bob=held?0:Math.sin(t*(3+vitality*4))*vitality*6;
    const radius=held?5+3*vitality:5+7*vitality;
    c.globalAlpha=0.32+0.68*vitality;dot(b.x,b.y+bob,radius);c.globalAlpha=1;
    dot(b.x-2.6,b.y+bob-1,1.5,'white');dot(b.x+2.6,b.y+bob-1,1.5,'white');
  }
  }
  c.restore();
  companionFeedback(pose,pause||helping||drag||(badge&&!g.effects.length)||g.loss||g.end||memory>=0);
  const lesson=!helping&&!pause&&!drag&&!g.queue.length&&!g.loss&&!g.won&&g.lesson;
  if(lesson&&!badge){
    c.save();c.font='bold 17px "Microsoft YaHei",sans-serif';c.textAlign='center';
    const width=c.measureText(lesson).width+32;
    rect(480-width/2,12,width,34,'#111721e8');rect(480-width/2,12,3,34,'#e9bb70');
    c.fillStyle='#fff0cf';c.fillText(lesson,480,35);c.restore();
  }
  if(water&&g.oxygen<=15&&!g.inAir){
    const shade=c.createRadialGradient(480,270,130,480,270,520);
    shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(27,18,26,'+(0.4+(15-g.oxygen)/30)+')');
    rect(0,0,960,540,shade);
  }
  if(g.end&&illustrated){
    stageEnding(c,g.restored?'B':g.end==='B'?'quiet':'A',960,540,g.endingFrame);
    paintCoda();
  }
  else if(g.end){
    rect(0,0,960,540,paper);
    for(let j=0;j<5;j++)rect(0,245+j*27,409+j*65,27,gray);
    rect(340,204,28,41,black);rect(343,207,22,35,paper);
    line(365,225,399,225,4);label('院墙外 · 天亮',480,85);
    if(g.restored){
      const n=g.queue.length;
      if(n>=8){rect(386,197,18,28,black);rect(390,190,10,10,black)}
      else {
        dot(398,214,11);
        if(n===6)for(let j=0;j<6;j++)dot(398+13*Math.cos(j*Math.PI/3),210+13*Math.sin(j*Math.PI/3),6);
        if(n===5){line(389,209,387,196,5);line(406,209,409,196,5)}
        dot(394,211,2,paper);dot(402,211,2,paper);
      }
    }
  }
  const recollect=memory>=0;
  if(recollect)paintMemory(elapsed);
  else if(opening())c.drawImage(stageImages.memory_room,0,0,960,540);
  $('curtain').hidden=!pause;
  const message=pause?'已暂停':recollect?memories[memory][1]:opening()?'补书阁里，有一页纸，小满一直没舍得写满。':g.loss||g.queue[0]||(g.won?g.endingText.split('|').at(-1):'');
  const state=[message,id,g.demo,g.won,memory,doorX<=215].join(':');
  if(screen!==state){
    screen=state;
    $('level').value=(g.story?'':'t')+i;
    $('chapter').textContent=(g.story?'':g.demo?'演示 · ':'教程 · ')+chapter+'　/　'+id;
    $('name').textContent=title;
    $('short').textContent=g.demo?'返回完整路线':'演示路线';
    $('short').className=g.demo?'on':'';
    $('pause').textContent=pause?'继续 P':'菜单 P';
    box.hidden=pause||!message;
    $('word').textContent=message;
    $('word').className=message.startsWith('阿墨　')?'hand':'';
    $('counter').textContent=g.won?'结局 '+g.end:g.loss?'回到 '+(g.checkpoint.air?'气室':levels[g.checkpoint.i].id):title;
    const start=!pause&&!recollect&&!g.demo&&!i&&g.queue.length===lines[0].split('|').length;
    canvas.parentElement.classList.toggle('remember',recollect);
    skipMemory.hidden=!recollect||pause;
    $('tips').disabled=recollect||pause;
    $('go').hidden=!pause&&beat()==='draw';
    if(recollect)$('counter').textContent=beat()==='draw'?'拖动笔尖 · 不消耗墨量':'序幕 · 留白';
    $('welcome').hidden=!start;
    $('go').textContent=start?'开始故事 E　→':pause?'继续':g.loss?'重试 R':g.won?'回到窗边':'继续 E　→';
    if(!pause&&beat()==='door')$('go').textContent=doorX>215?'走到门边':'推门 E';
  }
  const available=g.available,feedback=g.t<g.until?g.feedback:'';
  $('pens').hidden=!g.canDraw||pause||helping;
  pens.forEach((b,n)=>b.className=n===(q?.tool??g.tool)?'on':'');
  $('undo').classList.toggle('ready',!!g.order.length&&!g.order.at(-1).burnt&&g.t-g.order.at(-1).born<1.55&&Math.sin(g.t*8)>0);
  $('quote').style.color=q?.reason?'#ffb29e':'';
  $('quote').textContent=q?(q.reason||tools[q.tool]+' −'+q.fee.toFixed(2)+(q.spring?' · 弹高 '+q.spring.height+' px':' · 滚轮切换')):feedback;
  $('quote').title=$('quote').textContent;
  canvas.style.cursor=!helping&&(g.canDraw||beat()==='draw')?'crosshair':'default';
  $('feedback').textContent=!helping&&!g.canDraw?feedback:'';
  $('storyInk').textContent='阿墨 · '+g.condition;
  const safe=g.chase&&g.start<0&&!g.queue.length&&!g.loss;
  $('meter').textContent=(safe?'越过金线后'+(i===4||i===5?'坍塌':'追火')+'　':'')+'墨量 '+g.ink.toFixed($('details').checked?2:1)+($('details').checked&&i<18?'　预留 '+g.reserve:'');
  $('fill').style.transform='scaleX('+vitality+')';
  $('air').hidden=!water;
  if(water){
    const color=g.oxygen<=15?'#ff8c74':g.oxygen<=30?'#ffcb79':'#a9ddec';
    $('oxygen').textContent=(g.inAir?'补氧 ':'氧气 ')+Math.ceil(g.oxygen)+'%';
    $('oxygen').style.color=color;
    $('breath').style.background=color;
    $('breath').style.transform='scaleX('+g.oxygen/100+')';
  }
  canvas.dataset.state=JSON.stringify({id,ink:g.ink,oxygen:g.oxygen,air:g.inAir,viewX,viewY,zoom,available,preview:!!q,paths:g.paths.length,pads:g.springs.length,x:p.x,y:p.y,onPad:!!g.pad,ground:p.grounded,phase:k,dialog:g.queue.length,loss:g.loss,ending:g.end,won:g.won,
    reaction:pose.mood,refund:g.effects.at(-1)?.back,memory:beat(),doorX:recollect?doorX:undefined,hang:g.hang?.top,climbing:!!g.climb,riding:g.riding?.x,ropes:g.ropes.filter(r=>!r.fixed&&!r.burnt).length,
    safe:!!safe,fire:g.fire,cut:g.cut,story:g.story,completeRun:g.completeRun,low:g.low,wingStart:g.wingStart,lesson:lesson&&!badge?lesson:'',badge:badge||''});
}
function frame(now){
  const elapsed=Math.min(0.08,(now-last)/1000);
  debt+=elapsed;last=now;
  while(debt>=dt){update();debt-=dt}
  score?.tick();draw(elapsed);requestAnimationFrame(frame);
}
if(illustrated){
  document.body.dataset.ready='loading';
  stageReady.then(()=>{
    document.body.dataset.ready='true';
    requestAnimationFrame(frame);
  }).catch(error=>{
    document.body.dataset.ready='error';
    $('loading').textContent='场景资源未能加载，请重新打开完整的离线文件。';
    console.error(error);
  });
}else requestAnimationFrame(frame);
