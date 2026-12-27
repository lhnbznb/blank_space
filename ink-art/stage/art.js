const stageImages={}
const stageReady=Promise.all([nightReady,...Object.entries(stageSrc).map(([id,url])=>{
 const im=stageImages[id]=new Image();im.src=url;return im.decode()
})])
function stagePaint(ctx,g,opt={}){
 const {i,w,h}=g.level,{t,p,phase:k}=g
 const {actors=true,background=true,outline=false,live=false,trace=[]}=opt
 const water=i>=11&&i<=13,fly=i===18||i===19
 const c=ctx,s=stageImages
 function image(name,x,y,b,d,opacity=1,mirror=false){
  if(!(b>0&&d>0))return
  c.save();c.globalAlpha*=opacity
  if(mirror){c.translate(2*x+b,0);c.scale(-1,1)}
  c.drawImage(s[name],x,y,b,d);c.restore()
 }
 function seg(x,y,r,z,width,col){
  c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(r,z);c.stroke()
 }
 function rect(x,y,b,d,col){c.fillStyle=col;c.fillRect(x,y,b,d)}
 function glint(x,y,b,d){
   const cx=x+b/2
   shine(cx,y+d,62,'#88eaff77')
   for(let j=0;j<8;j++){
     const f=(j*.137+t*.38)%1
     c.beginPath();c.arc(cx+Math.sin(6*j+f*3)*Math.min(68,b*.35),y+d+89-102*f,2+j%4,0,Math.PI*2)
     c.strokeStyle='#c6faffce';c.lineWidth=1.6;c.stroke()
   }
 }
 function clip(x,y,b,d){c.beginPath();c.rect(x,y,b,d);c.clip()}
 function shine(x,y,r,col){
  const gradient=c.createRadialGradient(x,y,0,x,y,r)
  gradient.addColorStop(0,col);gradient.addColorStop(1,'#ffb34400')
  rect(x-r,y-r,2*r,2*r,gradient)
 }
 function repeat(name,x,y,b,d,tw,th){
  if(b<=0||d<=0)return
  const nx=Math.max(1,Math.round(b/tw)),ny=Math.max(1,Math.round(d/th))
  c.save();clip(x,y,b,d)
  for(let j=0;j<ny;j++)for(let n=0;n<nx;n++)image(name,x+n*b/nx-2,y+j*d/ny-2,b/nx+4,d/ny+4)
  c.restore()
 }
 function flames(x,y,b,d){
  if(b<1||d<1)return
  c.save();clip(x,y,b,d)
  const n=Math.ceil(b/105)
  for(let j=0;j<n;j++){
   const q=(.91+.085*Math.sin(t*6+j*7.2))*d
   image('fire',x+b*j/n-20,y+d-q,b/n+50,q+5,.96,j%2)
  }
  c.restore()
 }
 function fireWall(x,y,b,d){
  if(b<=0||d<=0)return
  c.save();clip(x,y,b,d)
  const a=c.createLinearGradient(x,y,x+b,y)
  a.addColorStop(0,'#190d0af5');a.addColorStop(.8,'#831e0dd9');a.addColorStop(1,'#fe74131a')
  rect(x,y,b,d,a)
  for(let j=0;j<d+120;j+=115)image('fire',x+b-186+12*Math.sin(t*4+j),y+j-60,192,207,.98)
  c.restore()
 }
 function beam(name,x,y,r,z,d){
  const length=Math.hypot(r-x,z-y)
  c.save();c.translate(x,y);c.rotate(Math.atan2(z-y,r-x))
  repeat(name,0,0,length,d,420,d)
  c.restore()
 }
 function platform(a,b){
  const {x,y}=a,{x:r,y:z}=b,len=Math.hypot(r-x,z-y)
  trace.push(['floor',x,y,r,z])
  const tile=i===20?'roof':'floor',dep=tile==='roof'?48:Math.min(76,Math.max(28,len*.19))
  c.save();c.translate(x,y);c.rotate(Math.atan2(z-y,r-x))
  if(i===6&&x===370)image('shelf',0,6,len,150)
  if(i===0&&x>=1060){
    for(let n=0;n<3;n++)for(let j=0;j<4;j++)image('books',n*110,24+j*52,120,67,1,(n+j)%2)
  }
  if(i!==20&&!(i===6&&x===370)&&!(i===2&&g.story&&x===656)&&len>150){
    const count=Math.max(1,Math.floor(len/300))
    for(let j=0;j<count;j++){
     const u=(j+.5)*len/count
     const height=[0,1,2,3,4,8,9,10,14,16].includes(i)?Math.min(h-y+40,560):98
     if(height>110)image('pillar',u-31,dep*.4,62,height,.88)
     image('bracket',u-52,dep*.38,104,77,.96,j%2)
    }
  }
  const count=Math.max(1,Math.round(len/367))
  for(let n=0;n<count;n++){
   const edge=tile==='roof'||i===0||i===7||i===14?tile:
    n===0&&x>0?'endL':n===count-1&&r<w?'endR':tile
   const unit=len/count
   image(edge,n*unit-1,0,unit+2,dep)
  }
  // The continuous upper edge stays on the collision segment, even at a splintered end.
  seg(0,3,len,3,6,'#2c1a15');seg(0,1,len,1,2,i===20?'#e5d6b3':'#ffd08b')
  if(i>=2&&i<=6){
   const size=Math.min(24,len*.26)
   for(const u of [size*.68,len-size*.68])image('brass',u-size/2,4,size,size)
  }
  c.restore()
 }
 function ink(points,owner){
  if(live&&owner?.fee){
   for(let j=1;j<points.length;j++)trace.push(['ink',points[j-1].x,points[j-1].y,points[j].x,points[j].y])
   wetLine(c,g,owner,points)
   return
  }
  c.save();c.lineCap='round';c.lineJoin='round'
  for(let j=1;j<points.length;j++){
   let {x,y}=points[j-1],{x:r,y:z}=points[j]
   seg(x,y+5,r,z+5,13,'#bdb8a480');seg(x,y+5,r,z+5,11,'#0d1015')
   seg(x,y+.5,r,z+.5,1.2,'#c8e9e7')
   if(Math.abs(r-x)>65){
    const len=Math.hypot(r-x,z-y)
    c.save();c.translate(x,y);c.rotate(Math.atan2(z-y,r-x))
    for(let n=15;n<len-12;n+=32){
     const m=2+Math.sin(n*11)*2
     seg(n,8,n+3,10+m*2,2.4,'#12151b')
     if(n%5===0)image('drop',n-15,7+m,32,32)
    }
    c.restore()
   }
   trace.push(['ink',x,y,r,z])
  }
  c.restore()
 }
 function block([x,y,b,d,n]){
  trace.push(['block',x,y,b,d])
  if(n==='书架'&&!water){image('shelf',x,y,b,d);return}
  if(n==='倒下的书柜'){
   c.save();clip(x,y,b,d);image('collapse',x,y,b,d);c.restore()
   seg(x+2,y+d-2,x+b-2,y+d-2,4,'#3d1c0e')
   image('fire',x+110,y-42,193,104,.95)
   return
  }
  if(n==='倒架'){image('crate',x,y,b,d);return}
  if(n==='门'){image('door',x,y,b,d);return}
  if(i===18){
   repeat('burnt',x,y,b,d,280,d)
   seg(x,y+1,x+b,y+1,2,'#ffa452')
   return
  }
  if(i===19){
   rect(x,y,b,d-8,'#201720')
   repeat('roof',x,y,b,d,225,56)
   image('beam',x,y+d-16,b,16)
   return
  }
  c.save();clip(x,y,b,d)
  if(n==='铁栅'){
    image('gate',x,y,b,d);for(let u=120;u<d-50;u+=120)image('tread',x,y+u,b,10)
  }else if(n==='书架'){
    repeat('wetShelf',x,y,b,d,b,168)
  }else if(n==='铜柜'||n==='柜底'){
    rect(x,y,b,d,'#1a3439')
    repeat('bronze',x,y,b,d,175,112)
    if(n==='铜柜')image('handle',x,y+d-135,b,135)
  }else{
    rect(x,y,b,d,'#132b32')
    repeat('masonry',x,y,b,d,156,151)
    if(n==='塌拱'||n==='塌顶')image('arch',x,y+d-220,b,220)
  }
  c.restore()
  seg(x+1,y,x+1,y+d,2,'#9abfbb');seg(x+b-1,y,x+b-1,y+d,2,'#688e88')
 }
 c.save();clip(0,0,w,h)
 if(background){
  paintNight(c,i,w,h)
  rect(0,0,w,h,water?'#071b223b':'#190f172d')
 }
 if(water){
   if(g.level.airRoom){
     const [x,y,b,d]=g.level.airRoom
     rect(x,y,b,d,'#fceab55c');repeat('wave',x,y+d-9,b,22,225,22)
     image('bubbles',x+b/2-18,y+d,36,90)
     glint(x,y,b,d)
   }
   if(i===12||i===13){
    const [x,y,b,d]=i===12?[515,125,595,195]:[685,0,375,120]
    const a=c.createLinearGradient(x,y,x,y+d)
    a.addColorStop(0,'#ffce8145');a.addColorStop(1,'#fde9be94')
    rect(x,y,b,d,a);repeat('wave',x,y+d-9,b,25,238,25)
    seg(x,y+d,x+b,y+d,1.5,'#ffefc6')
    if(i===12)glint(x,y,b,d)
   }
   if(i===13){
    image('pipe',656,1077,166,173)
    for(let j=0;j<5;j++)image('bubbles',765+29*j,1125-(j*204+t*95)%1040,48,175,.8)
   }
   if(i===11)for(let j=0;j<4;j++)image('bubbles',320+j*396,590-j*56-t%2*6,34,122,.64)
 }else if(i<20&&!fly){
  if(i===10){rect(975,h-95,w-975,95,'#16757fad');repeat('wave',975,h-108,w-975,30,195,30)}
  flames(0,h-68,i===10?975:w,68)
 }
 if(i===0){
  fireWall(0,180,43,330)
  image('desk',181,391,160,119)
  if(!k){shine(285,439,47,'#ffd074ad');image('inkpot',268,418,34,35)}
 }
 if(i===1){c.save();c.translate(380,130);c.scale(1,-1);flames(0,0,1080,30);c.restore()}
 if(i===4)image('door',1660,250,107,150,.96)
 if(i===16&&k)image('window',658,696,162,189,.84)
 if(i===17){
  const by=Math.min(h,395+t*t*65)
  seg(710,0,710,Math.min(366,by-28),3,'#433324')
  image('basket',671,by-49,78,112)
 }
 if(i===20){
  image('window',46,87,183,199)
  image('ladder',1076,443,68,300)
  if(!g.caught){shine(165,272,40,'#fff2bbdb');image('drop',135,239,60,60)}
 }
 for(const [x,y,r,z] of g.supports){
  const start=Math.max(x,g.cut)
  if(start<r)beam('beam',start,y+19+(z-y)*(start-x)/(r-x),r,z+19,19)
 }
 if(i===15){image('beam',604,441,142,12);trace.push(['grip',604,441,746,441])}
 if(g.side?.wall)puzzlePart(c,s,'wall',0,g.side.wall[0],12,g.side.wall[1]-g.side.wall[0],t)
 if(g.level.tip&&!water){
   const exit=g.level.floors.at(-1)
   puzzlePart(c,s,'exit',g.level.exitLeft?10:w-78,(exit[3]??exit[1])-90,68,90,t)
 }
 for(const r of g.roads){
  if(['post','case','beam'].includes(r.type)){
   const [a,b]=r.points,x=a.x,y=a.y,width=b.x-x
   c.save()
   if(g.story&&[5,6,9,14,15].includes(i)&&r.type==='beam'&&!g.level.pads?.some(([u,v])=>v===y&&u>=x&&u<=b.x)){
    const distance=Math.hypot(p.x-clamp(p.x,x,b.x),p.y-y)
    c.globalAlpha*=.53+.47*clamp((290-distance)/156,0,1)
   }
   puzzlePart(c,s,r.type,x,y,width,r.type==='beam'?16:r.type==='case'?78:Math.min(300,h-y),t)
   c.restore()
   trace.push([r.type,x,y,b.x,y]);continue
  }
  if(r.type==='ink'){ink(r.points,r.owner||r);continue}
  if(r.type==='wood'){
   const a=r.points[0],b=r.points.at(-1)
   beam('beam',a.x,a.y+11,b.x,b.y+11,17)
   for(let j=1;j<r.points.length;j+=2){
     const u=r.points[j-1],v=r.points[j]
     image('tread',u.x,u.y,v.x-u.x+1,13);seg(u.x,u.y,v.x,u.y,1.6,'#f1c180')
     trace.push(['step',u.x,u.y,v.x,u.y])
   }
  }else platform(r.points[0],r.points.at(-1))
 }
 for(const b of g.blocks)block(b)
 if(i===7&&k===1&&g.wedge){ink(g.wedge);seg(502,429,502,460,7,'#11141a')}
 for(const pad of g.springs){
   if(pad.burnt||pad.x<g.cut)continue
   const height=g.pad===pad?30:g.kick&&t-g.kick<.25&&Math.abs(g.launchX-pad.x)<=30&&Math.abs(g.launchY-pad.y)<10?84:62
   shine(pad.x,pad.y-20,48,'#fff8ceb0')
   image(g.pad===pad?'springDown':'highJump',pad.x-39,pad.y-height*.855,78,height)
   trace.push(['spring',pad.x,pad.y])
 }
 if(i===3&&k===2)image('log',825,Math.min(590,80+(t-g.breakAt)*630)-16,108,41)
 if(i===9)for(let j=0;j<10;j++)image('book',190+j*162,(t*278+j*113)%710-12,28,31)
 if(i===10&&!k){
   const f=g.story?clamp(t/1.45,0,1):1
   const x=66+629*(1-(1-f)**2),y=336-Math.abs(Math.sin(f*Math.PI*3))*58*(1-f)
   const size=(!g.story||g.ink>40)?42:32
   shine(x,y+24,27,'#ffca72')
   image('drop',x-size/2,y+42-size,size,size,g.ink>40?1:.72)
 }
 if(i===17&&k)seg(410,1030,445,1050,3,'#ffac5b')
 if(i===19||i===16&&k){
   const x=i===19?480:1030
   shine(x,96,116,'#fff6c9bd')
   c.strokeStyle='#ebd9afc4';c.lineWidth=2;c.beginPath();c.ellipse(x,95,63,57,0,0,Math.PI*2);c.stroke()
 }
 if(g.cut>0){const y=i===4?400:960-(g.cut-260)*.55;flames(g.cut-72,y-67,76,140)}
 if(g.fire>0){
   if(i===14&&g.fire<h){rect(0,g.fire,w,h-g.fire,'#65150078');flames(0,g.fire,w,145)}
   else if(i!==14)fireWall(0,0,g.fire,h)
 }
 if(live)inkMotion(c,g,opt)
 if(actors)stageActors(c,g,live,opt.stair,opt.elapsed,opt.preview,opt.pose)
 if(outline)for(const [kind,x,y,u,v] of trace){
   if(kind==='block'){c.strokeStyle='#74f0f0';c.lineWidth=2;c.strokeRect(x,y,u,v)}
   else if(kind!=='spring')seg(x,y,u,v,2,'#69f7ee')
 }
 c.restore()
 return trace
}
// 只移动显示笔触。碰撞、费用、回收始终使用未经弹性偏移的原路面。
function wetLine(c,g,item,points){
 const {p,t}=g,age=t-item.born,life=Math.min(1,g.ink/60)
 const inkWidth=10.8-1.45*item.speed,steps=item.kind==='stairs'
 const first=points[0],last=points.at(-1)
 if(!steps&&p.grounded){
  for(let j=1;j<points.length;j++){
   const a=points[j-1],b=points[j],u=(p.x-a.x)/(b.x-a.x)
   if(u>=0&&u<=1&&Math.abs(p.y-a.y-u*(b.y-a.y))<.5){
    item.contact={x:p.x,t};break
   }
  }
 }
 const hit=item.contact,dt=hit?t-hit.t:1
 const pressure=dt<.46?3.6*Math.exp(-dt*8)*Math.cos(dt*25):0
 const samples=[first]
 let dist=0
 for(let j=1;j<points.length;j++){
  const a=points[j-1],b=points[j],len=Math.hypot(b.x-a.x,b.y-a.y)
  const n=Math.ceil(len/9)
  for(let k=1;k<=n;k++){
   dist+=len/n
   const x=a.x+(b.x-a.x)*k/n,y=a.y+(b.y-a.y)*k/n
   const edge=Math.min(1,Math.abs(x-first.x)/35,Math.abs(x-last.x)/35)
   const sag=pressure?pressure*Math.max(0,1-Math.abs(x-hit.x)/70)**2:0
   const tremble=(1-life)*.8*Math.sin(t*6+dist*.055)
   samples.push({x,y:y+(steps?0:edge*(sag+tremble)),dist})
  }
 }
 c.save();c.lineJoin='round';c.lineCap='round'
 c.globalAlpha=.72+.28*life
 const bloom=clamp(age/.22,0,1)
 c.beginPath()
 for(const q of samples)c.lineTo(q.x,q.y+4)
 c.lineWidth=inkWidth+5*(1-bloom)+2;c.strokeStyle='#e3c78b66';c.stroke()
 c.lineWidth=inkWidth*(.46+.54*bloom);c.strokeStyle='#101420';c.stroke()
 c.beginPath()
 for(const q of samples)c.lineTo(q.x,q.y+.6)
 const glint=item.used&&!item.burnt&&age<5?Math.max(0,Math.sin(t*4)):0
 c.lineWidth=1.25+glint;c.strokeStyle=glint>.5?'#e4fffb':'#c1e8df';c.stroke()
 let next=13
 for(const q of samples){
  if(!(q.dist>=next))continue
  next=q.dist+12
  const v=Math.sin(q.x*23.7+q.y*12.6)
  c.beginPath();c.arc(q.x,q.y+7,1.8+1.5*v,0,2*Math.PI);c.fillStyle='#111722';c.fill()
  if(v>.82){
   const f=(age*.54+q.dist*.037)%1
   c.beginPath();c.arc(q.x,q.y+10+f*f*22,2*(1-f),0,2*Math.PI);c.fill()
  }
 }
 if(bloom<1)for(const q of [first,last]){
  c.beginPath();c.arc(q.x,q.y,3+14*bloom,0,2*Math.PI)
  c.strokeStyle='rgba(153,237,223,'+(1-bloom)+')';c.stroke()
 }
 c.restore()
}
function inkMotion(c,g,opt){
 const {p,t}=g,life=Math.min(1,g.ink/70),q=opt.preview
 c.save();c.lineCap='round'
 for(const r of g.ropes||[]){
  if(r.burnt)continue
  if(r.fixed){
   c.save()
   const d=Math.hypot(p.x-r.x,p.y-clamp(p.y,r.top,r.bottom))
   if(g.story)c.globalAlpha*=.32+.68*clamp((204-d)/130,0,1)
   puzzlePart(c,stageImages,'rope',r.x-8,r.top,16,r.bottom-r.top,t)
   c.restore()
   continue
  }
  c.beginPath()
  for(let y=r.top;y<r.bottom;y+=6){
   const f=(y-r.top)/(r.bottom-r.top)
   c.lineTo(r.x+Math.sin(Math.PI*f)*Math.sin(t*4+f*5)*(g.riding===r?1:2),y)
  }
  c.lineTo(r.x,r.bottom)
  c.strokeStyle='#ace6dacc';c.lineWidth=8;c.stroke()
  c.strokeStyle='#12141e';c.lineWidth=6;c.stroke()
  c.fillStyle='#151725'
  for(let y=r.top;y<=r.bottom;y+=24){
   c.beginPath();c.ellipse(r.x,y,6,3,-.3,0,Math.PI*2);c.fill()
  }
 }
 const buddy=g.body.buddy
 const home=opt.pose?.point??(g.level.i<10?buddy:{x:p.x,y:p.y-26})
 if(q?.points?.length){
  const now=performance.now()/1000,tip=q.points.at(-1)
  const b=27+13*life,alpha=.65+.35*life
  const x=home.x+clamp(tip.x-home.x,-46,46)*.65,y=home.y-10+Math.sin(now*5)*2
  c.globalAlpha=alpha
  c.beginPath();c.moveTo(x,y)
  c.quadraticCurveTo((tip.x+x)/2,(tip.y+y)/2+25+Math.sin(now*4)*8,tip.x,tip.y)
  c.strokeStyle='#111a26bd';c.lineWidth=4;c.stroke()
  c.setLineDash([3,17]);c.lineDashOffset=-40*now;c.strokeStyle='#8bd6d5';c.lineWidth=1.5;c.stroke();c.setLineDash([])
  const row=['健康','轻微疲惫','虚弱','严重虚弱','濒临耗尽','最后一滴'].indexOf(g.condition)
  c.drawImage(stageImages.amo,Math.floor(now*7)%4*272,Math.max(0,row)*272,272,272,x-b/2,y-b/2,b,b)
  c.globalAlpha=1
 }
 for(const effect of g.effects||[]){
  const item=effect.item,ps=item.points
  effect.age+=opt.elapsed||0
  const f=Math.min(1,effect.age/.64)
  if(f>=1)continue
  const reverse=Math.abs(ps[0].x-home.x)<Math.abs(ps.at(-1).x-home.x)
  for(let j=0;j<24;j++){
   const u=(reverse?23-j:j)/23*(ps.length-1),a=ps[Math.floor(u)],b=ps[Math.ceil(u)]
   const x=a.x+(b.x-a.x)*(u%1),y=a.y+(b.y-a.y)*(u%1)
   const v=clamp((f-j/90)*1.35,0,1)
   c.fillStyle=item.used&&j%5===0?'#724939':'#101a29'
   c.globalAlpha=1-v*.55;c.lineWidth=1.1;c.strokeStyle="#9be4d7"
   c.beginPath();c.arc(x+(home.x-x)*v,y+(home.y-y)*v-Math.sin(v*Math.PI)*(17+j%6*6),2+j%4,0,2*Math.PI);c.fill();c.stroke()
  }
 }
 if(g.effects?.length)g.effects=g.effects.filter(e=>e.age<1.12)
 c.restore()
}
// 抱姿保留到衣摆，下面接同尺寸的侧身步帧。按实际位移换脚，停步、对白和转向不会原地踏步。
const carryMotion=new WeakMap()
function carryActor(c,g,name,dx,size){
 const {p}=g
 let m=carryMotion.get(p)
 if(!m){m={x:p.x,dir:dx,dist:0};carryMotion.set(p,m)}
 const delta=p.x-m.x
 m.x=p.x
 if(Math.abs(delta)>.01)m.dir=Math.sign(delta)
 const walk=p.grounded&&Math.abs(p.vx)>.01&&!g.queue.length&&!g.loss&&!g.won
 if(walk)m.dist+=Math.abs(delta)
 const frame=Math.floor(m.dist/15)%4
 const lift=walk&&frame%2?5:0
 c.save()
 c.translate(p.x,p.y);c.scale(m.dir*size/336,size/336)
 if(!walk&&p.grounded)c.drawImage(stageImages[name],-168,-311)
 else{
   // 先画腿，衣摆盖住接缝。起落时收膝，抱持的手和阿墨一起随身体起伏。
   const leg=walk?'walk'+(frame+1):p.vy<0?'jump':'fall'
   c.drawImage(stageImages[leg],85,247,182,65,-83, -64,182,65)
   c.translate(0,-lift);c.rotate(walk?.032:0)
   c.drawImage(stageImages[name],0,0,336,258,-168,-311,336,258)
 }
 c.restore()
}
// 木梯和墨阶的台面成对出现。只对脚下实际支撑的台面计算姿势，不改物理脚点。
function stairPose(g){
 const {p}=g
 if(!p.grounded||g.low||g.climb||g.pad||g.loss)return
 for(const road of g.roads){
  const wood=road.type==='wood'
  if(!wood&&road.type!=='ink')continue
  const pts=(road.owner||road).points,first=wood?0:1
  if(pts.length<first+4)continue
  const a=pts[first],b=pts[first+1],next=pts[first+2]
  const width=b.x-a.x,rise=next.y-a.y,count=(pts.length-first)/2
  if(!Number.isInteger(count)||a.y!==b.y||b.x!==next.x||rise>=0||rise< -10.01||
     Math.abs(width)<3||Math.abs(width)>32||(!wood&&pts[0].x!==a.x))continue
  const pos=(p.x-a.x)/width
  if(pos<-.5||pos>count||p.x<g.cut)continue
  const index=Math.floor(pos),f=pos-index
  const height=n=>a.y+Math.min(count-1,Math.max(-1,n))*rise
  if(Math.abs(p.y-height(index))>.01&&!(f>.99999&&Math.abs(p.y-height(index+1))<.01))continue
  if(!wood&&!pts.slice(1).every((q,j)=>Math.abs(q.y-height(j>>1))<.01&&
      Math.abs(q.x-a.x-width*((j+1)>>1))<.01))continue
  const foot=n=>({x:a.x+(n+.5)*width,y:height(n)})
  const support=foot(index),prev=foot(index-1),end=foot(index+1)
  const base=height(index)+(f-.5)*(f<.5?height(index)-prev.y:end.y-height(index))
  const dir=Math.sign(p.vx)||g.body.facing||1
  const moving=Math.abs(p.vx)>.01&&!g.queue.length
  const lift=moving?Math.sin(Math.PI*f)**2:0
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)}
  const reach=smooth((f-.12)/.82)
  const swing=moving?{x:prev.x+(end.x-prev.x)*reach,
    y:prev.y+(end.y-prev.y)*smooth(f/.86)-lift*3.5}:f<.5?prev:end
  const blend=clamp(Math.min(pos+.5,count-pos)*2,0,1)
  return {support,swing,dir,index,base,y:base-(1.8+.6*lift)*blend,lean:dir*Math.sign(width)*blend,lift}
 }
}
function drawStairActor(c,p,pose,holding,size){
 const {dir,index,y,support,swing,lean,lift}=pose
 c.save()
 c.translate(p.x,y);c.scale(dir,1)
 // 两段裤腿从髋部接到鞋口，跨步时膝盖向前折。支撑鞋固定在踏板中心。
 function leg(foot,front){
  const x=(foot.x-p.x)*dir,h=foot.y-y
  const hip=front?1.5:-1.5
  const knee=(hip+x)*.5+2+Math.max(0,-h)*.35+(foot===swing?lift*2:0)
  const bend=-7.5+h*.54
  c.beginPath();c.moveTo(hip,-14);c.lineTo(knee,bend);c.lineTo(x-1,h-3)
  c.lineCap='round';c.lineJoin='round';c.lineWidth=7.2;c.strokeStyle='#211d1b';c.stroke()
  c.lineWidth=5.6;c.strokeStyle=front?'#433b36':'#302a28';c.stroke()
  c.drawImage(stageImages.walk2,150,288,46,24,x-4.1,h-4.4,8.5,4.4)
 }
 c.save();c.shadowBlur=0
 leg(index%2?swing:support,false);leg(index%2?support:swing,true)
 c.restore()
 c.translate(0,-12);c.rotate(lean*.068+lift*.018)
 const top=holding?'hug':'walk2'
 c.drawImage(stageImages[top],0,0,336,259,-size/2,12-size*311/336,size,size*259/336)
 c.restore()
}
// 以本次加载的角色为键，重试时不继承上次的蹲姿或拾取进度。
const lowMotion=new WeakMap()
function drawLowActor(c,g,elapsed){
 const {p}=g,s=stageImages
 let m=lowMotion.get(p)
 if(!m){m={x:p.x,depth:0,stride:0,dir:1,time:0};lowMotion.set(p,m)}
 const delta=p.x-m.x
 m.x=p.x
 if(Math.abs(delta)>.001)m.dir=Math.sign(delta)
 if(g.level.i===10&&g.phase&&g.queue.length){
  // 对白期间游戏时钟暂停，拾取仍可播放。跳过对白时直接衔接抱走。
  if(!m.time)m.dir=p.x<=695?1:-1
  const t=m.time+=elapsed
  const pose=t<.09?'pick1':t<.19?'crouch':t<.37?'pick2':t<.86?'pick3':
    t<1.32?'pick4':t<1.76?'hold':'hug'
  const scale=62/336
  c.save();c.translate(p.x,p.y);c.scale(m.dir*scale,scale)
  c.drawImage(s[pose],-168,-311)
  c.restore()
  if(t<.19){
   const q=t/.19,hand=p.x+m.dir*62*scale
   c.drawImage(s.drop,695+(hand-695)*q-21,336+9*q,42,42)
  }
  return true
 }
 if(!g.low&&!m.depth)return false
 const cabinet=g.level.i===7&&g.phase===1
 const target=g.low?(cabinet&&Math.abs(p.vx)>.01?1:.63):0
 m.depth+=clamp(target-m.depth,-elapsed*4.6,elapsed*5.8)
 // 快到柜沿才蹲也必须避开柜底。离开柜沿才能完全起身。
 if(cabinet&&p.x>=474&&p.x<=946)m.depth=1
 if(!m.depth)return false
 const q=m.depth*m.depth*(3-2*m.depth)
 c.save();c.translate(p.x,p.y);c.scale(m.dir,1)
 if(q<.88){
  const b=61-12*q
  c.rotate(.18*q)
  if(g.level.i===10&&g.phase||g.level.i>=14&&g.level.i<=17||g.level.i===20&&g.caught){
   const held=g.level.i===20?s.keep:s.hug
   c.drawImage(held,0,0,336,250,-b/2,-311*b/336,b,250*b/336)
   c.drawImage(s.crouch,0,250,336,61,-b/2,-61*b/336,b,61*b/336)
  }else c.drawImage(q<.22?s.walk2:s.crouch,-b/2,-311*b/336,b,b)
 }else{
  // 伏身时按移动距离换手换脚。支撑半程相对地面静止，摆动半程抬起。
  m.stride+=delta
  const moving=Math.abs(p.vx)>.01
  const bounce=moving?.65*Math.sin(m.stride*Math.PI/6)**2:0
  const limb=(hand,near)=>{
   const phase=((m.stride/24+(near===hand ? .5 : 0))%1+1)%1
   const lift=phase>.5?Math.sin((phase-.5)*Math.PI*2):0
   const offset=(phase<.5?6-phase*24:phase*24-18)*m.dir
   const x=(hand?6:-7)+offset,y=-1.4-3*lift
   const joint=hand?4:-5
   c.beginPath();c.moveTo(joint,-10-bounce)
   c.lineTo((joint+x)/2+(hand?-2:3),-5-bounce-2*lift);c.lineTo(x,y)
   c.lineCap='round';c.lineJoin='round';c.lineWidth=4.8;c.strokeStyle='#211d1b';c.stroke()
   c.lineWidth=3.4;c.strokeStyle=hand?(near?'#f1d6b9':'#bd9d80'):(near?'#473e37':'#332c28');c.stroke()
   if(hand)c.drawImage(s.land,191,293,31,18,x-1.7,y-1.4,4.8,2.8)
   else c.drawImage(s.walk2,150,288,46,24,x-3,y-1.8,6,3.2)
  }
  c.save();c.shadowBlur=0
  limb(false,false);limb(true,false);limb(false,true);limb(true,true)
  c.restore()
  c.drawImage(s.land,0,0,336,260,-25,-46-bounce,50,260*50/336)
 }
 c.restore()
 return true
}
function stageActors(c,g,live,stair,elapsed=0,preview,pose){
 const {p,phase:k,t}=g,i=g.level.i,s=stageImages
 const frame=Math.floor(t*8)%4
 const faceLeft=live?(p.vx<0||(!p.vx&&(keys.has('KeyA')||keys.has('ArrowLeft')))):i===20
 const dx=faceLeft?-1:1
 const size=live?62:i<8?102:88
 const at=(name,x,y,b=size,d=b)=>{c.save();c.translate(x,y);c.scale(dx,1);c.drawImage(s[name],-b/2,-d*311/336,b,d);c.restore()}
 c.save()
 c.shadowColor='#fff0ba9c';c.shadowBlur=live?3:6
 const reach=!g.hang&&i===15&&k===0&&!p.grounded&&p.x>=525&&p.x<605&&p.y>440&&p.y<570
 const safe=i===15&&k===2&&!g.climb&&p.grounded&&Math.abs(p.x-705)<12&&p.y===440
 if(g.riding){
  at('climb'+(1+Math.floor(Math.abs(p.y-g.riding.bottom)/12)%4),p.x,p.y)
 }else if(g.hang||i===15&&(k===1||g.climb||reach||safe)){
  const f=g.climb?clamp((t-g.climb)/.36,0,1):0
  const name=reach?(p.x<565?'reach1':'reach2'):safe?'safe':!g.climb?['hang','tuck','sway','tuck'][Math.floor(t*3)%4]:f<.2?'lift':f<.4?'knee':f<.72?'push':'crouch'
  const {anchorPx:[u,v],frame:a}=gripMeta.frames[name],z=live?.146:.25
  const x=g.hang?p.x:reach?p.x+11:safe?p.x:g.gripX+(705-g.gripX)*Math.max(0,(f-.4)/.6)+(name==='crouch'?14:0)
  const y=g.hang?g.hang.top:reach?p.y-38:safe?p.y:441
  c.drawImage(s.grab,a.x,a.y,a.w,a.h,x-u*z,y-v*z,a.w*z,a.h*z)
 }else if(i>=11&&i<=13){
  if(pose?.orbit&&!g.queue.length&&!g.loss){
   const j=['健康','轻微疲惫','虚弱','严重虚弱','濒临耗尽','最后一滴'].indexOf(g.condition)
   c.drawImage(s.amo,frame*272,Math.max(0,j)*272,272,272,pose.point.x-17,pose.point.y-17,34,34)
  }
  const row=g.loss?5:g.inAir?(g.queue.length||g.talking?4:3):g.active==='墨鳃'?1:(g.previewSwim||live&&['KeyW','KeyS','KeyA','KeyD','ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].some(x=>keys.has(x)))?0:2
  const b=live?62:106
  c.save();c.translate(p.x,p.y-19);c.scale(dx,1)
  c.drawImage(s.xiaoman,frame*272,row*272,272,272,-b/2,-b/2,b,b);c.restore()
 }else if(i===18||i===19){
  const b=(live?114:191)*(g.wingStart<20?.8:g.wingStart<35?.92:1)
  if(live)c.globalAlpha=.65+.35*Math.min(1,g.ink/20)
  at('fly'+(frame+1),p.x,p.y+b*.17,b)
 }else{
  const moving=Math.abs(p.vx)>.01
  let name=i===20&&g.caught?'keep':i===20&&!moving?'look':
   i===10&&k&&g.queue.length?'pick3':i===10&&k||i>=14&&i<=17?'hug':
   g.low?'crouch':!p.grounded?(Math.abs(p.vy)<65?'apex':p.vy<0?'jump':'fall'):
   g.active==='墨靴'?'sprint'+(frame+1):moving?'run'+[1,3,2,4][frame]:t%4>3.84?'blink':'idle'
  if(i===20&&name==='look')c.save(),c.translate(2*p.x,0),c.scale(-1,1)
  const lowPose=live&&drawLowActor(c,g,elapsed)
  if(!lowPose){
   if(stair)drawStairActor(c,p,stair,name==='hug',size)
   else if(live&&(name==='hug'||name==='keep'))carryActor(c,g,name,dx,size)
   else at(name,p.x,p.y,size,g.low?(live?38:48):size)
  }
  if(i===20&&name==='look')c.restore()
  if(!preview&&i<10&&g.active!=='墨靴'&&!(i===0&&k===1)&&(!g.paths.length||i===6||pose?.show)){
   const j=['健康','轻微疲惫','虚弱','严重虚弱','濒临耗尽','最后一滴'].indexOf(g.condition)
   const glow=pose?.glow||0,b=live?30+9*g.ink/100+9*glow:58,point=pose?.point||g.body.buddy
   const beatFrame=Math.floor(t*(4+Math.min(1,g.ink/80)*4))%4
   c.shadowBlur+=glow*14
   if(glow)c.shadowColor='#a2ffe8'
   c.drawImage(s.amo,beatFrame*272,Math.max(0,j)*272,272,272,point.x-b/2,point.y-b/2,b,b)
  }
 }
 c.restore()
}
function stageEnding(c,end,w,h,n=1,opt={}){
 const s=stageImages
 c.save();c.scale(w/960,h/540)
 if(opt.background!==false)paintNight(c,end==='A'?21:22,960,540)
 for(let j=0;j<5;j++){
   const width=409+j*65
   for(let m=0;m<3;m++)c.drawImage(s.stone,m*width/3-2,245+j*27,width/3+4,30)
 }
 if(opt.actors!==false){
  c.drawImage(s.sit,285,125,151,158)
  if(end==='quiet'){
   c.drawImage(s.open,251,193,60,61)
   c.drawImage(s.drop,265,216,16,17)
  }else if(end==='B'){
   c.drawImage(n>=8?s.inkpot:s.open,251,193,60,61)
   const key=n>=7?'drop':n===6?'flower':n===5?'cat':null
   if(key)c.drawImage(s[key],378,154,86,90)
   else{
    c.drawImage(s.amo,0,Math.min(5,n)*272,272,272,379,177,68,66)
    c.save();c.translate(394,218);c.rotate(-1.74);c.drawImage(s.hand,-21,-39,42,50);c.restore()
   }
  }
 }
 c.restore()
}
