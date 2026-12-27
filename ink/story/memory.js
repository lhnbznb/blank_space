// 回忆只接管开场对白的输入。笔迹、走位与主线的资源、碰撞和存档完全分开。
const memories=[
 ['page','三年前，补书阁。雨夜里，小满还在补一只缺了尾巴的猫。'],
 ['draw','按住左键，在书页上给小猫添一笔。'],
 ['spill','笔尖一颤，一滴残墨落在空白处。它动了动。'],
 ['eyes','小满给它点了两只眼睛。'],
 ['eyes','小满　咦？你也睡不着吗？'],
 ['kitten','小墨滴照着书上的样子，变出了一只歪歪扭扭的猫。'],
 ['eyes','小满　你也想让我把你补好吗？'],
 ['nod','小墨滴点了点头。小满提起笔，又放了下来。'],
 ['eyes','小满　算了。剩下的，留给你自己画吧。'],
 ['title','小满给它取了个名字，叫阿墨。'],
 ['sleep','后来，小满伏在桌上睡着时，手边总会窝着一只小黑猫。'],
 ['hand','书摞歪了，底下就冒出一只小手。'],
 ['flat','偶尔，也得由小满把一张小墨饼从书堆底下揭出来。'],
 ['catch','有一回，整架书朝小满倒下来。阿墨一下子铺开，兜住了它们。'],
 ['pale','小满　阿墨，你怎么了？'],
 ['pale','阿墨　变得太大，就会少一点。'],
 ['pale','小满　那以后不许这样了。'],
 ['pale','阿墨　可是你会受伤呀。'],
 ['pale','小满　你也会。'],
 ['promise','小满伸出小指。一根细细的墨线，轻轻勾了上来。'],
 ['promise','小满　说好了，谁都不许丢下谁。'],
 ['flower','三年后，今夜。阿墨又变出一朵小墨花。'],
 ['flower','小满　三年了，还是画不好呀。'],
 ['flower','阿墨　明天再画一遍。'],
 ['flower','小满　好，明天我教你。'],
 ['alarm','窗纸忽然映得通红。楼下传来一声巨响。'],
 ['door','按住 A 或 ← 走到左门边，按 E 推门。'],
 ['fire','门才推开一条缝，热浪就扑了进来。阿墨抢先挡在小满身前。'],
 ['fire','小满　楼梯……烧断了。'],
 ['fire','阿墨　从上面走！'],
 ['fire','小满　楼顶的天窗……那里能出去。'],
 ['fire','小满　阿墨，跟紧我。'],
 ['fire','阿墨　嗯！']
];
let memory=-1,beatTime=0,doorX=530,walkingToDoor=false,mark=[],writing=null;
const beat=()=>memories[memory]?.[0];
function setMemory(index){
  clear();writing=null;walkingToDoor=false;beatTime=0;memory=index;
  if(index<=0){mark=[];doorX=530}
  if(index>=memories.length){
    memory=-1;g.queue.length=0;
  }
}
function turnPage(){
  if(beat()==='draw')return;
  if(beat()==='door'&&doorX>215){walkingToDoor=true;return}
  setMemory(memory+1);
}
function pagePoint(e){
  const r=canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)*960/r.width,y:(e.clientY-r.top)*540/r.height};
}
function beginMark(e){
  if(pause||helping||e.button!==0)return;
  if(beat()==='door'){turnPage();return}
  if(beat()!=='draw'||writing!==null)return;
  const p=pagePoint(e);
  if(p.x<490||p.x>904||p.y<60||p.y>383)return;
  writing=e.pointerId;mark=[p];
  if(e.isTrusted)canvas.setPointerCapture(e.pointerId);
}
function extendMark(e,end=false){
  if(writing!==e.pointerId)return;
  const p=pagePoint(e);
  p.x=clamp(p.x,490,904);p.y=clamp(p.y,60,383);
  if(distance(mark.at(-1),p)>1)mark.push(p);
  if(end){
    writing=null;
    if(mark.some(q=>distance(mark[0],q)>10))setMemory(memory+1);
    else mark=[];
  }
}
function albumPaper(){
  c.save();c.shadowColor='#160c06aa';c.shadowBlur=26;
  rect(480,50,435,343,'#efe3ca');c.restore();
  for(let i=0;i<26;i++)line(486,62+i*12.7,908,62+i*12.7,.7,'#ab845414');
  c.strokeStyle='#af875675';c.lineWidth=1;c.strokeRect(489,59,417,325);
  for(let i=0;i<6;i++)dot(498,90+i*52,3,'#815d41');
  rect(862,336,23,32,'#a63526');c.font='18px AmoInk,serif';c.fillStyle='#ffe5bd';c.fillText('小',865,351);c.fillText('满',865,366);
}
function albumText(text,x,y,size){
  c.save();c.font=size+'px AmoInk, KaiTi, serif';c.fillStyle='#ffe7b9';
  c.shadowColor='#110a08';c.shadowBlur=9;c.fillText(text,x,y);c.restore();
}
function paintMemory(elapsed){
  const b=beat(),s=stageImages;
  if(!pause&&!helping){
    beatTime+=elapsed;
    if(b==='door'&&(walkingToDoor||keys.has('KeyA')||keys.has('ArrowLeft')))doorX=Math.max(198,doorX-elapsed*196);
  }
  const t=beatTime,v=Math.sin(t*3.2)*5;
  c.save();c.textAlign='left';c.lineCap='round';
  const sprite=(id,x,y,w,h=w)=>c.drawImage(s[id],x-w/2,y-h/2,w,h);
  if(b==='door'||b==='fire'){
    c.drawImage(nightImages[0],0,0,960,540);
    rect(0,0,960,540,'#21111850');
    rect(0,350,960,190,'#241a19');line(0,349,960,349,5,'#aa7549');
    const open=b==='fire',walk=doorX>198&&(walkingToDoor||keys.has('KeyA')||keys.has('ArrowLeft'));
    if(open){
      const glow=c.createRadialGradient(110,255,15,110,255,350);
      glow.addColorStop(0,'#ffeb8d');glow.addColorStop(.35,'#ff691ca6');glow.addColorStop(1,'#ff350000');
      rect(0,0,600,350,glow);
      for(let j=0;j<44;j++)dot(77+j*31%114,344-(j*37+t*94)%220,1+j%3,'#ffe581');
    }
    sprite('door',open?65:115,222,open?73:165,256);
    c.save();c.translate(open?258:doorX,291);c.scale(-1,1);
    sprite(!open&&walk?'walk'+(1+Math.floor(t*9)%4):'idle',0,0,119);c.restore();
    sprite('drop',open?183:doorX+73,275+v,open?86:52);
    if(!open)label(doorX<=215?'E 推门':'← 左门',119,73,paper,19);
  }else if(b==='promise')c.drawImage(s.memory_promise,0,0,960,540);
  else{
    c.drawImage(s.memory_room,0,0,960,540);
    if(b==='title'){
      rect(0,0,960,540,'#140f14a8');albumText('留 白',370,250,103);
    }else if(b==='alarm'){
      rect(0,0,960,540,'rgba(198,42,5,'+(.27+.13*Math.sin(t*4))+')');
    }else{
      albumPaper();
      if(memory<9){
        // 一条未合拢的墨线勾出猫背，尾巴留给玩家。
        c.beginPath();c.moveTo(619,266);c.bezierCurveTo(550,260,554,206,571,185);
        for(const [x,y] of [[568,152],[597,170],[628,169],[651,149],[649,185]])c.lineTo(x,y);
        c.bezierCurveTo(684,208,725,216,714,265);c.closePath();c.fillStyle='#363230';c.fill();
        dot(591,201,4,paper);dot(619,201,4,paper);
        if(b==='draw'&&!mark.length){
          c.setLineDash([5,7]);c.strokeStyle='#b54b37';c.lineWidth=3;c.beginPath();c.moveTo(708,253);c.bezierCurveTo(804,244,715,156,786,142);c.stroke();c.setLineDash([]);
        }
        for(let j=1;j<mark.length;j++)line(mark[j-1].x,mark[j-1].y,mark[j].x,mark[j].y,Math.max(3,11-j*.06),'#302e2b');
        if(b==='kitten')sprite('cat',800,292+v,120);
        else if(memory>=2){
          const y=b==='spill'?294-160*Math.max(0,1-2*t)**2:294+(b==='nod'?Math.sin(t*9)*8:v);
          dot(803,y,24,'#201f21');
          if(b!=='spill'){dot(795,y-3,3,paper);dot(808,y-3,3,paper)}
        }
      }else if(b==='sleep'){
        sprite('rest',660,213,236);sprite('cat',776,270+v*.3,122);
      }else if(['hand','flat','catch'].includes(b)){
        const flat=b==='flat',wide=b==='catch';
        if(wide){c.fillStyle='#252024';c.beginPath();c.ellipse(702,300,174,16,0,0,7);c.fill()}
        else sprite(flat?'drop':'hand',700,flat?316:269,flat?184:113,flat?31:118);
        for(let j=0;j<(wide?7:4);j++){
          c.save();c.translate(702+(j%2?-10:12)*j, (flat?294:wide?274:215)-j*23);
          c.rotate((j%2?1:-1)*.025*j);rect(-80,-10,160,22,j%2?'#65443a':'#404e50');rect(-74,-6,150,13,'#d9b888');c.restore();
        }
      }else if(b==='pale'){c.globalAlpha=.54;sprite('drop',695,238+v,134);c.globalAlpha=1}
      else if(b==='flower')sprite('flower',694,225+v,221);
    }
  }
  const chapter=memory<10?'三年前':memory<21?'后来的日子':'今夜';
  if(b!=='title')albumText(chapter,48,67,36);
  if(memory&&memories[memory-1][0]!==b&&t<.23)rect(0,0,960,540,'rgba(22,14,12,'+(.32*(1-t/.23))+')');
  c.restore();
}
function paintCoda(){
  const n=g.coda.length+1-g.queue.length;
  if(!g.coda.length||n<0||!g.queue.length)return;
  c.save();c.textAlign='left';albumPaper();
  if(g.end!=='A'&&(g.end==='B'||n>0)){
    const count=g.end==='B'?4:n===1?3:6;
    c.save();c.translate(694,221);
    for(let j=0;j<count;j++){
      c.rotate(1.04);c.fillStyle=j<3?'#383534dc':'#252126';
      c.beginPath();c.ellipse(0,-51,22,33,j*.04,0,7);c.fill();
    }
    dot(0,0,12,red);c.restore();
    if(g.end==='C'&&n>=2)c.drawImage(stageImages.drop,760,249,75,75);
  }
  c.restore();
}
