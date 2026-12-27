// 只取主画面的时间和位置，不写入物理、道路或墨量。抱姿和化翼不额外绘制一只阿墨。
let friend,failRoom,failures=0,comforted=false;
function companionPose(elapsed){
  const {p,body,ink,level:l,t}=g,i=l.i,free=i<10;
  if(failRoom!==l.id){failRoom=l.id;failures=0;comforted=false}
  if(friend?.body!==body){
    friend={body,x:body.buddy.x,y:body.buddy.y,idle:0,air:false,orbit:0,soft:0};
  }
  const m=friend;
  if(g.loss&&!m.failed){m.failed=true;failures++}
  if(!g.loss&&failures>=2&&!comforted&&t>0&&!g.queue.length&&i<17){
    comforted=true;m.comfort=t+2.2;
  }
  const dt=g.queue.length||g.loss?0:elapsed;
  const water=i>=11&&i<=13;
  if(water&&g.inAir&&!m.air)m.orbit=1.5;
  m.air=water&&g.inAir;
  m.orbit=m.air?Math.max(0,m.orbit-dt):0;
  const last=g.order.at(-1);
  if(last?.kind==='bridge'&&!m.bridged){m.bridged=true;m.hop=t+.98}
  const bounce=last&&m.hop>t?Math.abs(Math.sin((m.hop-t)*Math.PI*2))*(m.hop-t)*26:0;
  const falling=free&&!p.grounded&&p.vy>350&&!g.hang&&!g.riding;
  if(falling&&dt)m.soft=.65;
  else m.soft=Math.max(0,m.soft-dt);
  const rest=free&&p.grounded&&Math.abs(p.vx)<1&&!g.low&&!g.hang&&!g.riding&&!g.order.length;
  m.idle=rest?m.idle+dt:0;
  const peek=clamp((m.idle-3.8)%10/3,0,1);
  const vitality=clamp(ink/80,0,1);
  const reach=Math.sin(peek*Math.PI)**2*vitality;
  const base=body.buddy;
  let x=base.x+(p.x+(l.exitLeft?-54:54)-base.x)*reach;
  let y=base.y+9*(1-vitality)-reach*21;
  if(m.soft>0){x=p.x+(base.x>p.x?20:-20);y=p.y-38}
  const follow=1-Math.exp(-dt*(m.soft?29:7+vitality*15));
  m.x+=(x-m.x)*follow;m.y+=(y-m.y)*follow;
  const returned=g.effects.at(-1);
  const glow=returned?Math.sin(Math.PI*clamp(returned.age/1.05,0,1)):0;
  const bob=Math.sin(t*(2+vitality*3))*(1+vitality*4);
  const a=m.orbit*2*Math.PI/1.5;
  const point=free?{x:clamp(m.x,16,l.w-16),y:m.y+bob-bounce-13*glow}:
    m.orbit?{x:p.x+41*Math.sin(a),y:p.y-28+23*Math.cos(a)}:{x:p.x,y:p.y-26};
  const mood=glow?'return':m.orbit?'air':bounce?'hop':m.soft?'rush':reach?'peek':m.comfort>t?'comfort':'';
  return {point,mood,glow,show:free&&(bounce||glow||m.soft),orbit:m.orbit,
    comfort:m.comfort>t&&!g.loss&&!g.queue.length};
}
function companionFeedback(pose,blocked){
  if(blocked)return;
  const x=clamp((pose.point.x-viewX)*zoom,74,886);
  const y=clamp((pose.point.y-viewY)*zoom,87,498);
  const recent=g.effects.filter(e=>e.age<1.12);
  if(recent.length){
    const total=recent.reduce((sum,e)=>sum+e.back,0);
    const age=recent.at(-1).age;
    c.save();c.globalAlpha=Math.min(1,(1.12-age)*4);
    c.font='bold 17px "Microsoft YaHei",sans-serif';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#15201f';
    c.fillStyle='#bffff0';const value='+'+total.toFixed(2);
    c.strokeText(value,x,y-27-age*22);c.fillText(value,x,y-27-age*22);c.restore();
  }else if(pose.comfort)label('阿墨　没关系，再来一次。',clamp(x,138,822),y-32,blue,15/zoom);
}
