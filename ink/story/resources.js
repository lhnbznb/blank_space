// 按参考路线的实际费用留出余量，首桥按收回前的全价预留。各段预算只用来计算后续预留，不限制本段使用结余。
const budget=[5.2,0,7,12.5,12.3,19.8,7.3,1.8,4.5,4.1,0,5.7,5.8,3.5,0,0,0,0,10,0,0];
const need=i=>roundInk(budget.slice(i).reduce((a,b)=>a+b,0));
const rates={stroke:0.0105,bridge:0.0105,stairs:0.0105,rope:0.0105,spring:3.5/300,sprint:0.85,dive:0.5};
const roundInk=n=>Math.round(n*3e8)/3e8;
const reserveMessage='小满：这些墨要留给后面的必经之路。右键回收，或按 R 重试';
const emptyInkMessage='小满：墨不够了。右键回收，或按 R 重试';
class Resources {
  // 主线把藏书塔的部分弹簧余量移到整跨墨桥。两次短弹只需 2.8 点。
  required(i){return roundInk(need(i)+(this.story&&i>6&&i<=9?2.5:0))}
  get reserve(){
    const i=this.level.i;
    return roundInk(this.required(i+1)+(i===12&&!this.phase?3.1:0));
  }
  get available(){return Math.max(0,roundInk(this.ink-this.reserve))}
  get lackMessage(){return this.ink>0&&this.reserve>0?reserveMessage:emptyInkMessage}
  get canSprint(){
    // 当前关的支撑还没画好时，冲刺只用结余。已经落笔的费用不能再预扣一次。
    const i=this.level.i;
    const placed=this.order.reduce((n,r)=>n+r.fee,0);
    const keep=(i<=7&&!this.wedge||this.story&&i===9&&this.p.x<1135)?
      Math.max(0,this.required(i)-this.required(i+1)-placed):0;
    return this.available>=keep+this.quote('sprint',dt);
  }
  get condition(){
    const n=this.ink;
    return n>80?'健康':n>60?'轻微疲惫':n>40?'虚弱':n>20?'严重虚弱':n>5?'濒临耗尽':'最后一滴';
  }
  quote(kind,units){return roundInk(rates[kind]*units)}
  spend(kind,units){
    const fee=this.quote(kind,units);
    if(!(fee>0)||fee>this.available){this.note(this.lackMessage);return false}
    this.ink=roundInk(this.ink-fee);
    this.spentHere=true;
    return true;
  }
  save(air=false){
    const i=this.level.i;
    // 气室内即使只剩一口气，也能原地恢复。分段间没有自动补氧。
    if(!air&&(this.ink<this.required(i)||(i===12&&this.oxygen<40)||(i===13&&this.oxygen<35)))return false;
    if(air&&this.ink<this.reserve)return false;
    this.checkpoint={i,ink:this.ink,oxygen:this.oxygen,air,wingStart:this.wingStart};
    return true;
  }
  retry(){
    const cp=this.checkpoint;
    this.load(cp.i,true,cp);
    if(cp.air){
      this.phase=1;
      this.p.x=805;this.p.y=260;
      this.note('已回到气室，停留可补氧');
    }
  }
  get inAir(){
    const {x,y}=this.p,i=this.level.i;
    if(this.level.airRoom){
      const [u,v,w,h]=this.level.airRoom;
      return x>=u&&x<=u+w&&y>=v&&y<=v+h;
    }
    return (i===12&&x>535&&x<1095&&y<315)||(i===13&&y<120);
  }
  breathe(a,moving){
    if(this.inAir){
      this.oxygen=Math.min(100,this.oxygen+25*dt);
      return 1;
    }
    const gills=a.dive&&this.spend('dive',dt);
    if(gills)this.learned.add('dive');
    if(gills)this.active='墨鳃';
    // 塌顶到气室这段留出转向时间，仍需使用墨鳃，跨段不补氧。
    const rate=gills?(this.level.i===12&&!this.phase?3.6:4.5):moving?12:7;
    this.oxygen-=rate*dt;
    if(this.oxygen<1e-7){this.oxygen=0;this.loss='氧气耗尽，回到安全点'}
    return gills?1:0.67;
  }
  flight(){
    const i=this.level.i;
    const progress=i===18?0.75*clamp((1900-this.p.y)/1820,0,1):
      0.75+0.25*clamp((820-this.p.y)/740,0,1);
    // 只结算新高度，回落、撞梁、停留不能重复耗墨。
    const cost=this.story?Math.min(flightCost,this.wingStart):this.wingStart;
    this.ink=Math.min(this.ink,roundInk(this.wingStart-cost*progress));
  }
  markUse(){
    const {x,y,grounded}=this.p;
    if(!grounded)return;
    for(const r of this.roads){
      const owner=r.owner||r;
      if(!owner.fee||owner.used)continue;
      for(let j=1;j<r.points.length;j++){
        const a=r.points[j-1],b=r.points[j];
        if(a.x===b.x||x<Math.min(a.x,b.x)||x>Math.max(a.x,b.x))continue;
        if(Math.abs(y-a.y-(b.y-a.y)*(x-a.x)/(b.x-a.x))<0.1){owner.used=true;break}
      }
    }
  }
  refund(item){
    const back=item.burnt?0:roundInk(item.fee*(item.used?0.8:1));
    if(back)this.effects.push({item,age:0,back:Math.min(back,100-this.ink)});
    this.ink=Math.min(100,roundInk(this.ink+back));
    return back;
  }
  reclaim(p){
    if(!this.canDraw)return false;
    const pad=this.springs.find(s=>!s.burnt&&s.x>=this.cut&&Math.abs(s.x-p.x)<=30&&p.y>=s.y-55&&p.y<=s.y+12);
    const r=anchor(this,p,true)?.road;
    const rope=this.ropes.find(r=>!r.fixed&&!r.burnt&&Math.abs(r.x-p.x)<=14&&p.y>=r.top-8&&p.y<=r.bottom+8);
    const wedge=this.order.find(s=>s.wedge&&s.points.some(a=>distance(a,p)<18));
    return this.removeShape(pad||rope||wedge||r?.owner||r);
  }
  undo(){
    return this.removeShape(this.order.at(-1));
  }
  removeShape(item){
    if(!this.canDraw||!this.order.includes(item))return false;
    if(!item?.fee)return false;
    if(this.order.some(other=>!other.burnt&&other.parents.includes(item))){
      this.note('请先收回搭在上面的墨形');return false;
    }
    if(item.burnt){this.note('已烧损的墨形无法返墨');return false}
    if(item.wedge){
      if(this.p.x>476){this.note('请先退出柜底');return false}
      this.wedge=null;this.phase=0;
    }
    this.markUse();
    if(this.riding===item)this.riding=null;
    this.ropes=this.ropes.filter(r=>r!==item);
    this.order=this.order.filter(r=>r!==item);
    this.springs=this.springs.filter(s=>s!==item);
    this.paths=this.paths.filter(s=>s!==item);
    this.note('回收  +'+this.refund(item).toFixed(2));
    this.geometry();return true;
  }
}
